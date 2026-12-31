import type { pageMessage, relayMessage } from '../utils/multiviewRelayProtocol';
import { measureFrameVideo, pickRelayFrame, relayPortName } from '../utils/multiviewRelayProtocol';

const drain = async () => {
	for (let i = 0; i < 8; i++) await Promise.resolve();
};

interface fakeTrack {
	kind: string;
	stop: jest.Mock;
}

const mkStream = () => {
	const tracks: fakeTrack[] = [{ kind: 'video', stop: jest.fn() }, { kind: 'audio', stop: jest.fn() }];
	return { tracks, getTracks: () => tracks, addEventListener: jest.fn() };
};

const mkVideo = (size: number, capture: () => ReturnType<typeof mkStream> = mkStream, height = size) => {
	const seeks: number[] = [];
	let time = 0;
	return {
		paused: false,
		readyState: 4,
		videoWidth: size,
		videoHeight: height,
		seeks,
		get currentTime() { return time; },
		set currentTime(next: number) { time = next; seeks.push(next); },
		advance(to: number) { time = to; },
		mozCaptureStream: jest.fn(capture),
	};
};

interface fakeSender {
	track: fakeTrack;
	replaceTrack: jest.Mock;
	params: { encodings: Record<string, unknown>[]; degradationPreference?: string };
	applied: number;
}

class fakePeer {
	static made: fakePeer[] = [];
	senders: fakeSender[] = [];
	closed = false;
	localDescription: { toJSON: () => RTCSessionDescriptionInit } | null = null;
	onicecandidate: ((event: { candidate: null }) => void) | null = null;
	onnegotiationneeded: (() => Promise<void>) | null = null;
	setRemoteDescription = jest.fn(async () => {});
	addIceCandidate = jest.fn(async () => {});
	constructor() { fakePeer.made.push(this); }
	addTrack = (track: fakeTrack) => {
		const sender: fakeSender = {
			track,
			params: { encodings: [] },
			applied: 0,
			replaceTrack: jest.fn(async (next: fakeTrack) => { sender.track = next; }),
		};
		this.senders.push(sender);
		return { ...sender, get track() { return sender.track; }, replaceTrack: sender.replaceTrack, getParameters: () => sender.params, setParameters: async (params: fakeSender['params']) => { sender.params = params; sender.applied += 1; } };
	};
	createOffer = async () => ({ type: 'offer', sdp: 'offer-sdp' });
	setLocalDescription = async (description: RTCSessionDescriptionInit) => { this.localDescription = { toJSON: () => description }; };
	close = () => { this.closed = true; };
}

const mkPort = (name = relayPortName) => {
	const sent: relayMessage[] = [];
	const listeners: ((message: pageMessage) => void)[] = [];
	const drops: (() => void)[] = [];
	return {
		name,
		sent,
		postMessage: (message: relayMessage) => { sent.push(message); },
		disconnect: jest.fn(),
		onMessage: { addListener: (listener: (message: pageMessage) => void) => { listeners.push(listener); } },
		onDisconnect: { addListener: (listener: () => void) => { drops.push(listener); } },
		receive: (message: pageMessage) => listeners.forEach(listener => listener(message)),
		drop: () => drops.forEach(listener => listener()),
		statuses: () => sent.filter(message => message.type === 'status'),
	};
};

const setup = (videos: ReturnType<typeof mkVideo>[]) => {
	const connectListeners: ((port: ReturnType<typeof mkPort>) => void)[] = [];
	fakePeer.made = [];
	Object.assign(globalThis, {
		defineUnlistedScript: (definition: unknown) => definition,
		window: {},
		document: { hidden: false, querySelectorAll: () => videos },
		RTCPeerConnection: fakePeer,
		browser: { runtime: { onConnect: { addListener: (listener: (port: ReturnType<typeof mkPort>) => void) => { connectListeners.push(listener); } } } },
	});
	const connect = (port = mkPort()) => {
		connectListeners.forEach(listener => listener(port));
		return port;
	};
	return { connect, connectListeners };
};

const inject = async () => {
	const { default: script } = await import('../entrypoints/multiviewRelay');
	(script as unknown as { main: () => void }).main();
};

beforeEach(() => {
	jest.resetModules();
	jest.useFakeTimers();
});

afterEach(() => {
	jest.clearAllTimers();
	for (const key of ['defineUnlistedScript', 'window', 'document', 'RTCPeerConnection', 'browser']) {
		delete (globalThis as Record<string, unknown>)[key];
	}
});

describe('the relay in a game tab', () => {
	test('captures the biggest playing video and offers it to the Multiview page at full resolution', async () => {
		const small = mkVideo(200);
		const big = mkVideo(1280, mkStream, 720);
		const paused = Object.assign(mkVideo(4000), { paused: true });
		const { connect } = setup([small, big, paused]);
		await inject();
		const port = connect();

		expect(big.mozCaptureStream).toHaveBeenCalledTimes(1);
		expect(small.mozCaptureStream).not.toHaveBeenCalled();
		expect(paused.mozCaptureStream).not.toHaveBeenCalled();
		const peer = fakePeer.made[0]!;
		expect(peer.senders.map(sender => sender.track.kind)).toEqual(['video', 'audio']);
		await drain();
		expect(peer.senders[0]!.params).toEqual({ encodings: [{ maxBitrate: 8_000_000, scaleResolutionDownBy: 1 }], degradationPreference: 'maintain-resolution' });

		await peer.onnegotiationneeded?.();
		expect(port.sent).toContainEqual({ type: 'offer', sdp: { type: 'offer', sdp: 'offer-sdp' } });
		port.receive({ type: 'answer', sdp: { type: 'answer', sdp: 'answer-sdp' } });
		port.receive({ type: 'ice', candidate: { candidate: 'remote' } });
		await drain();
		expect(peer.setRemoteDescription).toHaveBeenCalledWith({ type: 'answer', sdp: 'answer-sdp' });
		expect(peer.addIceCandidate).toHaveBeenCalledWith({ candidate: 'remote' });

		big.advance(4.5);
		jest.advanceTimersByTime(1000);
		expect(port.statuses().at(-1)).toEqual({ type: 'status', playing: true, paused: false, time: 4.5, captured: true, refusal: null });
	});

	test('sends a video bigger than 720p at 720p, and fits it again when the player changes quality', async () => {
		const video = mkVideo(1920, mkStream, 1080);
		const { connect } = setup([video]);
		await inject();
		connect();
		await drain();
		const sender = fakePeer.made[0]!.senders[0]!;
		expect(sender.params.encodings).toEqual([{ maxBitrate: 8_000_000, scaleResolutionDownBy: 1.5 }]);

		jest.advanceTimersByTime(3000);
		await drain();
		expect(sender.applied).toBe(1);

		Object.assign(video, { videoWidth: 3840, videoHeight: 2160 });
		jest.advanceTimersByTime(1000);
		await drain();
		expect(sender.params.encodings).toEqual([{ maxBitrate: 8_000_000, scaleResolutionDownBy: 3 }]);

		Object.assign(video, { videoWidth: 854, videoHeight: 480 });
		jest.advanceTimersByTime(1000);
		await drain();
		expect(sender.params.encodings).toEqual([{ maxBitrate: 8_000_000, scaleResolutionDownBy: 1 }]);
		expect(sender.applied).toBe(3);
	});

	test('reports a DRM player that refuses the capture as protected, and sends the page nothing to play', async () => {
		const video = mkVideo(1080, () => { throw Object.assign(new Error('The operation is not supported on an EME-protected element'), { name: 'NotSupportedError' }); });
		const { connect } = setup([video]);
		await inject();
		const port = connect();
		jest.advanceTimersByTime(3000);

		expect(port.statuses()).toHaveLength(4);
		expect(port.statuses().every(message => message.type === 'status' && message.playing && !message.captured && message.refusal === 'protected')).toBe(true);
		expect(fakePeer.made[0]!.senders).toHaveLength(0);
	});

	test('tells a protected player apart from any other failed capture, and clears the refusal once a capture works', async () => {
		let fail = true;
		const video = mkVideo(1080, () => {
			if (fail) throw new Error('InvalidStateError');
			return mkStream();
		});
		const { connect } = setup([video]);
		await inject();
		const port = connect();
		expect(port.statuses().at(-1)).toEqual(expect.objectContaining({ captured: false, refusal: 'failed' }));

		fail = false;
		jest.advanceTimersByTime(1000);
		expect(port.statuses().at(-1)).toEqual(expect.objectContaining({ captured: true, refusal: null }));
	});

	test('hangs up when the connection cannot be set up, so the page starts over', async () => {
		const video = mkVideo(1080);
		const { connect } = setup([video]);
		await inject();
		const port = connect();
		const peer = fakePeer.made[0]!;
		peer.setRemoteDescription.mockRejectedValueOnce(new Error('InvalidStateError'));

		port.receive({ type: 'answer', sdp: { type: 'answer', sdp: 'answer-sdp' } });
		await drain();
		expect(port.disconnect).toHaveBeenCalled();
		expect(peer.closed).toBe(true);
		expect(jest.getTimerCount()).toBe(0);
	});

	test('follows the player to a bigger video, reusing the connection and letting go of the old capture', async () => {
		const first = mkVideo(720);
		const videos = [first];
		const { connect } = setup(videos);
		await inject();
		connect();
		const firstStream = first.mozCaptureStream.mock.results[0]!.value as ReturnType<typeof mkStream>;

		const second = mkVideo(1080);
		videos.push(second);
		jest.advanceTimersByTime(1000);

		const peer = fakePeer.made[0]!;
		expect(second.mozCaptureStream).toHaveBeenCalledTimes(1);
		expect(peer.senders).toHaveLength(2);
		expect(peer.senders.map(sender => sender.replaceTrack.mock.calls.length)).toEqual([1, 1]);
		expect(firstStream.tracks.every(track => track.stop.mock.calls.length === 1)).toBe(true);
	});

	test('ignores the ad video it let go of when that loads its next ad', async () => {
		const ad = mkVideo(720);
		const videos = [ad];
		const { connect } = setup(videos);
		await inject();
		connect();
		const game = mkVideo(1080);
		videos.push(game);
		jest.advanceTimersByTime(1000);

		const loadTrack = (video: ReturnType<typeof mkVideo>, track: fakeTrack) => {
			const stream = video.mozCaptureStream.mock.results[0]!.value as ReturnType<typeof mkStream>;
			for (const [, listener] of stream.addEventListener.mock.calls) (listener as (event: { track: fakeTrack }) => void)({ track });
		};
		const peer = fakePeer.made[0]!;
		const gameTracks = peer.senders.map(sender => sender.track);
		loadTrack(ad, { kind: 'video', stop: jest.fn() });
		loadTrack(ad, { kind: 'audio', stop: jest.fn() });
		expect(peer.senders.map(sender => sender.track)).toEqual(gameTracks);
		expect(peer.senders[0]!.track).toBe(gameTracks[0]);

		const nextQuality = { kind: 'video', stop: jest.fn() };
		loadTrack(game, nextQuality);
		expect(peer.senders[0]!.track).toBe(nextQuality);
	});

	test('seeks the captured video in place when the page kicks it, but only while the tab is hidden', async () => {
		const video = mkVideo(1080);
		const { connect } = setup([video]);
		await inject();
		const port = connect();
		video.advance(12.5);

		port.receive({ type: 'kick' });
		await drain();
		expect(video.seeks).toEqual([]);

		(globalThis as unknown as { document: { hidden: boolean } }).document.hidden = true;
		port.receive({ type: 'kick' });
		await drain();
		expect(video.seeks).toEqual([12.5]);
	});

	test('stops the capture, the connection and its reports when the page goes away', async () => {
		const video = mkVideo(1080);
		const { connect } = setup([video]);
		await inject();
		const port = connect();
		const stream = video.mozCaptureStream.mock.results[0]!.value as ReturnType<typeof mkStream>;
		const reported = port.statuses().length;

		port.drop();
		jest.advanceTimersByTime(5000);
		expect(fakePeer.made[0]!.closed).toBe(true);
		expect(stream.tracks.every(track => track.stop.mock.calls.length === 1)).toBe(true);
		expect(port.statuses()).toHaveLength(reported);
		expect(jest.getTimerCount()).toBe(0);
	});

	test('listens once however many times the page injects it, and only to the Multiview port', async () => {
		const { connect, connectListeners } = setup([mkVideo(1080)]);
		await inject();
		await inject();
		expect(connectListeners).toHaveLength(1);

		connect(mkPort('someone-else'));
		expect(fakePeer.made).toHaveLength(0);
	});
});

describe('finding the frame a site plays its video in', () => {
	const sized = (width: number, height: number, playing: boolean) => ({
		paused: !playing,
		readyState: playing ? 4 : 1,
		getBoundingClientRect: () => ({ width, height }),
	});

	test('measures the playing video in a frame over a bigger one that is stopped, and skips hidden ones', () => {
		Object.assign(globalThis, { document: { querySelectorAll: () => [sized(1280, 720, false), sized(0, 0, true), sized(640, 360, true)] } });
		expect(measureFrameVideo()).toEqual({ playing: true, area: 640 * 360 });
	});

	test('picks the frame with a playing video, then the biggest, and none when no frame has a video', () => {
		expect(pickRelayFrame([
			{ frameId: 0, result: { playing: false, area: 900 } },
			{ frameId: 4, result: { playing: true, area: 100 } },
			{ frameId: 7, result: { playing: true, area: 400 } },
		])).toBe(7);
		expect(pickRelayFrame([{ frameId: 0, result: { playing: false, area: 100 } }, { frameId: 2, result: { playing: false, area: 300 } }])).toBe(2);
		expect(pickRelayFrame([{ result: { playing: false, area: 100 } }])).toBe(0);
		expect(pickRelayFrame([{ frameId: 0, result: { playing: false, area: 0 } }, { frameId: 3, result: null }, { frameId: 5 }])).toBeNull();
	});
});
