import { frameAt, getHistoryWindowMsForGame, retainSnapshots, tapeTimeAt, toScoreSnapshot } from '@arenaswap/core';
import type { StreamFrame, TapeFrame } from '@arenaswap/core';
import type { DvrMoment, Game, LiveScore, PowerScoreSnapshot, ScoreSnapshot } from '@arenaswap/core/types';
import type { dvrPlace } from './dvr';
import { toPowerScoreSnapshot } from './powerScoreSnapshot';

export interface playingGame {
	game: Game;
	score: LiveScore | undefined;
	scoreHistory: ScoreSnapshot[];
	powerScoreHistory: PowerScoreSnapshot[];
}

interface scoredTape {
	frames: StreamFrame[];
	shown?: { frame: StreamFrame; histories: Pick<playingGame, 'scoreHistory' | 'powerScoreHistory'> };
}

interface dvrPlayerDeps {
	readTape: (gameId: string) => Promise<TapeFrame[]>;
	saveTape: (gameId: string, tape: readonly TapeFrame[]) => Promise<unknown>;
	scoreTape: (tape: readonly TapeFrame[]) => StreamFrame[];
}

export const positionOf = ({ tapeAt, realAt, paused, held }: dvrPlace, now: number): number => (
	paused || held ? tapeAt : tapeAt + Math.max(0, now - realAt)
);

const historiesAt = (frames: readonly StreamFrame[], { at, game }: StreamFrame): Pick<playingGame, 'scoreHistory' | 'powerScoreHistory'> => {
	const soFar = frames.filter(frame => frame.at <= at);
	const recentFrom = at - getHistoryWindowMsForGame(game);
	return {
		scoreHistory: retainSnapshots(soFar.map(frame => toScoreSnapshot(frame.game, frame.at)), recentFrom, true),
		powerScoreHistory: retainSnapshots(soFar.flatMap(frame => (frame.score ? [toPowerScoreSnapshot(frame.score, frame.at)] : [])), recentFrom, true),
	};
};

export const createDvrPlayer = ({ readTape, saveTape, scoreTape }: dvrPlayerDeps) => {
	const tapes = new Map<string, TapeFrame[]>();
	const playable = new Set<string>();
	const scored = new Map<string, scoredTape>();

	const scoredTapeOf = (gameId: string): scoredTape | undefined => {
		const tape = tapes.get(gameId);
		if (!tape) return undefined;
		const ready = scored.get(gameId) ?? { frames: scoreTape(tape) };
		scored.set(gameId, ready);
		return ready;
	};

	const findTape = async (gameId: string, rebuild: () => Promise<TapeFrame[] | null>): Promise<{ tape: TapeFrame[]; isRecorded: boolean } | null> => {
		const recorded = await readTape(gameId);
		const isRecorded = recorded.some(frame => frame.game.status === 'in');
		const tape = isRecorded ? recorded : await rebuild();
		return tape && tape.length > 0 ? { tape, isRecorded } : null;
	};

	const clampTo = (gameId: string, at: number): number => {
		const tape = tapes.get(gameId);
		return tape ? Math.min(Math.max(at, tape[0]!.at), tape.at(-1)!.at) : at;
	};

	return {
		canPlay: async (gameId: string, rebuild: () => Promise<TapeFrame[] | null>): Promise<boolean> => {
			if (tapes.has(gameId) || playable.has(gameId)) return true;
			const isPlayable = await findTape(gameId, rebuild) !== null;
			if (isPlayable) playable.add(gameId);
			return isPlayable;
		},
		load: async (gameId: string, rebuild: () => Promise<TapeFrame[] | null>): Promise<boolean> => {
			if (tapes.has(gameId)) return true;
			const found = await findTape(gameId, rebuild);
			if (!found) return false;
			if (!found.isRecorded) await saveTape(gameId, found.tape);
			tapes.set(gameId, found.tape);
			return true;
		},
		forget: (gameId: string) => {
			tapes.delete(gameId);
			playable.delete(gameId);
			scored.delete(gameId);
		},
		rescore: () => scored.clear(),
		timeAt: (gameId: string, moment: DvrMoment): number | null => tapeTimeAt(tapes.get(gameId) ?? [], moment),
		clampTo,
		isOver: (gameId: string, place: dvrPlace, now: number): boolean => {
			const last = tapes.get(gameId)?.at(-1);
			return last !== undefined && positionOf(place, now) >= last.at;
		},
		shownAt: (gameId: string, place: dvrPlace, now: number): playingGame | undefined => {
			const tape = scoredTapeOf(gameId);
			const frame = tape && frameAt(tape.frames, positionOf(place, now));
			if (!tape || !frame) return undefined;
			if (tape.shown?.frame !== frame) tape.shown = { frame, histories: historiesAt(tape.frames, frame) };
			return {
				game: { ...frame.game, dvr: 'playing', ...(place.paused ? { dvrPaused: true } : {}), ...(place.following ? { dvrFollowing: true } : {}) },
				score: frame.score,
				...tape.shown.histories,
			};
		},
	};
};
