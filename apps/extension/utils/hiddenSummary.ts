import { createFavoriteTeamKey } from '@arenaswap/core/constants';
import { involvesHiddenTeam } from '@arenaswap/core';
import type { Game } from '@arenaswap/core/types';
import { emptyMatchup, emptyStandings, type Matchup, type StandingsGroup } from '@arenaswap/sideline';
import { emptyTeamRecords, type SeriesInfo, type TeamRecords } from '@arenaswap/ui/src/components/detailSummary';

interface revealingSummary {
	seriesInfo: SeriesInfo | null;
	records: TeamRecords;
	standings: StandingsGroup[];
	matchup: Matchup;
}

export const withoutHiddenResults = <T extends revealingSummary>(summary: T, game: Game, hiddenTeamKeys: ReadonlySet<string>): T => {
	if (hiddenTeamKeys.size === 0) return summary;
	const standingsReveal = summary.standings.some(group => group.rows.some(row => hiddenTeamKeys.has(createFavoriteTeamKey(game.league, row.teamId))));
	const shown = standingsReveal ? { ...summary, standings: emptyStandings } : summary;
	return involvesHiddenTeam(game, hiddenTeamKeys)
		? { ...shown, seriesInfo: null, records: emptyTeamRecords, matchup: emptyMatchup }
		: shown;
};
