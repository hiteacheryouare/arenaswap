import { clamp } from './math';
import { oneScoreMargin, teamOf } from './boosts/shared';
import { sentenceLimit } from './narrate';
import { teamName } from './teams';
import type { ReasonFragment, RivalryMatchup, ScoredBoost, SignalInput } from './types';

type RivalryInput = Pick<SignalInput, 'game' | 'sport' | 'league' | 'margin'>;

const pastRegulation = ({ game, league }: RivalryInput): boolean => game.period !== undefined && game.period > league.regularPeriods;

export const rivalryBoostShare = (input: RivalryInput): number => {
	const full = oneScoreMargin(input.game, input.sport);
	const zero = input.sport.closenessMargins[2];
	if (pastRegulation(input) || input.margin <= full) return 1;
	if (zero <= full) return 0;
	return clamp((zero - input.margin) / (zero - full), 0, 1);
};

export const withFavoriteBoost = (favorite: number, rivalry: number): number => (
	favorite > 0 ? Math.max(favorite, rivalry) + Math.round(Math.min(favorite, rivalry) / 2) - favorite : rivalry
);

const rivalryDetails = (input: RivalryInput, rivalry: RivalryMatchup): ReasonFragment[] => [
	{ key: 'rivalry', params: { id: rivalry.id, ...(rivalry.name ? { name: rivalry.name } : {}) } },
	...(rivalry.side ? [{ key: 'rivalrySide', params: { side: rivalry.side, team: teamName(teamOf(input.game, rivalry.side)) } }] : []),
	input.margin <= oneScoreMargin(input.game, input.sport) ? { key: 'rivalryClose' } : { key: 'rivalryMargin', params: { margin: input.margin } },
];

export const rivalryScoredBoost = (input: RivalryInput, rivalry: RivalryMatchup, points: number): ScoredBoost => (
	{ id: 'rivalryBoost', points, details: rivalryDetails(input, rivalry) }
);

export const withRivalryReason = (reasons: readonly ReasonFragment[], rows: readonly ScoredBoost[]): ReasonFragment[] => {
	const row = rows.find(boost => boost.id === 'rivalryBoost' && boost.points > 0);
	const named = row?.details?.find(detail => detail.key === 'rivalry' && detail.params?.name !== undefined);
	return named && reasons.length > 0 && reasons.length < sentenceLimit ? [...reasons, named] : [...reasons];
};
