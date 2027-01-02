import { logWarn, missedStart, momentOf } from '@arenaswap/core';
import { estimatedWrapMs } from '@arenaswap/core/constants';
import type { TapeFrame } from '@arenaswap/core';
import type { DvrMoment, DvrStage, Game } from '@arenaswap/core/types';
import { rebuildableLeagues } from '@arenaswap/sideline';
import type { videoAnchor } from './dvrVideo';

export const dvrKey = 'arenaswap.dvr';
export const dvrRetentionMs = 14 * 24 * 60 * 60 * 1000;

const watchedRetentionMs = 24 * 60 * 60 * 1000;
const lostAfterMs = 60 * 60 * 1000;

export interface dvrPlace {
	tapeAt: number;
	realAt: number;
	paused: boolean;
	held?: boolean;
	following?: boolean;
	boxed?: boolean;
	video?: videoAnchor;
}

interface dvrEntry {
	game: Game;
	startedAt: number;
	watchedAt?: number;
	recordedFrom?: DvrMoment;
	place?: dvrPlace;
}

interface dvrDeps {
	save: (entries: Record<string, dvrEntry>) => Promise<unknown>;
	addFrame: (gameId: string, frame: TapeFrame) => Promise<void>;
	deleteTape: (gameId: string) => Promise<void>;
}

export const isDemoGame = (game: Game): boolean => game.id.startsWith('mock-');

const needsRecorder = (game: Game): boolean => isDemoGame(game) || !rebuildableLeagues.has(game.league);

const recordingStart = (game: Game): Pick<dvrEntry, 'recordedFrom'> => (
	game.status === 'in' && needsRecorder(game) ? { recordedFrom: momentOf(game) } : {}
);

const isCalledOff = (game: Game): boolean => game.disruption === 'postponed' || game.disruption === 'canceled';

export const canPlayDvr = (game: Game): boolean => (
	game.status === 'post' && !game.disruption && (game.dvr === 'saved' || !needsRecorder(game))
);

const isPlace = (place: Partial<dvrPlace> | undefined): place is dvrPlace => (
	typeof place?.tapeAt === 'number' && typeof place.realAt === 'number' && typeof place.paused === 'boolean'
);

const readEntry = ({ game, startedAt, watchedAt, recordedFrom, place }: Partial<dvrEntry>, id: string): dvrEntry | null => {
	if (game?.id !== id || !game.homeTeam || !game.awayTeam || typeof startedAt !== 'number') return null;
	return {
		game,
		startedAt,
		...(typeof watchedAt === 'number' ? { watchedAt } : {}),
		...(typeof recordedFrom?.period === 'number' ? { recordedFrom } : {}),
		...(isPlace(place) ? { place } : {}),
	};
};

const readEntries = (stored: unknown): Map<string, dvrEntry> => {
	if (typeof stored !== 'object' || stored === null) return new Map();
	return new Map(Object.entries(stored as Record<string, Partial<dvrEntry> | null>).flatMap(([id, candidate]) => {
		const entry = candidate && readEntry(candidate, id);
		return entry ? [[id, entry] as const] : [];
	}));
};

const withoutVideoAddress = (entry: dvrEntry): dvrEntry => (
	entry.place?.video ? { ...entry, place: { ...entry.place, video: { ...entry.place.video, src: '' } } } : entry
);

export const createDvr = ({ save, addFrame, deleteTape }: dvrDeps) => {
	let entries = new Map<string, dvrEntry>();
	const lastRecorded = new Map<string, string>();

	const persist = () => save(Object.fromEntries([...entries].map(([gameId, entry]) => [gameId, withoutVideoAddress(entry)])));

	const forgetTape = (gameId: string) => {
		lastRecorded.delete(gameId);
		void deleteTape(gameId).catch(err => logWarn(`Failed to delete the DVR recording of ${gameId}.`, err));
	};

	const drop = (gameId: string) => {
		entries.delete(gameId);
		forgetTape(gameId);
	};

	const isOn = (gameId: string): boolean => {
		const entry = entries.get(gameId);
		return entry !== undefined && entry.watchedAt === undefined;
	};

	const recordFrame = async (game: Game, now: number) => {
		if (game.status === 'pre' || !needsRecorder(game)) return;
		const serialized = JSON.stringify(game);
		if (lastRecorded.get(game.id) === serialized) return;
		lastRecorded.set(game.id, serialized);
		await addFrame(game.id, { at: now, game }).catch(err => logWarn(`Failed to record ${game.id} for DVR.`, err));
	};

	const expiresAt = ({ game, startedAt, watchedAt }: dvrEntry, now: number): number => (
		watchedAt === undefined ? Math.max(startedAt, estimatedWrapMs(game, now)) + dvrRetentionMs : watchedAt + watchedRetentionMs
	);

	return {
		restore: (stored: unknown) => { entries = readEntries(stored); },
		isOn,
		label: (game: Game): Game => {
			const entry = entries.get(game.id);
			if (!entry) return game;
			const { watchedAt, recordedFrom } = entry;
			const dvrFrom = recordedFrom && missedStart(game, recordedFrom) ? { dvrFrom: recordedFrom } : {};
			const stage: DvrStage = watchedAt === undefined ? 'saved' : 'watched';
			return { ...game, dvr: stage, ...dvrFrom };
		},
		placeOf: (gameId: string): dvrPlace | undefined => entries.get(gameId)?.place,
		place: async (gameId: string, place: dvrPlace | undefined) => {
			const entry = entries.get(gameId);
			if (!entry) return;
			if (place) entry.place = place;
			else delete entry.place;
			await persist();
		},
		playing: (demo: boolean): { game: Game; place: dvrPlace }[] => [...entries.values()].flatMap(({ game, place }) => (
			place && isDemoGame(game) === demo ? [{ game, place }] : []
		)),
		start: async (game: Game, now: number) => {
			if (isOn(game.id)) return;
			entries.set(game.id, { game, startedAt: now, ...recordingStart(game) });
			await persist();
			await recordFrame(game, now);
		},
		stop: async (gameId: string) => {
			if (!entries.has(gameId)) return;
			drop(gameId);
			await persist();
		},
		markWatched: async (gameId: string, now: number) => {
			const entry = entries.get(gameId);
			if (!entry || entry.watchedAt !== undefined) return;
			forgetTape(gameId);
			delete entry.place;
			if (entry.game.status === 'post') entry.watchedAt = now;
			else entries.delete(gameId);
			await persist();
		},
		note: async (games: readonly Game[], now: number) => {
			let changed = false;
			for (const game of games) {
				const entry = entries.get(game.id);
				if (!entry || (entry.game.status === 'post' && (game.status === 'post' || isDemoGame(game)))) continue;
				if (isCalledOff(game)) {
					drop(game.id);
					changed = true;
					continue;
				}
				if (entry.game.status !== game.status) changed = true;
				if (!entry.recordedFrom && game.status === 'in' && needsRecorder(game)) {
					Object.assign(entry, recordingStart(game));
					changed = true;
				}
				entry.game = game;
				await recordFrame(game, now);
			}
			for (const [gameId, entry] of entries) {
				if (now <= expiresAt(entry, now)) continue;
				drop(gameId);
				changed = true;
			}
			if (changed) await persist();
		},
		finishedGames: (demo: boolean): Game[] => [...entries.values()].map(entry => entry.game).filter(game => game.status === 'post' && isDemoGame(game) === demo),
		lostGames: (listed: readonly Game[], now: number): Game[] => {
			const listedIds = new Set(listed.map(game => game.id));
			return [...entries.values()].map(entry => entry.game).filter(game => (
				game.status !== 'post' && !isDemoGame(game) && !listedIds.has(game.id) && now - new Date(game.startTime ?? now).getTime() > lostAfterMs
			));
		},
	};
};
