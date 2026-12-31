import { createRelayLinks } from '../entrypoints/multiview/relayLinks';
import type { relayFeeds } from '../entrypoints/multiview/relayLinks';
import type { pageMessage, relayMessage, relayStatus } from '../utils/multiviewRelayProtocol';
import { relayInjectTimeoutMs, relayKickAfterMs, relayKickLimit, relayNoPictureMs, relayReconnectMs, relayReprobeAfterMs } from '../utils/multiviewRelayProtocol';

const drain = async () => {
	for (let i = 0; i < 10; i++) await Promise.resolve();
};

class fakePort {
	sent: pageMessage[] = [];
	disconnected = false;
	private listeners: ((message: relayMessage) => void)[] = [];
	private dropListeners: (() => void)[] = [];
	constructor(public name: string, public tabId: number, public frameId: number) {}
	postMessage = (message: pageMessage) => { this.sent.push(message); };
	disconnect = () => { this.disconnected = true; };
	onMessage = { addListener: (listener: (message: relayMessage) => void) => { this.listeners.push(listener); } };
	onDisconnect = { addListener: (listener: () => void) => { this.dropListeners.push(listener); } };
	receive = (message: relayMessage) => this.listeners.forEach(listener => listener(message));
	drop = () => this.dropListeners.forEach(listener => listener());
}

class fakePeer {
	framesDecoded = 0;
	closed = false;
	connectionState: RTCPeerConnectionState = 'connected';
	onconnectionstatechange: (() => void) | null = null;
	localDescription: { toJSON: () => RTCSessionDescriptionInit } | null = null;
	onicecandidate: ((event: { candidate: { toJSON: () => RTCIceCandidateInit } | null }) => void) | null = null;
	ontrack: ((event: { streams: unknown[]; track: unknown }) => void) | null = null;
	setRemoteDescription = jest.fn(async () => {});
	addIceCandidate = jest.fn(async () => {});
	createAnswer = jest.fn(async () => ({ type: 'answer', sdp: 'answer-sdp' }));
	setLocalDescription = jest.fn(async (description: RTCSessionDescriptionInit) => {
		this.localDescription = { toJSON: () => description };
	});
	close = () => { this.closed = true; };
	fail = () => {
		this.connectionState = 'failed';
		this.onconnectionstatechange?.();
	};
	getReceivers = () => [{
		track: { kind: 'video' },
		getStats: async () => new Map([['inbound', { type: 'inbound-rtp', framesDecoded: this.framesDecoded }]]),
	}];
}

const setup = () => {
	const ports: fakePort[] = [];
	const peers: fakePeer[] = [];
	let feeds: relayFeeds = { readyIds: new Set(), onAirIds: new Set(), streams: new Map(), protectedIds: new Set(), tile: false };
	const inject = jest.fn(async (_tabId: number): Promise<number | null> => 0);
	const links = createRelayLinks({
		inject,
		connect: (tabId, frameId) => {
			const port = new fakePort('multiview-relay', tabId, frameId);
			ports.push(port);
			return port;
		},
		createPeer: () => {
			const peer = new fakePeer();
			peers.push(peer);
			return peer as unknown as RTCPeerConnection;
		},
		publish: next => { feeds = next; },
	});
	const latest = <T>(list: T[]) => list[list.length - 1]!;
	const status = async (update: Partial<relayStatus> & { time: number; frames?: number }) => {
		if (update.frames !== undefined) latest(peers).framesDecoded = update.frames;
		latest(ports).receive({ type: 'status', playing: true, paused: false, captured: true, refusal: null, ...update });
		await drain();
	};
	const tick = async (ms: number) => {
		jest.advanceTimersByTime(ms);
		await drain();
	};
	const kicks = () => latest(ports).sent.filter(message => message.type === 'kick').length;
	return { links, inject, ports, peers, latest, status, tick, kicks, feeds: () => feeds };
};

beforeEach(() => {
	jest.useFakeTimers();
});

describe('a relayed box', () => {
	test('waits for decoded frames before it counts as playing, even while the game tab is already playing', async () => {
		const { links, inject, ports, status, tick, feeds } = setup();
		links.sync(new Map([['g1', 11]]));
		await drain();
		expect(inject).toHaveBeenCalledWith(11);
		expect(ports.map(port => port.tabId)).toEqual([11]);

		await status({ time: 1, frames: 0 });
		await tick(1000);
		await status({ time: 2, frames: 0 });
		expect(feeds().readyIds.has('g1')).toBe(false);
		expect(feeds().onAirIds.has('g1')).toBe(false);

		await tick(1000);
		await status({ time: 3, frames: 30 });
		expect(feeds().readyIds.has('g1')).toBe(true);
		expect(feeds().onAirIds.has('g1')).toBe(true);
	});

	test('drops off air when frames stop arriving, and kicks the capture once it has stalled long enough', async () => {
		const { links, latest, ports, status, tick, feeds } = setup();
		links.sync(new Map([['g1', 11]]));
		await drain();
		await status({ time: 1, frames: 10 });
		await tick(1000);
		await status({ time: 2, frames: 20 });
		expect(feeds().onAirIds.has('g1')).toBe(true);

		for (let time = 3; time <= 6; time++) {
			await tick(1000);
			await status({ time, frames: 20 });
		}
		expect(feeds().onAirIds.has('g1')).toBe(false);
		expect(latest(ports).sent.filter(message => message.type === 'kick')).toHaveLength(0);

		await tick(1000);
		await status({ time: 7, frames: 20 });
		expect(latest(ports).sent.filter(message => message.type === 'kick')).toHaveLength(1);

		await tick(1000);
		await status({ time: 8, frames: 20 });
		expect(latest(ports).sent.filter(message => message.type === 'kick')).toHaveLength(1);

		await tick(relayKickAfterMs);
		await status({ time: 12, frames: 20 });
		expect(latest(ports).sent.filter(message => message.type === 'kick')).toHaveLength(2);
	});

	test('stops kicking after a few tries, and starts again once frames have moved', async () => {
		const { links, status, tick, kicks } = setup();
		links.sync(new Map([['g1', 11]]));
		await drain();
		await status({ time: 1, frames: 10 });
		for (let waited = 1; waited <= 40; waited++) {
			await tick(1000);
			await status({ time: 1, frames: 10 });
		}
		expect(kicks()).toBe(relayKickLimit);

		await tick(1000);
		await status({ time: 41, frames: 20 });
		for (let waited = 1; waited <= 7; waited++) {
			await tick(1000);
			await status({ time: 41, frames: 20 });
		}
		expect(kicks()).toBe(relayKickLimit + 1);
	});

	test('never kicks a paused video or one the player refused to hand over', async () => {
		const { links, latest, ports, status, tick } = setup();
		links.sync(new Map([['g1', 11]]));
		await drain();
		for (let time = 1; time <= 8; time++) {
			await status({ time: 0, playing: false, paused: true, frames: 0 });
			await status({ time, captured: false, frames: 0 });
			await tick(1000);
		}
		expect(latest(ports).sent.filter(message => message.type === 'kick')).toHaveLength(0);
	});

	test('answers the game tab\'s offer and passes connection candidates both ways', async () => {
		const { links, latest, ports, peers } = setup();
		links.sync(new Map([['g1', 11]]));
		await drain();

		latest(ports).receive({ type: 'offer', sdp: { type: 'offer', sdp: 'offer-sdp' } });
		await drain();
		expect(latest(peers).setRemoteDescription).toHaveBeenCalledWith({ type: 'offer', sdp: 'offer-sdp' });
		expect(latest(ports).sent).toContainEqual({ type: 'answer', sdp: { type: 'answer', sdp: 'answer-sdp' } });

		latest(ports).receive({ type: 'ice', candidate: { candidate: 'remote' } });
		await drain();
		expect(latest(peers).addIceCandidate).toHaveBeenCalledWith({ candidate: 'remote' });

		latest(peers).onicecandidate?.({ candidate: { toJSON: () => ({ candidate: 'local' }) } });
		latest(peers).onicecandidate?.({ candidate: null });
		expect(latest(ports).sent).toEqual(expect.arrayContaining([{ type: 'ice', candidate: { candidate: 'local' } }, { type: 'ice', candidate: null }]));
	});

	test('hangs up and starts over when the connection cannot be set up', async () => {
		const { links, inject, ports, peers, tick } = setup();
		links.sync(new Map([['g1', 11]]));
		await drain();
		peers[0]!.setRemoteDescription.mockRejectedValueOnce(new Error('InvalidStateError'));

		ports[0]!.receive({ type: 'offer', sdp: { type: 'offer', sdp: 'offer-sdp' } });
		await drain();
		expect(ports[0]!.disconnected).toBe(true);
		expect(peers[0]!.closed).toBe(true);

		await tick(relayReconnectMs);
		expect(inject).toHaveBeenCalledTimes(2);
		expect(ports).toHaveLength(2);
	});

	test('marks a box whose player is DRM protected, so another feed can take it over, and unmarks it when it goes', async () => {
		const { links, status, feeds } = setup();
		links.sync(new Map([['g1', 11], ['g2', 12]]));
		await drain();
		await status({ time: 1, captured: false, refusal: 'protected', frames: 0 });
		expect([...feeds().protectedIds]).toEqual(['g2']);

		await status({ time: 2, captured: false, refusal: 'failed', frames: 0 });
		expect(feeds().protectedIds.size).toBe(0);

		await status({ time: 3, captured: false, refusal: 'protected', frames: 0 });
		links.sync(new Map([['g1', 11]]));
		expect(feeds().protectedIds.size).toBe(0);
	});

	test('connects to the frame the tab plays its video in', async () => {
		const { links, inject, ports } = setup();
		inject.mockResolvedValueOnce(3);
		links.sync(new Map([['g1', 11]]));
		await drain();
		expect(ports.map(port => [port.tabId, port.frameId])).toEqual([[11, 3]]);
	});

	test('looks again for a video when the player will not hand one over, but not when it is protected', async () => {
		const { links, inject, ports, status, tick } = setup();
		links.sync(new Map([['g1', 11], ['g2', 12]]));
		await drain();
		const [first, second] = ports;
		for (let time = 1; time * 1000 <= relayReprobeAfterMs + 1000; time++) {
			first!.receive({ type: 'status', playing: true, paused: false, captured: false, refusal: 'failed', time });
			second!.receive({ type: 'status', playing: true, paused: false, captured: false, refusal: 'protected', time });
			await tick(1000);
		}
		expect(first!.disconnected).toBe(true);
		expect(second!.disconnected).toBe(false);

		await tick(relayReconnectMs);
		expect(inject.mock.calls.map(([tabId]) => tabId)).toEqual([11, 12, 11]);
		expect(ports.map(port => port.tabId)).toEqual([11, 12, 11]);
		await status({ time: 1 });
		expect(ports.filter(port => port.disconnected)).toEqual([first]);
	});

	test('shows the stream the game tab sends', async () => {
		const { links, latest, peers, feeds } = setup();
		links.sync(new Map([['g1', 11]]));
		await drain();
		const stream = { id: 'stream' };
		latest(peers).ontrack?.({ streams: [stream], track: {} });
		expect(feeds().streams.get('g1')).toBe(stream);
	});
});

describe('a relay that loses its game tab', () => {
	test('reconnects after the tab drops the connection and counts frames from zero again', async () => {
		const { links, inject, ports, peers, status, tick, feeds } = setup();
		links.sync(new Map([['g1', 11]]));
		await drain();
		await status({ time: 1, frames: 100 });
		await tick(1000);
		await status({ time: 2, frames: 200 });
		expect(feeds().onAirIds.has('g1')).toBe(true);

		ports[0]!.drop();
		expect(peers[0]!.closed).toBe(true);
		await tick(relayReconnectMs);
		expect(inject).toHaveBeenCalledTimes(2);
		expect(ports).toHaveLength(2);

		await tick(3000);
		expect(feeds().onAirIds.has('g1')).toBe(false);
		await status({ time: 10, frames: 5 });
		await tick(1000);
		await status({ time: 11, frames: 10 });
		expect(feeds().onAirIds.has('g1')).toBe(true);
	});

	test('keeps trying a tab it could not reach, or one with no video in any frame yet', async () => {
		const { links, inject, ports, tick } = setup();
		inject.mockRejectedValueOnce(new Error('Missing host permission for the tab')).mockResolvedValueOnce(null);
		links.sync(new Map([['g1', 11]]));
		await drain();
		expect(ports).toHaveLength(0);

		await tick(relayReconnectMs);
		expect(ports).toHaveLength(0);
		await tick(relayReconnectMs);
		expect(inject).toHaveBeenCalledTimes(3);
		expect(ports).toHaveLength(1);
	});

	test('tries again when reaching into the tab never finishes', async () => {
		const { links, inject, ports, tick } = setup();
		inject.mockReturnValueOnce(new Promise(() => {}));
		links.sync(new Map([['g1', 11]]));
		await drain();
		await tick(relayInjectTimeoutMs - 1);
		expect(ports).toHaveLength(0);

		await tick(1);
		await tick(relayReconnectMs);
		expect(inject).toHaveBeenCalledTimes(2);
		expect(ports).toHaveLength(1);
	});

	test('ignores a report that was on its way when the box left', async () => {
		const { links, latest, ports, feeds } = setup();
		links.sync(new Map([['g1', 11]]));
		await drain();
		latest(ports).receive({ type: 'status', playing: true, paused: false, captured: false, refusal: 'protected', time: 1 });
		links.sync(new Map());
		await drain();
		expect(feeds().protectedIds.size).toBe(0);
		expect(feeds().tile).toBe(false);
	});

	test('switches to the new tab when the game moves, and lets go for good when the box leaves', async () => {
		const { links, inject, ports, peers, latest, status, tick, feeds } = setup();
		links.sync(new Map([['g1', 11]]));
		await drain();
		latest(peers).ontrack?.({ streams: [{ id: 'first' }], track: {} });
		await status({ time: 1, frames: 10 });
		await tick(1000);
		await status({ time: 2, frames: 20 });

		links.sync(new Map([['g1', 12]]));
		await drain();
		expect(ports[0]!.disconnected).toBe(true);
		expect(peers[0]!.closed).toBe(true);
		expect(ports[1]!.tabId).toBe(12);
		expect(feeds().readyIds.has('g1')).toBe(true);

		links.sync(new Map());
		expect(ports[1]!.disconnected).toBe(true);
		expect(feeds().readyIds.size).toBe(0);
		expect(feeds().streams.size).toBe(0);
		ports[1]!.drop();
		await tick(relayReconnectMs * 3);
		expect(inject).toHaveBeenCalledTimes(2);
	});

	test('stops every link and timer when the page closes', async () => {
		const { links, ports, tick } = setup();
		links.sync(new Map([['g1', 11], ['g2', 12]]));
		await drain();
		links.stop();
		expect(ports.every(port => port.disconnected)).toBe(true);
		ports.forEach(port => port.drop());
		await tick(relayReconnectMs);
		expect(ports).toHaveLength(2);
		expect(jest.getTimerCount()).toBe(0);
	});
});

describe('a relay whose connection dies while the game plays on in its tab', () => {
	const playing = async () => {
		const relay = setup();
		relay.links.sync(new Map([['g1', 11]]));
		await drain();
		relay.links.show();
		await relay.status({ time: 1, frames: 10 });
		await relay.tick(1000);
		await relay.status({ time: 2, frames: 20 });
		expect(relay.feeds().onAirIds.has('g1')).toBe(true);
		return relay;
	};

	test('connects again, and tiles the games if the new connection fails before a picture arrives', async () => {
		const { ports, peers, tick, feeds } = await playing();
		peers[0]!.fail();
		expect(ports[0]!.disconnected).toBe(true);
		expect(peers[0]!.closed).toBe(true);
		await tick(relayReconnectMs);
		expect(ports).toHaveLength(2);
		expect(feeds().tile).toBe(false);

		peers[1]!.fail();
		expect(feeds().tile).toBe(true);
	});

	test('gets another reconnect once the picture has come back', async () => {
		const { peers, status, tick, feeds } = await playing();
		peers[0]!.fail();
		await tick(relayReconnectMs);
		await status({ time: 5, frames: 30 });
		peers[1]!.fail();
		expect(feeds().tile).toBe(false);
		await tick(relayReconnectMs);
		expect(peers).toHaveLength(3);
	});

	test('connects again when kicking the capture brings no picture back', async () => {
		const { ports, status, tick, feeds } = await playing();
		let time = 3;
		const playWithoutPicture = async (seconds: number) => {
			for (let second = 0; second < seconds; second++) {
				await tick(1000);
				await status({ time: time++, frames: 0 });
			}
		};
		const untilGivenUp = ((relayKickLimit + 1) * (relayKickAfterMs + 1000)) / 1000;
		await playWithoutPicture(untilGivenUp);
		expect(ports[0]!.disconnected).toBe(true);
		expect(feeds().tile).toBe(false);

		await playWithoutPicture(untilGivenUp + (relayReconnectMs / 1000));
		expect(feeds().tile).toBe(true);
	});
});

describe('falling back to tiled windows', () => {
	test('asks for them once a protected box is on screen, not while the page is hidden', async () => {
		const { links, status, feeds } = setup();
		links.sync(new Map([['g1', 11]]));
		await drain();
		await status({ time: 1, captured: false, refusal: 'protected', frames: 0 });
		expect(feeds().tile).toBe(false);

		links.show();
		expect(feeds().tile).toBe(true);
	});

	test('asks for them when a box still has no picture 30 seconds after the page is shown', async () => {
		const { links, ports, peers, tick, feeds } = setup();
		links.sync(new Map([['g1', 11], ['g2', 12]]));
		await drain();
		const playFirst = async (time: number) => {
			peers[0]!.framesDecoded = time * 30;
			ports[0]!.receive({ type: 'status', playing: true, paused: false, captured: true, refusal: null, time });
			await drain();
		};
		await tick(relayNoPictureMs * 2);
		expect(feeds().tile).toBe(false);

		links.show();
		for (let time = 1; time * 1000 < relayNoPictureMs; time++) {
			await playFirst(time);
			await tick(1000);
		}
		expect(feeds().readyIds.has('g1')).toBe(true);
		expect(feeds().tile).toBe(false);

		await tick(1000);
		expect(feeds().tile).toBe(true);
	});

	test('gives a box that joins later its own 30 seconds', async () => {
		const { links, status, tick, feeds } = setup();
		links.sync(new Map([['g1', 11]]));
		await drain();
		links.show();
		await status({ time: 1, frames: 10 });
		await tick(1000);
		await status({ time: 2, frames: 20 });
		await tick(relayNoPictureMs - 10_000);

		links.sync(new Map([['g1', 11], ['g2', 12]]));
		await drain();
		await tick(relayNoPictureMs - 1000);
		expect(feeds().tile).toBe(false);
		await tick(1000);
		expect(feeds().tile).toBe(true);
	});
});
