import type { SportType } from '@arenaswap/core/types';

const starterHeadingKeys = {
	baseball: 'detail.probablePitchers',
	softball: 'detail.probablePitchers',
	hockey: 'detail.probableGoalies',
	basketball: undefined,
	football: undefined,
	soccer: undefined,
} as const satisfies Record<SportType, string | undefined>;

export const starterHeadingKey = (sportType: SportType | undefined) => (
	sportType ? starterHeadingKeys[sportType] : undefined
);

// Quirk: The feed's category names collide across sports: `points` and `assists` mean one thing in
// basketball and another in hockey, and `goals` is shared by hockey and soccer.
const leaderLabelKeys = {
	baseball: {
		avg: 'detail.leaderAvg',
		homeruns: 'detail.leaderHomeRuns',
		rbis: 'detail.leaderRbis',
	},
	softball: {
		avg: 'detail.leaderAvg',
		homeruns: 'detail.leaderHomeRuns',
		rbis: 'detail.leaderRbis',
	},
	// Quirk: The NBA and the college leagues send season totals; the WNBA sends per-game averages
	// under their own names.
	basketball: {
		points: 'detail.leaderPoints',
		rebounds: 'detail.leaderRebounds',
		assists: 'detail.leaderAssists',
		pointspergame: 'detail.leaderPointsPerGame',
		reboundspergame: 'detail.leaderReboundsPerGame',
		assistspergame: 'detail.leaderAssistsPerGame',
	},
	hockey: {
		goals: 'detail.leaderGoals',
		assists: 'detail.leaderHockeyAssists',
		points: 'detail.leaderHockeyPoints',
	},
	football: {
		passing: 'detail.leaderPassing',
		rushing: 'detail.leaderRushing',
		receiving: 'detail.leaderReceiving',
	},
	soccer: {
		goals: 'detail.leaderGoals',
	},
} as const satisfies Record<SportType, Record<string, string>>;

type LeaderLabelKey = { [S in SportType]: typeof leaderLabelKeys[S][keyof typeof leaderLabelKeys[S]] }[SportType];

export const leaderLabelKey = (sportType: SportType | undefined, category: string): LeaderLabelKey | undefined => {
	const forSport: Partial<Record<string, LeaderLabelKey>> = sportType ? leaderLabelKeys[sportType] : {};
	return forSport[category];
};

// Quirk: The feed's shortName is already initialled — "D. Peterson", "P. Crow-Armstrong".
export { playerInitials } from '@arenaswap/ui/src/components/playerInitials';
