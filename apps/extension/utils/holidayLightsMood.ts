import { leagueConfigMap } from '@arenaswap/core/constants';
import type { Game } from '@arenaswap/core/types';
import type { gameScoreline } from './favoriteScoreFlash';

export type lightsMood = 'resting' | 'crunch' | 'tied' | 'overtime' | 'break' | 'final' | 'delayed';

export type teamSide = 'away' | 'home';

export interface lightsScore {
	scorer: teamSide;
	leadChange: boolean;
}

// Quirk: PowerScore's late-game signal tops out at 22 for a fringe margin, so anything above it is
// a close game well into its final period (or overtime).
const closeAndLateFloor = 23;

const leaderOf = ({ away, home }: gameScoreline): teamSide | null => (
	away === home ? null : away > home ? 'away' : 'home'
);

export const winnerOf = (game: Game): teamSide | null => (
	leaderOf({ away: game.awayTeam.score, home: game.homeTeam.score })
);

export const resolveLightsMood = (game: Game, lateGamePoints: number, breakPenalty: number): lightsMood => {
	if (game.disruption) return 'resting';
	if (game.delayed === true) return 'delayed';
	if (game.status === 'post') return 'final';
	if (game.status !== 'in') return 'resting';

	const league = leagueConfigMap[game.league];
	const isInningSport = league?.periodFormat === 'innings';
	if ((!isInningSport && game.intermission === true) || breakPenalty > 0) return 'break';
	if (league && game.period > league.regularPeriods) return 'overtime';
	const { away, home } = { away: game.awayTeam.score, home: game.homeTeam.score };
	if (away === home && away > 0) return 'tied';
	if (lateGamePoints >= closeAndLateFloor) return 'crunch';
	return 'resting';
};

export const lightsScoreEvent = (previous: gameScoreline | null, game: Game): lightsScore | null => {
	if (!previous) return null;
	const next = { away: game.awayTeam.score, home: game.homeTeam.score };
	const awayGained = next.away - previous.away;
	const homeGained = next.home - previous.home;
	if (awayGained <= 0 && homeGained <= 0) return null;

	const before = leaderOf(previous);
	const after = leaderOf(next);
	const scorer: teamSide = awayGained > 0 && homeGained > 0
		? after ?? (awayGained >= homeGained ? 'away' : 'home')
		: awayGained > 0 ? 'away' : 'home';
	return { scorer, leadChange: after !== null && after !== before };
};
