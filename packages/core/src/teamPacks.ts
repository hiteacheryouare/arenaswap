import { isTeamListed, parseFavoriteTeamKey } from './leagues';
import teamMarketTable from './teamMarkets.json';
import type { TeamPack, TeamPackList, UserPreferences } from './types';

export interface TeamMarket {
	id: string;
	country: string;
	teams: string[];
}

export const teamMarkets: readonly TeamMarket[] = teamMarketTable;
export const teamMarketMap: ReadonlyMap<string, TeamMarket> = new Map(teamMarkets.map(market => [market.id, market]));
export const maxTeamPacksPerList = 5;

type TeamListPrefs = Pick<UserPreferences, 'favoriteTeamIds' | 'rivalTeamIds' | 'teamPacks'>;

const listField = (list: TeamPackList) => (list === 'favorite' ? 'favoriteTeamIds' : 'rivalTeamIds');
const otherList = (list: TeamPackList): TeamPackList => (list === 'favorite' ? 'rival' : 'favorite');
const leagueOfKey = (key: string) => key.slice(0, key.indexOf(':'));

export const sharedLeaguesOf = (market: TeamMarket): Set<string> => {
	const counts = new Map<string, number>();
	for (const key of market.teams) counts.set(leagueOfKey(key), (counts.get(leagueOfKey(key)) ?? 0) + 1);
	return new Set([...counts].filter(([, count]) => count > 1).map(([league]) => league));
};

const isListedKey = (keys: ReadonlySet<string>, key: string) => {
	const parsed = parseFavoriteTeamKey(key);
	return parsed ? isTeamListed(keys, parsed.leagueId, parsed.teamId) : keys.has(key);
};

const packAddedKeys = (packs: readonly TeamPack[]): Set<string> => {
	const added = new Set<string>();
	for (const pack of packs) for (const key of pack.offered) if (!pack.own.includes(key)) added.add(key);
	return added;
};

export const reconcileTeamPacks = <T extends TeamListPrefs>(prefs: T): T => {
	const lists = { favorite: [...prefs.favoriteTeamIds], rival: [...prefs.rivalTeamIds] };
	const packs = prefs.teamPacks.map(pack => ({ ...pack, offered: [...pack.offered], own: [...pack.own] }));

	for (const list of ['favorite', 'rival'] as const) {
		for (const pack of packs.filter(candidate => candidate.list === list)) {
			const market = teamMarketMap.get(pack.market);
			if (!market) continue;
			const sharedLeagues = sharedLeaguesOf(market);
			const addedByOthers = packAddedKeys(packs.filter(other => other.list === list && other !== pack));

			for (const key of market.teams) {
				if (pack.offered.includes(key)) continue;
				pack.offered.push(key);
				const onList = new Set(lists[list]);
				if (isListedKey(onList, key)) {
					if (!addedByOthers.has(key)) pack.own.push(key);
					continue;
				}
				if (isListedKey(new Set(lists[otherList(list)]), key)) continue;
				if (!sharedLeagues.has(leagueOfKey(key))) lists[list].push(key);
			}
		}
	}

	return { ...prefs, favoriteTeamIds: lists.favorite, rivalTeamIds: lists.rival, teamPacks: packs };
};

export const teamPackFor = (prefs: Pick<UserPreferences, 'teamPacks'>, market: string): TeamPack | undefined => (
	prefs.teamPacks.find(pack => pack.market === market)
);

export const withTeamPackUnfollowed = <T extends TeamListPrefs>(prefs: T, market: string): T => {
	const pack = teamPackFor(prefs, market);
	if (!pack) return prefs;

	const remaining = prefs.teamPacks.filter(other => other !== pack);
	const stillOffered = new Set(remaining.filter(other => other.list === pack.list).flatMap(other => other.offered));
	const leaving = new Set(pack.offered.filter(key => !pack.own.includes(key) && !stillOffered.has(key)));
	const field = listField(pack.list);

	return { ...prefs, [field]: prefs[field].filter(key => !leaving.has(key)), teamPacks: remaining };
};

export const withTeamPackFollowed = <T extends TeamListPrefs>(prefs: T, list: TeamPackList, market: string): T => {
	if (!teamMarketMap.has(market)) return prefs;
	const current = teamPackFor(prefs, market);
	if (current?.list === list) return prefs;

	const cleared = current ? withTeamPackUnfollowed(prefs, market) : prefs;
	if (cleared.teamPacks.filter(pack => pack.list === list).length >= maxTeamPacksPerList) return prefs;

	return reconcileTeamPacks({ ...cleared, teamPacks: [...cleared.teamPacks, { list, market, offered: [], own: [] }] });
};

const isStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string');

export const normalizeTeamPacks = (value: unknown): TeamPack[] => {
	if (!Array.isArray(value)) return [];
	const seen = new Set<string>();
	const perList = { favorite: 0, rival: 0 };
	const packs: TeamPack[] = [];

	for (const candidate of value as Partial<TeamPack>[]) {
		if (!candidate || typeof candidate !== 'object') continue;
		const { list, market, offered, own } = candidate;
		if ((list !== 'favorite' && list !== 'rival') || typeof market !== 'string' || !teamMarketMap.has(market)) continue;
		if (seen.has(market) || perList[list] >= maxTeamPacksPerList) continue;
		seen.add(market);
		perList[list] += 1;
		const offeredKeys = isStringArray(offered) ? [...new Set(offered)] : [];
		packs.push({ list, market, offered: offeredKeys, own: isStringArray(own) ? [...new Set(own)].filter(key => offeredKeys.includes(key)) : [] });
	}

	return packs;
};
