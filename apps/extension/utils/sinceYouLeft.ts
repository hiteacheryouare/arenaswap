import { buildCatchUp, leaveGame, normalizeCatchUp, normalizeLeftGames, playsReach, scorelineOfGame } from '@arenaswap/core';
import type { CatchUp, Game, LeftGame, ScoringPlay } from '@arenaswap/core';
import { goalEventPlays, readScoringPlays } from '@arenaswap/sideline';

export const sinceYouLeftKey = 'sinceYouLeft';

export const summaryWaitMs = 2500;

interface StoredSinceYouLeft {
	left: Record<string, LeftGame>;
	catchUp: CatchUp | null;
}

interface SinceYouLeftDeps {
	fetchSummary: (game: Game) => Promise<unknown>;
	save: (stored: StoredSinceYouLeft) => Promise<void>;
	now?: () => number;
	waitMs?: number;
}

const withinWait = <T>(work: Promise<T>, ms: number): Promise<T | undefined> => {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const late = new Promise<undefined>(resolve => { timer = setTimeout(() => resolve(undefined), ms); });
	return Promise.race([work.catch(() => undefined), late]).finally(() => clearTimeout(timer));
};

export const createSinceYouLeft = ({ fetchSummary, save, now = Date.now, waitMs = summaryWaitMs }: SinceYouLeftDeps) => {
	const left = new Map<string, LeftGame>();
	const plays = new Map<string, ScoringPlay[]>();
	let catchUp: CatchUp | null = null;

	const persist = () => save({ left: Object.fromEntries(left), catchUp });

	const restore = (stored: unknown) => {
		const record = stored as Partial<StoredSinceYouLeft> | null | undefined;
		left.clear();
		for (const [gameId, entry] of Object.entries(normalizeLeftGames(record?.left))) left.set(gameId, entry);
		catchUp = normalizeCatchUp(record?.catchUp);
	};

	const leave = async (games: readonly Game[]) => {
		const live = games.filter(game => game.status === 'in');
		if (live.length === 0) return;
		for (const game of live) left.set(game.id, leaveGame(game, now()));
		await persist();
	};

	const ingestSummary = (game: Game, summary: unknown) => {
		const read = readScoringPlays(summary, game);
		if (read) plays.set(game.id, read);
	};

	const playsFor = async (game: Game): Promise<ScoringPlay[] | undefined> => {
		if (game.sportType === 'soccer') return goalEventPlays(game);
		const known = plays.get(game.id);
		if (known && playsReach(known, scorelineOfGame(game))) return known;
		const summary = await withinWait(fetchSummary(game), waitMs);
		if (summary !== undefined) ingestSummary(game, summary);
		return plays.get(game.id);
	};

	const arrive = async (game: Game | undefined): Promise<CatchUp | null> => {
		const from = game ? left.get(game.id) : undefined;
		if (game) left.delete(game.id);
		catchUp = game && from ? buildCatchUp(game, from, await playsFor(game)) ?? null : null;
		await persist();
		return catchUp;
	};

	const watch = async (gameIds: readonly string[]) => {
		for (const gameId of gameIds) left.delete(gameId);
		catchUp = null;
		await persist();
	};

	const seen = async (gameId: string) => {
		if (catchUp?.gameId !== gameId) return;
		catchUp = null;
		await persist();
	};

	const retainOnly = (liveIds: ReadonlySet<string>) => {
		for (const gameId of plays.keys()) if (!liveIds.has(gameId)) plays.delete(gameId);
		let dropped = false;
		for (const gameId of left.keys()) {
			if (liveIds.has(gameId)) continue;
			left.delete(gameId);
			dropped = true;
		}
		if (catchUp && !liveIds.has(catchUp.gameId)) {
			catchUp = null;
			dropped = true;
		}
		if (dropped) void persist();
	};

	const forgetAll = async () => {
		left.clear();
		plays.clear();
		catchUp = null;
		await persist();
	};

	return { restore, leave, watch, ingestSummary, arrive, seen, retainOnly, forgetAll, current: () => catchUp };
};

export type SinceYouLeft = ReturnType<typeof createSinceYouLeft>;
