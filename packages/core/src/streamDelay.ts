import { streamDelaySliderSteps } from './preferences';
import type { Game, LiveScore } from './types';

export interface StreamFrame {
	at: number;
	game: Game;
	score?: LiveScore;
}

export interface DelayedSlate {
	games: Game[];
	scores: LiveScore[];
}

export const streamDelayHorizonMs = Math.max(...streamDelaySliderSteps) * 1000;

export const frameAt = (frames: readonly StreamFrame[], cutoff: number): StreamFrame | undefined => {
	for (let index = frames.length - 1; index >= 0; index--) {
		if (frames[index]!.at <= cutoff) return frames[index];
	}
	return frames[0];
};

export const snapshotsUpTo = <T extends { timestamp: number }>(snapshots: readonly T[], cutoff: number): T[] => {
	const shown = snapshots.filter(snapshot => snapshot.timestamp <= cutoff);
	return shown.length > 0 ? shown : snapshots.slice(0, 1);
};

export const historyUpTo = <T extends { timestamp: number }>(history: ReadonlyMap<string, readonly T[]>, cutoff: number): Record<string, T[]> => (
	Object.fromEntries([...history].map(([gameId, snapshots]) => [gameId, snapshotsUpTo(snapshots, cutoff)]))
);

const trimToHorizon = (frames: StreamFrame[], horizon: number): StreamFrame[] => {
	const firstInside = frames.findIndex(frame => frame.at > horizon);
	if (firstInside === -1) return frames.slice(-1);
	return frames.slice(Math.max(0, firstInside - 1));
};

export const createStreamDelay = () => {
	const framesByGame = new Map<string, StreamFrame[]>();

	const record = (games: readonly Game[], scores: readonly LiveScore[], now: number) => {
		const scoreById = new Map(scores.map(score => [score.gameId, score]));
		const present = new Set<string>();
		for (const game of games) {
			present.add(game.id);
			const score = game.status === 'in' ? scoreById.get(game.id) : undefined;
			const frames = framesByGame.get(game.id) ?? [];
			const last = frames[frames.length - 1];
			if (last && last.game === game && last.score === score) continue;
			frames.push({ at: now, game, score });
			framesByGame.set(game.id, trimToHorizon(frames, now - streamDelayHorizonMs));
		}
		for (const gameId of framesByGame.keys()) if (!present.has(gameId)) framesByGame.delete(gameId);
	};

	const frameFor = (gameId: string, cutoff: number): StreamFrame | undefined => (
		frameAt(framesByGame.get(gameId) ?? [], cutoff)
	);

	const slateAt = (games: readonly Game[], cutoff: number): DelayedSlate => {
		const shownGames: Game[] = [];
		const shownScores: LiveScore[] = [];
		for (const game of games) {
			const frame = frameFor(game.id, cutoff);
			const shown = frame?.game ?? game;
			shownGames.push(shown);
			if (shown.status === 'in' && frame?.score) shownScores.push(frame.score);
		}
		return { games: shownGames, scores: shownScores };
	};

	return { record, frameFor, slateAt };
};

export type StreamDelay = ReturnType<typeof createStreamDelay>;
