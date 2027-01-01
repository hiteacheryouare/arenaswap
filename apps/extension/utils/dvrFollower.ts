import type { VideoTarget } from '@arenaswap/core/types';
import type { createDvr, dvrPlace } from './dvr';
import { followVideo, pickVideo, readFrameVideo, seekFrameVideo, stopFollowing, videoTargetOf } from './dvrVideo';
import type { videoReading } from './dvrVideo';

const readTimeoutMs = 3_000;
const pausedWatchMs = 2 * 60 * 60 * 1000;

interface dvrFollowerDeps {
	dvr: Pick<ReturnType<typeof createDvr>, 'placeOf' | 'place'>;
	isAllowed: () => Promise<boolean>;
	tabOf: (gameId: string) => number | undefined;
	isBoxed: (gameId: string) => boolean;
	relaysBoxes: boolean;
}

const inTime = <T>(work: Promise<T>): Promise<T | undefined> => {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const late = new Promise<undefined>(resolve => { timer = setTimeout(() => resolve(undefined), readTimeoutMs); });
	return Promise.race([work, late]).finally(() => clearTimeout(timer));
};

const readVideo = (tabId: number): Promise<videoReading | null | undefined> => inTime(
	browser.scripting.executeScript({ target: { tabId, allFrames: true }, injectImmediately: true, func: readFrameVideo }).then(pickVideo, () => null)
);

const seekTab = (tabId: number, { time, duration, paused }: VideoTarget) => inTime(
	browser.scripting.executeScript({ target: { tabId, allFrames: true }, injectImmediately: true, func: seekFrameVideo, args: [time, duration, paused] }).catch(() => {})
);

export const createDvrFollower = ({ dvr, isAllowed, tabOf, isBoxed, relaysBoxes }: dvrFollowerDeps) => {
	const stuck = new Set<string>();
	let allowed = false;

	const move = async (gameId: string, next: (place: dvrPlace) => dvrPlace): Promise<boolean> => {
		const place = dvr.placeOf(gameId);
		if (!place) return false;
		const moved = next(place);
		if (moved === place) return false;
		await dvr.place(gameId, moved);
		return true;
	};

	const giveBack = async (gameId: string) => {
		const place = dvr.placeOf(gameId);
		if (!place?.boxed) return;
		const target = videoTargetOf(place, Date.now());
		const tabId = tabOf(gameId);
		if (target && tabId !== undefined) await seekTab(tabId, target);
		await move(gameId, current => ({ ...current, boxed: undefined }));
	};

	const follow = async (gameId: string) => {
		if (dvr.placeOf(gameId)?.boxed) {
			if (isBoxed(gameId)) return;
			await giveBack(gameId);
		}
		const tabId = tabOf(gameId);
		const video = tabId === undefined ? null : await readVideo(tabId);
		if (video !== undefined) await move(gameId, place => followVideo(place, video, Date.now()));
	};

	return {
		giveBack,
		followAll: async (gameIds: readonly string[]) => {
			allowed = gameIds.length > 0 && await isAllowed();
			for (const gameId of gameIds) {
				if (allowed) await follow(gameId);
				else await move(gameId, place => stopFollowing(place, Date.now()));
			}
		},
		noteBoxVideo: async (gameId: string, video: videoReading): Promise<boolean> => allowed && move(gameId, place => {
			const next = followVideo(place, video, Date.now());
			return next.boxed ? next : { ...next, boxed: true };
		}),
		noteStuck: (gameId: string) => { stuck.add(gameId); },
		forget: (gameId: string) => { stuck.delete(gameId); },
		canBox: (gameId: string): boolean => {
			const place = dvr.placeOf(gameId);
			if (!place || relaysBoxes) return place !== undefined;
			return !stuck.has(gameId) && place.following === true && (place.boxed === true || (place.video?.duration ?? null) !== null);
		},
		targetOf: (gameId: string): VideoTarget | undefined => {
			const place = dvr.placeOf(gameId);
			return place && videoTargetOf(place, Date.now());
		},
		mayResume: (gameId: string, now: number): boolean => {
			const place = dvr.placeOf(gameId);
			return allowed && place !== undefined && tabOf(gameId) !== undefined && now - place.realAt < pausedWatchMs;
		},
	};
};
