import { isHomeFirst } from '@arenaswap/core/constants';
import type { CatchUp, CatchUpPlay, Game, Scoreline, Team } from '@arenaswap/core/types';
import { formatPeriod } from '@arenaswap/ui/src/components/gameFormat';
import { formatMatchMinute } from '@arenaswap/ui/src/components/gameSituation';
import type { Translator } from '@arenaswap/ui/src/components/defaultStrings';

type CatchUpGame = Pick<Game, 'league' | 'sportType' | 'homeTeam' | 'awayTeam' | 'isPostseason' | 'postseasonLabel'>;

const teamOf = (game: CatchUpGame, teamId: string): Team => (teamId === game.homeTeam.id ? game.homeTeam : game.awayTeam);

const whatScored = (play: CatchUpPlay, team: string, t: Translator): string => {
	if (play.kind === 'runs') return t('catchUp.runs', play.points, { team });
	if (play.kind === 'homeRun') return t('catchUp.homeRun', play.points, { team });
	if (play.kind !== 'goal') return t(`catchUp.${play.kind}`, { team });
	if (!play.scorer) return t('catchUp.goal', { team });
	if (play.ownGoal) return t('catchUp.ownGoalBy', { team, scorer: play.scorer });
	return play.penalty ? t('catchUp.penaltyBy', { team, scorer: play.scorer }) : t('catchUp.goalBy', { team, scorer: play.scorer });
};

const whenScored = (play: CatchUpPlay, game: CatchUpGame, t: Translator): string | undefined => {
	if (play.minute !== undefined) return formatMatchMinute({ minute: play.minute, addedMinutes: play.addedMinutes }, t);
	if (play.period === undefined) return undefined;
	if (play.topOfInning !== undefined) return t(play.topOfInning ? 'catchUp.inningTop' : 'catchUp.inningBottom', { inning: play.period });
	const period = formatPeriod({ ...game, period: play.period }, t);
	return play.clock ? t('catchUp.periodClock', { period, clock: play.clock }) : period;
};

export const catchUpPlayLine = (play: CatchUpPlay, game: CatchUpGame, t: Translator): string => {
	const what = whatScored(play, teamOf(game, play.teamId).abbreviation, t);
	const when = whenScored(play, game, t);
	return when ? t('catchUp.playAt', { play: what, when }) : what;
};

export const catchUpScore = (play: Pick<CatchUpPlay, 'homeScore' | 'awayScore'>, game: CatchUpGame): string => (
	isHomeFirst(game) ? `${play.homeScore}–${play.awayScore}` : `${play.awayScore}–${play.homeScore}`
);

const gained = (catchUp: Pick<CatchUp, 'from' | 'to'>): Scoreline => ({
	home: catchUp.to.home - catchUp.from.home,
	away: catchUp.to.away - catchUp.from.away,
});

export const catchUpLeaderId = (catchUp: Pick<CatchUp, 'from' | 'to'>, game: CatchUpGame): string | undefined => {
	const { home, away } = gained(catchUp);
	if (home === away) return undefined;
	return home > away ? game.homeTeam.id : game.awayTeam.id;
};

export const catchUpTallyLine = (catchUp: CatchUp, game: CatchUpGame, t: Translator): string => {
	const { home, away } = gained(catchUp);
	const [first, firstPoints, second, secondPoints] = isHomeFirst(game)
		? [game.homeTeam, home, game.awayTeam, away] as const
		: [game.awayTeam, away, game.homeTeam, home] as const;
	const tally = home === away
		? t('catchUp.tallyEven', { first: first.abbreviation, second: second.abbreviation, points: home })
		: t('catchUp.tally', {
			team: (home > away ? game.homeTeam : game.awayTeam).abbreviation,
			high: Math.max(firstPoints, secondPoints),
			low: Math.min(firstPoints, secondPoints),
		});
	if (catchUp.leadChanges) return t('catchUp.withDetail', { tally, detail: t('catchUp.leadChanges', catchUp.leadChanges) });
	if (catchUp.run && home > 0 && away > 0) return t('catchUp.withDetail', { tally, detail: t('catchUp.run', { team: teamOf(game, catchUp.run.teamId).abbreviation, points: catchUp.run.points }) });
	return tally;
};

export const catchUpMoreLine = (more: number, t: Translator): string => t('catchUp.more', more);

export const describeCatchUp = (catchUp: CatchUp, game: CatchUpGame, t: Translator): string => {
	if (catchUp.plays.length === 0) return t('notification.sinceYouLeft', { plays: catchUpTallyLine(catchUp, game, t) });
	const lines = catchUp.plays.map(play => catchUpPlayLine(play, game, t));
	const plays = catchUp.more > 0 ? [...lines, catchUpMoreLine(catchUp.more, t)] : lines;
	return t('notification.sinceYouLeft', { plays: plays.join(' · ') });
};
