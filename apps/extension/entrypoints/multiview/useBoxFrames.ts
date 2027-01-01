import type { ExtensionMessage, MultiviewBox, MultiviewFrameReply, MultiviewFrameStatusMessage } from '@arenaswap/core/types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { browser } from 'wxt/browser';
import { isOnAir, keepOnly, sameIds, trackPlayback } from './boxFeeds';
import type { playbackState } from './boxFeeds';
import { nextSeek } from './boxSeek';
import type { seekProgress } from './boxSeek';

interface frameSender {
	tab?: { id?: number };
	frameId?: number;
}

const onAirAt = (frames: ReadonlyMap<number, playbackState>, gameByFrameId: ReadonlyMap<number, string>, now: number) => {
	const onAir = new Set<string>();
	for (const [frameId, frame] of frames) {
		const gameId = gameByFrameId.get(frameId);
		if (gameId && isOnAir(frame, now)) onAir.add(gameId);
	}
	return onAir;
};

const send = (message: ExtensionMessage) => {
	browser.runtime.sendMessage(message).catch(() => {});
};

export default (tabId: number | null, boxes: readonly MultiviewBox[], pageShown: boolean) => {
	const [readyIds, setReadyIds] = useState<ReadonlySet<string>>(() => new Set());
	const [onAirIds, setOnAirIds] = useState<ReadonlySet<string>>(() => new Set());
	const [hrefs, setHrefs] = useState<ReadonlyMap<string, string>>(() => new Map());
	const audibleRef = useRef<string | null>(null);
	const gameByFrameId = useRef(new Map<number, string>());
	const frames = useRef(new Map<number, playbackState>());
	const seeks = useRef(new Map<string, seekProgress>());
	const leading = useRef(new Set<string>());
	const latest = useRef({ boxes, pageShown });
	useEffect(() => { latest.current = { boxes, pageShown }; }, [boxes, pageShown]);

	useEffect(() => {
		if (tabId === null) return;

		const resolveGame = async (frameId: number, status: MultiviewFrameStatusMessage): Promise<string | undefined> => {
			const known = gameByFrameId.current.get(frameId);
			if (known) return known;
			if (status.firstLevel) {
				gameByFrameId.current.set(frameId, status.name);
				return status.name;
			}
			let currentId = frameId;
			let current = await browser.webNavigation.getFrame({ tabId, frameId });
			while (current && current.parentFrameId > 0) {
				currentId = current.parentFrameId;
				current = await browser.webNavigation.getFrame({ tabId, frameId: currentId });
			}
			const gameId = gameByFrameId.current.get(currentId);
			if (gameId) gameByFrameId.current.set(frameId, gameId);
			return gameId;
		};

		const isPlaced = (gameId: string) => (
			leading.current.has(gameId)
			|| seeks.current.get(gameId)?.caughtUp === true
			|| !latest.current.boxes.some(box => box.gameId === gameId && box.dvrTarget)
		);

		// Quirk: A box loads a second copy of the page, which starts wherever the site likes. Until it
		// catches up the game's own tab keeps the time. After that the box is what the fan pauses and skips.
		const keepPlace = (gameId: string, { time, duration, paused }: MultiviewFrameStatusMessage): number | undefined => {
			const target = latest.current.boxes.find(box => box.gameId === gameId)?.dvrTarget;
			if (leading.current.has(gameId)) {
				if (duration !== null) send({ type: 'DVR_BOX_VIDEO', gameId, time, duration, paused });
				return undefined;
			}
			if (!target) return undefined;
			const { progress, seekTo, stuck } = nextSeek(seeks.current.get(gameId), { time, duration }, target, Date.now());
			seeks.current.set(gameId, progress);
			if (stuck) send({ type: 'DVR_BOX_STUCK', gameId });
			if (progress.caughtUp && latest.current.pageShown) leading.current.add(gameId);
			return seekTo;
		};

		const refresh = () => {
			const onAir = onAirAt(frames.current, gameByFrameId.current, Date.now());
			const next = new Set([...onAir].filter(isPlaced));
			setOnAirIds(current => (sameIds(current, next) ? current : next));
		};

		const listener = (message: ExtensionMessage, sender: frameSender) => {
			if (message.type !== 'MULTIVIEW_FRAME_STATUS' || sender.tab?.id !== tabId || sender.frameId === undefined) return;
			const frameId = sender.frameId;
			return resolveGame(frameId, message).then((gameId): MultiviewFrameReply => {
				if (!gameId) return {};
				if (message.firstLevel) setHrefs(current => (current.get(gameId) === message.href ? current : new Map([...current, [gameId, message.href]])));
				const { state, advanced } = trackPlayback(frames.current.get(frameId), message, Date.now());
				frames.current.set(frameId, state);
				const seekTo = keepPlace(gameId, message);
				if (advanced && isPlaced(gameId)) setReadyIds(ready => (ready.has(gameId) ? ready : new Set([...ready, gameId])));
				refresh();
				return { muted: gameId !== audibleRef.current, ...(seekTo === undefined ? {} : { seekTo }) };
			}).catch(() => ({}));
		};

		browser.runtime.onMessage.addListener(listener);
		const ticker = setInterval(refresh, 1000);
		return () => {
			browser.runtime.onMessage.removeListener(listener);
			clearInterval(ticker);
		};
	}, [tabId]);

	const boxedKey = boxes.map(box => box.gameId).join(',');
	useEffect(() => {
		const boxed = new Set(boxedKey.split(',').filter(Boolean));
		for (const [frameId, gameId] of gameByFrameId.current) {
			if (boxed.has(gameId)) continue;
			gameByFrameId.current.delete(frameId);
			frames.current.delete(frameId);
			seeks.current.delete(gameId);
			leading.current.delete(gameId);
		}
		setReadyIds(current => keepOnly(current, boxed));
		setHrefs(current => ([...current.keys()].every(id => boxed.has(id)) ? current : new Map([...current].filter(([id]) => boxed.has(id)))));
	}, [boxedKey]);

	const setAudible = useCallback((gameId: string | null) => {
		audibleRef.current = gameId;
		if (tabId === null) return;
		for (const [frameId, frameGameId] of gameByFrameId.current) {
			const message: ExtensionMessage = { type: 'MULTIVIEW_MUTE', muted: frameGameId !== gameId };
			browser.tabs.sendMessage(tabId, message, { frameId }).catch(() => {});
		}
	}, [tabId]);

	return { readyIds, onAirIds, hrefs, setAudible };
};
