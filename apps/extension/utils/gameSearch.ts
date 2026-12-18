import { isCollegeLeagueId, leagueLabels, leagueShortLabels } from '@arenaswap/core/constants';
import type { Game, Team } from '@arenaswap/core/types';
import { foldForNameSearch, nameSearchText } from './searchText';

const teamTerms = (team: Team) => [team.name, team.shortName, team.nickname, team.abbreviation];

export interface GameSearchLabels {
	seasonLabel: (game: Game) => string | undefined;
	postseasonTerms: string;
}

const searchableText = (game: Game, labels?: GameSearchLabels): string => nameSearchText([
	...teamTerms(game.awayTeam),
	...teamTerms(game.homeTeam),
	leagueLabels[game.league],
	leagueShortLabels[game.league],
	isCollegeLeagueId(game.league) ? 'college' : undefined,
	...(game.broadcasts ?? []),
	game.venueName,
	game.venueLocation,
	labels?.seasonLabel(game),
	game.isPostseason ? labels?.postseasonTerms : undefined,
].filter(Boolean).join('\n'));

export const matchesGameQuery = (game: Game, query: string, labels?: GameSearchLabels): boolean => {
	const words = foldForNameSearch(query).split(/\s+/).filter(Boolean);
	if (words.length === 0) return true;
	const text = searchableText(game, labels);
	return words.every(word => text.includes(word));
};
