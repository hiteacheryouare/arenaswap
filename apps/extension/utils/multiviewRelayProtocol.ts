export const relayScriptPath = '/multiviewRelay.js';
export const relayPortName = 'multiview-relay';
export const relayStatusEveryMs = 1000;
export const relayReconnectMs = 2000;
export const relayInjectTimeoutMs = 5000;
export const relayKickAfterMs = 4000;
export const relayKickLimit = 3;
export const relayReprobeAfterMs = 5000;
export const relayNoPictureMs = 30_000;

export type relayRefusal = 'protected' | 'failed';

export interface relayStatus {
	playing: boolean;
	paused: boolean;
	time: number;
	captured: boolean;
	refusal: relayRefusal | null;
}

export type relayMessage =
	| { type: 'offer'; sdp: RTCSessionDescriptionInit }
	| { type: 'ice'; candidate: RTCIceCandidateInit | null }
	| ({ type: 'status' } & relayStatus);

export type pageMessage =
	| { type: 'answer'; sdp: RTCSessionDescriptionInit }
	| { type: 'ice'; candidate: RTCIceCandidateInit | null }
	| { type: 'kick' };

export interface frameVideo {
	playing: boolean;
	area: number;
}

export const measureFrameVideo = (): frameVideo => {
	let best: frameVideo = { playing: false, area: 0 };
	for (const video of document.querySelectorAll('video')) {
		const { width, height } = video.getBoundingClientRect();
		const candidate = { playing: video.readyState >= 2 && !video.paused, area: Math.round(width * height) };
		if (candidate.area === 0) continue;
		if ((candidate.playing && !best.playing) || (candidate.playing === best.playing && candidate.area > best.area)) best = candidate;
	}
	return best;
};

const isFrameVideo = (value: unknown): value is frameVideo => (
	typeof (value as frameVideo | null)?.area === 'number' && typeof (value as frameVideo).playing === 'boolean'
);

export const pickRelayFrame = (results: readonly { frameId?: number; result?: unknown }[]): number | null => {
	let best: { frameId: number; video: frameVideo } | null = null;
	for (const { frameId = 0, result } of results) {
		if (!isFrameVideo(result) || result.area === 0) continue;
		const better = !best
			|| (result.playing && !best.video.playing)
			|| (result.playing === best.video.playing && result.area > best.video.area);
		if (better) best = { frameId, video: result };
	}
	return best?.frameId ?? null;
};

export interface relayPort<incoming, outgoing> {
	name: string;
	postMessage: (message: outgoing) => void;
	disconnect: () => void;
	onMessage: { addListener: (listener: (message: incoming) => void) => void };
	onDisconnect: { addListener: (listener: () => void) => void };
}
