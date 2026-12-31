import type { EspnTeamEntry } from '@arenaswap/sideline';
import { createFavoriteTeamKey, isTeamListed, parseFavoriteTeamKey, teamMarkets } from '@arenaswap/core/constants';
import type { TeamMarket } from '@arenaswap/core/constants';
import type { LeagueId, TeamPack, TeamPackList } from '@arenaswap/core/types';
import { leagueOrder } from './leagueOrder';
import { foldForNameSearch } from './searchText';

export const packListFor = (list: 'favorites' | 'rivals'): TeamPackList => (list === 'favorites' ? 'favorite' : 'rival');

const byLeagueOrder = (a: LeagueId, b: LeagueId) => (leagueOrder[a] ?? 99) - (leagueOrder[b] ?? 99);

export const leaguesOfMarkets = (markets: readonly TeamMarket[]): LeagueId[] => {
	const leagues = new Set<LeagueId>();
	for (const market of markets) for (const key of market.teams) {
		const parsed = parseFavoriteTeamKey(key);
		if (parsed) leagues.add(parsed.leagueId);
	}
	return [...leagues].toSorted(byLeagueOrder);
};

export const marketLeagues = leaguesOfMarkets(teamMarkets);

export const isOnList = (keys: ReadonlySet<string>, key: string): boolean => {
	const parsed = parseFavoriteTeamKey(key);
	return parsed !== null && isTeamListed(keys, parsed.leagueId, parsed.teamId);
};

export const teamsByKey = (teams: readonly EspnTeamEntry[]): Map<string, EspnTeamEntry> => (
	new Map(teams.map(team => [createFavoriteTeamKey(team.leagueId, team.id), team]))
);

export const crestOrder = (market: TeamMarket, listed: ReadonlySet<string>): string[] => {
	const kept = market.teams.filter(key => isOnList(listed, key));
	return [...kept, ...market.teams.filter(key => !kept.includes(key))];
};

export const marketTeamGroups = (market: TeamMarket, teams: ReadonlyMap<string, EspnTeamEntry>): { leagueId: LeagueId; teams: EspnTeamEntry[] }[] => {
	const groups = new Map<LeagueId, EspnTeamEntry[]>();
	for (const key of market.teams) {
		const team = teams.get(key);
		if (team) groups.set(team.leagueId, [...(groups.get(team.leagueId) ?? []), team]);
	}
	return [...groups.keys()].toSorted(byLeagueOrder).map(leagueId => ({ leagueId, teams: groups.get(leagueId)! }));
};

export const cityAddedKeys = (packs: readonly TeamPack[], list: TeamPackList): Set<string> => {
	const added = new Set<string>();
	for (const pack of packs) {
		if (pack.list !== list) continue;
		for (const key of pack.offered) if (!pack.own.includes(key)) added.add(key);
	}
	return added;
};

export const followedOn = (packs: readonly TeamPack[], list: TeamPackList): TeamPack[] => packs.filter(pack => pack.list === list);

export const matchesCityQuery = (cityName: string, query: string): boolean => {
	const words = foldForNameSearch(query).split(/\s+/).filter(Boolean);
	if (words.length === 0) return false;
	const text = foldForNameSearch(cityName);
	return words.every(word => text.includes(word));
};
