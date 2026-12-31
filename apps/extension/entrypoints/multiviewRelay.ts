import { browser } from 'wxt/browser';
import type { pageMessage, relayMessage, relayPort, relayRefusal } from '../utils/multiviewRelayProtocol';
import { relayPortName, relayStatusEveryMs } from '../utils/multiviewRelayProtocol';
import { isPlaying, playingVideo } from '../utils/playingVideo';

// Quirk: Firefox enforces X-Frame-Options and frame-ancestors on frames inside an extension page, and AMO
// forbids relaxing them, so the boxes play this tab's own video over a local WebRTC connection instead.
// Players that use EME refuse the capture.

const maxVideoBitrate = 8_000_000;

interface firefoxVideo extends HTMLVideoElement {
	mozCaptureStream: () => MediaStream;
}

const captureVideo = (video: HTMLVideoElement): MediaStream => (video as firefoxVideo).mozCaptureStream();

const refusalOf = (error: unknown): relayRefusal => (
	error instanceof Error && error.name === 'NotSupportedError' && /EME/.test(error.message) ? 'protected' : 'failed'
);

interface relayWindow {
	arenaswapRelayListening?: boolean;
}

// Quirk: on a busy machine, Firefox's VP8 encoder can take up to a second per 1080p frame while 720p stays
// in the milliseconds, so the relay sends at most 720p.
const maxRelayWidth = 1280;
const maxRelayHeight = 720;

const relayDownscale = (video: HTMLVideoElement): number => (
	Math.max(1, video.videoWidth / maxRelayWidth, video.videoHeight / maxRelayHeight)
);

const encodeAt = (sender: RTCRtpSender, scale: number) => {
	const params = sender.getParameters() as RTCRtpSendParameters & { degradationPreference?: string };
	params.encodings = (params.encodings?.length ? params.encodings : [{}]).map(encoding => ({ ...encoding, maxBitrate: maxVideoBitrate, scaleResolutionDownBy: scale }));
	params.degradationPreference = 'maintain-resolution';
	sender.setParameters(params).catch(() => {});
};

const seekInPlace = (video: HTMLVideoElement) => {
	const at = video.currentTime;
	video.currentTime = at;
};

const relay = (port: relayPort<pageMessage, relayMessage>) => {
	const pc = new RTCPeerConnection();
	const senders = new Map<string, RTCRtpSender>();
	let open = true;
	let captured: HTMLVideoElement | undefined;
	let stream: MediaStream | undefined;
	let refusal: relayRefusal | null = null;
	let scale: number | undefined;

	const post = (message: relayMessage) => {
		if (!open) return;
		try {
			port.postMessage(message);
		} catch {
			open = false;
		}
	};

	const fitVideo = () => {
		const sender = senders.get('video');
		if (!sender || !captured) return;
		const next = relayDownscale(captured);
		if (next === scale) return;
		scale = next;
		encodeAt(sender, next);
	};

	const send = (track: MediaStreamTrack, from: MediaStream) => {
		const sender = senders.get(track.kind);
		if (sender) {
			if (sender.track !== track) sender.replaceTrack(track).catch(() => {});
		} else {
			senders.set(track.kind, pc.addTrack(track, from));
		}
		if (track.kind === 'video') fitVideo();
	};

	const stopCapture = () => {
		for (const track of stream?.getTracks() ?? []) track.stop();
	};

	const follow = () => {
		const video = playingVideo();
		if (!video || video === captured || !isPlaying(video)) return;
		let next: MediaStream;
		try {
			next = captureVideo(video);
		} catch (error) {
			refusal = refusalOf(error);
			return;
		}
		refusal = null;
		stopCapture();
		captured = video;
		stream = next;
		for (const track of next.getTracks()) send(track, next);
		// Quirk: A capture outlives the switch to another video and gains tracks whenever its own loads something new.
		next.addEventListener('addtrack', event => {
			if (stream === next) send((event as MediaStreamTrackEvent).track, next);
		});
	};

	const report = () => {
		follow();
		fitVideo();
		const video = captured ?? playingVideo();
		post({
			type: 'status',
			playing: isPlaying(video),
			paused: video?.paused ?? true,
			time: video?.currentTime ?? 0,
			captured: captured !== undefined && captured === video,
			refusal,
		});
	};

	const timer = setInterval(report, relayStatusEveryMs);
	const close = () => {
		open = false;
		clearInterval(timer);
		pc.close();
		stopCapture();
	};
	const hangUp = () => {
		close();
		port.disconnect();
	};

	pc.onicecandidate = event => post({ type: 'ice', candidate: event.candidate?.toJSON() ?? null });
	pc.onnegotiationneeded = async () => {
		try {
			await pc.setLocalDescription(await pc.createOffer());
			if (pc.localDescription) post({ type: 'offer', sdp: pc.localDescription.toJSON() });
		} catch {
			hangUp();
		}
	};

	port.onMessage.addListener(async message => {
		try {
			if (message.type === 'answer') await pc.setRemoteDescription(message.sdp);
			else if (message.type === 'ice' && message.candidate) await pc.addIceCandidate(message.candidate);
			// Quirk: Firefox suspends decoding for a video that starts playing in a hidden tab, and a capture
			// of it gets no picture until something seeks. A tab on screen is decoding, so it's left alone.
			else if (message.type === 'kick' && captured && document.hidden) seekInPlace(captured);
		} catch {
			hangUp();
		}
	});

	port.onDisconnect.addListener(close);
	report();
};

export default defineUnlistedScript({
	include: ['firefox'],
	main() {
		// Quirk: The Multiview page injects this file again every time it reconnects to the tab.
		const injected = window as typeof window & relayWindow;
		if (injected.arenaswapRelayListening) return;
		injected.arenaswapRelayListening = true;
		browser.runtime.onConnect.addListener(port => {
			if (port.name === relayPortName) relay(port);
		});
	},
});
