import { nextCommercialBreak } from './commercialBreaks';
import type { CommercialBreakEntry } from './commercialBreaks';
import type { LiveScoringInput } from './scoring';
import { toScoreSnapshot } from './snapshotHistory';
import type { StreamFrame } from './streamDelay';
import type { Game, LiveScore, ScoreSnapshot } from './types';
import { createWinProbabilityTracker } from './scoreboardWinProbability';

export interface TapeFrame {
	at: number;
	game: Game;
}

const pollEveryMs = 20_000;
const longestGapMs = 3 * 60 * 60 * 1000;

const pollTimes = (from: number, to: number): number[] => {
	const count = Math.max(1, Math.ceil(Math.min(to - from, longestGapMs) / pollEveryMs));
	return Array.from({ length: count }, (_, index) => from + index * pollEveryMs);
};

export const scoreTape = (tape: readonly TapeFrame[], scoreAt: (input: LiveScoringInput) => LiveScore): StreamFrame[] => {
	const history: ScoreSnapshot[] = [];
	const winProbability = createWinProbabilityTracker();
	let commercialBreak: CommercialBreakEntry | undefined;

	return tape.flatMap(({ at, game }, index) => {
		if (game.status !== 'in') return [{ at, game }];
		winProbability.record([game]);
		return pollTimes(at, tape[index + 1]?.at ?? at).map(now => {
			commercialBreak = nextCommercialBreak(game, commercialBreak, { now });
			const score = scoreAt({
				game,
				history,
				onBreak: commercialBreak.kind !== undefined,
				winProbability: winProbability.historyOf(game.id) ?? [],
				now,
			});
			history.push(toScoreSnapshot(game, now));
			return { at: now, game, score };
		});
	});
};
