import type { pageMessage, relayMessage, relayPort, relayStatus } from '../../utils/multiviewRelayProtocol';
import { relayInjectTimeoutMs, relayKickAfterMs, relayKickLimit, relayNoPictureMs, relayReconnectMs, relayReprobeAfterMs } from '../../utils/multiviewRelayProtocol';
import { isOnAir, keepOnly, sameIds, stallMs, trackPlayback } from './boxFeeds';
import type { playbackState } from './boxFeeds';

const onAirCheckMs = 1000;

type pagePort = relayPort<relayMessage, pageMessage>;

export interface relayFeeds {
	readyIds: ReadonlySet<string>;
	onAirIds: ReadonlySet<string>;
	streams: ReadonlyMap<string, MediaStream>;
	protectedIds: ReadonlySet<string>;
	tile: boolean;
}

export interface relayLinkDeps {
	inject: (tabId: number) => Promise<number | null>;
	connect: (tabId: number, frameId: number) => pagePort;
	createPeer: () => RTCPeerConnection;
	publish: (feeds: relayFeeds) => void;
}

interface relayLink {
	gameId: string;
	tabId: number;
	closed: boolean;
	addedAt: number;
	port?: pagePort;
	peer?: RTCPeerConnection;
	retry?: ReturnType<typeof setTimeout>;
	connectedAt: number;
	framesDecoded: number;
	decodedAt?: number;
	kickedAt?: number;
	kicks: number;
	time?: number;
	reconnecting?: boolean;
	playback?: playbackState;
}

const framesDecoded = async (peer: RTCPeerConnection): Promise<number> => {
	const receiver = peer.getReceivers().find(candidate => candidate.track.kind === 'video');
	if (!receiver) return 0;
	let frames = 0;
	(await receiver.getStats()).forEach((entry: RTCStats & Partial<RTCInboundRtpStreamStats>) => {
		if (entry.type === 'inbound-rtp') frames = entry.framesDecoded ?? 0;
	});
	return frames;
};

const isDecoding = (link: relayLink, now: number) => link.decodedAt !== undefined && now - link.decodedAt < stallMs;

const isLinkOnAir = (link: relayLink, now: number) => link.playback !== undefined && isOnAir(link.playback, now) && isDecoding(link, now);

const isKickDue = (link: relayLink, status: relayStatus, now: number) => (
	status.captured
	&& !status.paused
	&& link.kicks < relayKickLimit
	&& now - (link.decodedAt ?? link.connectedAt) > relayKickAfterMs
	&& (link.kickedAt === undefined || now - link.kickedAt > relayKickAfterMs)
);

const hasLostPicture = (link: relayLink, status: relayStatus, now: number) => (
	status.captured
	&& link.time !== undefined
	&& status.time > link.time
	&& link.kicks >= relayKickLimit
	&& now - (link.kickedAt ?? now) > relayKickAfterMs
);

const without = (ids: ReadonlySet<string>, id: string): ReadonlySet<string> => new Set([...ids].filter(other => other !== id));

const post = (port: pagePort, message: pageMessage) => {
	try {
		port.postMessage(message);
	} catch {}
};

export const createRelayLinks = (deps: relayLinkDeps) => {
	const links = new Map<string, relayLink>();
	let feeds: relayFeeds = { readyIds: new Set(), onAirIds: new Set(), streams: new Map(), protectedIds: new Set(), tile: false };
	let stopped = false;
	let shownAt: number | undefined;

	const publish = (next: Partial<relayFeeds>) => {
		feeds = { ...feeds, ...next };
		if (!stopped) deps.publish(feeds);
	};

	const hasNoPicture = (link: relayLink, now: number) => (
		feeds.protectedIds.has(link.gameId)
		|| (shownAt !== undefined && !feeds.readyIds.has(link.gameId) && now - Math.max(link.addedAt, shownAt) >= relayNoPictureMs)
	);

	const checkTiles = (now: number) => {
		if (feeds.tile || shownAt === undefined) return;
		if ([...links.values()].some(link => hasNoPicture(link, now))) publish({ tile: true });
	};

	const refreshOnAir = () => {
		const now = Date.now();
		const onAirIds = new Set([...links.values()].filter(link => isLinkOnAir(link, now)).map(link => link.gameId));
		if (!sameIds(onAirIds, feeds.onAirIds)) publish({ onAirIds });
		checkTiles(now);
	};

	// Quirk: The game tab can be playing for seconds before this end decodes a picture, so a box counts as
	// playing only once frames arrive.
	const noteStatus = async (link: relayLink, peer: RTCPeerConnection, status: relayStatus) => {
		const frames = await framesDecoded(peer);
		if (link.peer !== peer) return;
		const now = Date.now();
		if (frames > link.framesDecoded) {
			link.framesDecoded = frames;
			link.decodedAt = now;
			link.kicks = 0;
			link.reconnecting = false;
		}
		const lostPicture = hasLostPicture(link, status, now);
		link.time = status.time;
		const { state, advanced } = trackPlayback(link.playback, { ...status, playing: status.playing && status.captured && isDecoding(link, now) }, now);
		link.playback = state;
		if (advanced && !feeds.readyIds.has(link.gameId)) publish({ readyIds: new Set([...feeds.readyIds, link.gameId]) });
		const isProtected = status.refusal === 'protected';
		if (isProtected !== feeds.protectedIds.has(link.gameId)) {
			publish({ protectedIds: isProtected ? new Set([...feeds.protectedIds, link.gameId]) : without(feeds.protectedIds, link.gameId) });
		}
		if (link.port && isKickDue(link, status, now)) {
			link.kickedAt = now;
			link.kicks += 1;
			post(link.port, { type: 'kick' });
		}
		refreshOnAir();
		if (lostPicture) reconnect(link, peer);
		else if (!status.captured && status.refusal !== 'protected' && now - link.connectedAt > relayReprobeAfterMs) restart(link, peer);
	};

	const restart = (link: relayLink, peer: RTCPeerConnection) => {
		const { port } = link;
		if (!port) return;
		try {
			port.disconnect();
		} catch {}
		hangUp(link, port, peer);
	};

	const reconnect = (link: relayLink, peer: RTCPeerConnection) => {
		if (link.reconnecting && shownAt !== undefined && !feeds.tile) publish({ tile: true });
		link.reconnecting = true;
		restart(link, peer);
	};

	const retryLater = (link: relayLink) => {
		link.retry = setTimeout(() => void connect(link), relayReconnectMs);
	};

	const hangUp = (link: relayLink, port: pagePort, peer: RTCPeerConnection) => {
		peer.close();
		if (link.port !== port) return;
		link.port = undefined;
		link.peer = undefined;
		if (!link.closed) retryLater(link);
	};

	const answer = async (link: relayLink, port: pagePort, peer: RTCPeerConnection, message: relayMessage) => {
		try {
			if (message.type === 'offer') {
				await peer.setRemoteDescription(message.sdp);
				await peer.setLocalDescription(await peer.createAnswer());
				if (peer.localDescription) post(port, { type: 'answer', sdp: peer.localDescription.toJSON() });
			} else if (message.type === 'ice') {
				if (message.candidate) await peer.addIceCandidate(message.candidate);
			} else {
				await noteStatus(link, peer, message);
			}
		} catch {
			try {
				port.disconnect();
			} catch {}
			hangUp(link, port, peer);
		}
	};

	// Quirk: Firefox's executeScript into every frame can hang for good while the page is swapping frames,
	// as ad-heavy players do when playback starts, so a stalled injection is treated as a miss and tried again.
	const injectWithin = (tabId: number) => new Promise<number | null>(resolve => {
		const timer = setTimeout(() => resolve(null), relayInjectTimeoutMs);
		deps.inject(tabId).then(resolve, () => resolve(null)).finally(() => clearTimeout(timer));
	});

	const connect = async (link: relayLink) => {
		if (link.closed) return;
		const frameId = await injectWithin(link.tabId);
		if (link.closed) return;
		if (frameId === null) {
			retryLater(link);
			return;
		}
		const port = deps.connect(link.tabId, frameId);
		const peer = deps.createPeer();
		Object.assign(link, { port, peer, connectedAt: Date.now(), framesDecoded: 0, decodedAt: undefined, kickedAt: undefined, kicks: 0, playback: undefined });
		peer.onicecandidate = event => post(port, { type: 'ice', candidate: event.candidate?.toJSON() ?? null });
		peer.onconnectionstatechange = () => {
			if (peer.connectionState === 'failed' && link.peer === peer) reconnect(link, peer);
		};
		peer.ontrack = event => {
			const stream = event.streams[0] ?? new MediaStream([event.track]);
			if (feeds.streams.get(link.gameId) !== stream) publish({ streams: new Map([...feeds.streams, [link.gameId, stream]]) });
		};
		port.onMessage.addListener(message => void answer(link, port, peer, message));
		port.onDisconnect.addListener(() => hangUp(link, port, peer));
	};

	const drop = (link: relayLink) => {
		link.closed = true;
		clearTimeout(link.retry);
		try {
			link.port?.disconnect();
		} catch {}
		link.peer?.close();
		link.port = undefined;
		link.peer = undefined;
		links.delete(link.gameId);
		if (feeds.streams.has(link.gameId)) publish({ streams: new Map([...feeds.streams].filter(([gameId]) => gameId !== link.gameId)) });
		if (feeds.protectedIds.has(link.gameId)) publish({ protectedIds: without(feeds.protectedIds, link.gameId) });
	};

	const ticker = setInterval(refreshOnAir, onAirCheckMs);

	return {
		sync: (tabIdByGameId: ReadonlyMap<string, number>) => {
			for (const link of links.values()) {
				if (tabIdByGameId.get(link.gameId) !== link.tabId) drop(link);
			}
			for (const [gameId, tabId] of tabIdByGameId) {
				if (links.has(gameId)) continue;
				const link: relayLink = { gameId, tabId, closed: false, addedAt: Date.now(), connectedAt: Date.now(), framesDecoded: 0, kicks: 0 };
				links.set(gameId, link);
				void connect(link);
			}
			const readyIds = keepOnly(feeds.readyIds, new Set(tabIdByGameId.keys()));
			if (readyIds !== feeds.readyIds) publish({ readyIds });
		},
		show: () => {
			shownAt ??= Date.now();
			checkTiles(shownAt);
		},
		stop: () => {
			stopped = true;
			clearInterval(ticker);
			for (const link of links.values()) drop(link);
		},
	};
};
