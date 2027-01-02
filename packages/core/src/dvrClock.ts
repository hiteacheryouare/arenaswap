import { leagueConfigMap } from 'powerscore';
import type { TapeFrame } from './tape';
import type { DvrMoment, Game } from './types';

const lateStartSeconds = 120;

const playsInnings = (game: Pick<Game, 'league'>): boolean => leagueConfigMap[game.league]?.periodFormat === 'innings';

const clockCountsUp = (game: Pick<Game, 'sportType'>): boolean => game.sportType === 'soccer';

const secondsInto = (game: Pick<Game, 'sportType'>, clockSeconds: number): number => (clockCountsUp(game) ? clockSeconds : -clockSeconds);

export const startOfPeriod = (game: Pick<Game, 'league' | 'sportType'>, period: number): DvrMoment => {
	if (playsInnings(game)) return { period, topOfInning: true };
	const { periodDurationSecs } = leagueConfigMap[game.league];
	return { period, clockSeconds: clockCountsUp(game) ? (period - 1) * periodDurationSecs : periodDurationSecs };
};

export const momentOf = (game: Game): DvrMoment => (
	playsInnings(game)
		? { period: game.period, topOfInning: game.topOfInning !== false }
		: { period: game.period, clockSeconds: game.clockSeconds }
);

const secondsPast = (game: Pick<Game, 'sportType'>, reached: DvrMoment, moment: DvrMoment): number => (
	secondsInto(game, reached.clockSeconds ?? 0) - secondsInto(game, moment.clockSeconds ?? 0)
);

const hasReached = (game: Game, moment: DvrMoment): boolean => {
	if (game.period !== moment.period) return game.period > moment.period;
	if (playsInnings(game)) return moment.topOfInning !== false || game.topOfInning === false;
	return secondsPast(game, game, moment) >= 0;
};

export const missedStart = (game: Pick<Game, 'league' | 'sportType'>, from: DvrMoment): boolean => {
	if (from.period !== 1) return from.period > 1;
	return playsInnings(game) ? from.topOfInning === false : secondsPast(game, from, startOfPeriod(game, 1)) > lateStartSeconds;
};

export const tapeTimeAt = (tape: readonly TapeFrame[], moment: DvrMoment): number | null => {
	const live = tape.filter(frame => frame.game.status === 'in');
	const index = live.findIndex(frame => hasReached(frame.game, moment));
	if (index === -1) return live.at(-1)?.at ?? null;
	const next = live[index]!;
	const previous = live[index - 1];
	if (!previous || playsInnings(next.game)) return next.at;
	if (next.game.period === moment.period) return Math.max(previous.at, next.at - secondsPast(next.game, next.game, moment) * 1000);
	return previous.game.period === moment.period ? Math.min(next.at, previous.at - secondsPast(previous.game, previous.game, moment) * 1000) : next.at;
};
