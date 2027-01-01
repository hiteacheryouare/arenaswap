import { startOfPeriod } from '@arenaswap/core';
import { leagueConfigMap } from '@arenaswap/core/constants';
import type { DvrMoment, Game } from '@arenaswap/core/types';
import { formatClock, formatPeriod } from '@arenaswap/ui/src/components/gameFormat';
import type { Translator } from '@arenaswap/ui/src/components/defaultStrings';

type momentGame = Pick<Game, 'league' | 'sportType' | 'isPostseason' | 'postseasonLabel'>;

export const playsInnings = (game: momentGame): boolean => leagueConfigMap[game.league].periodFormat === 'innings';

export const describePeriod = (game: momentGame, { period, topOfInning }: DvrMoment, t: Translator): string => (
	playsInnings(game)
		? t(topOfInning === false ? 'catchUp.inningBottom' : 'catchUp.inningTop', { inning: period })
		: formatPeriod({ league: game.league, sportType: game.sportType, isPostseason: game.isPostseason, postseasonLabel: game.postseasonLabel, period }, t)
);

export const describeMoment = (game: momentGame, moment: DvrMoment, t: Translator): string => {
	const period = describePeriod(game, moment, t);
	return moment.clockSeconds === undefined ? period : t('catchUp.periodClock', { period, clock: formatClock(moment.clockSeconds) });
};

// Quirk: Only overtime the viewer has already reached is offered, because listing it any sooner gives away that
// the game was tied.
export const periodChoices = (game: momentGame, reached: number): DvrMoment[] => {
	const count = Math.max(leagueConfigMap[game.league].regularPeriods, reached);
	return Array.from({ length: count }, (_, index) => index + 1).flatMap(period => (
		playsInnings(game) ? [{ period, topOfInning: true }, { period, topOfInning: false }] : [startOfPeriod(game, period)]
	));
};

export const readClock = (typed: string, game: momentGame): number | null => {
	const clock = typed.trim();
	const [, minutes, seconds] = /^(\d{1,3}):([0-5]\d)$/.exec(clock) ?? [];
	if (minutes && seconds) return Number(minutes) * 60 + Number(seconds);
	if (game.sportType === 'soccer') return /^\d{1,3}$/.test(clock) ? Number(clock) * 60 : null;
	return /^[0-5]?\d?\.\d$/.test(clock) ? Math.ceil(Number(clock)) : null;
};
