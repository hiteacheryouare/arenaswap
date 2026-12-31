import type { Side } from 'powerscore';
import collegeSchoolTable from './collegeSchools.json';
import { isCollegeLeagueId } from './college';
import { createFavoriteTeamKey, europeanClubLeagues, isTeamListed, parseFavoriteTeamKey } from './leagues';
import rivalryTable from './rivalries.json';
import { isPlainRecord } from './typeGuards';
import type { Game, LeagueId, UserPreferences } from './types';

export type StarterRivalryLeague = LeagueId | 'college';

export interface StarterRivalry {
	id: string;
	league: StarterRivalryLeague;
	teams: readonly [string, string];
	name?: string;
}

export interface CustomRivalry {
	teams: [string, string];
	name?: string;
	side?: string;
	off?: true;
}

export interface StoredRivalries {
	off: string[];
	names: Record<string, string>;
	sides: Record<string, string>;
	custom: CustomRivalry[];
}

export interface GameRivalry {
	id: string;
	name?: string;
	side?: Side;
}

export const rivalriesStorageKey = 'rivalries';
export const customRivalryLimit = 10;
export const rivalryNameLimit = 32;
export const syncItemByteLimit = 8192;
export const favoriteVsRivalId = 'favoriteVsRival';
export const customRivalryIdPrefix = 'custom:';
export const automaticRivalryIdPrefix = 'auto:';
export const noRivalrySide = 'none';

const storedIdLimit = 64;

export const starterRivalries: readonly StarterRivalry[] = rivalryTable.starters as unknown as StarterRivalry[];
export const retiredRivalryIds: ReadonlySet<string> = new Set<string>(rivalryTable.retired);
export const starterRivalryMap: ReadonlyMap<string, StarterRivalry> = new Map(starterRivalries.map(starter => [starter.id, starter]));

const collegeSchools: Partial<Record<LeagueId, Record<string, string>>> = collegeSchoolTable;
const sharedIdCollegeLeagues: readonly LeagueId[] = ['ncaaf', 'ncaab', 'ncaaw', 'ncaamh'];

export const createEmptyRivalries = (): StoredRivalries => ({ off: [], names: {}, sides: {}, custom: [] });

export const rivalryTeamKey = (leagueId: LeagueId, teamId: string): string => {
	if (europeanClubLeagues.includes(leagueId)) return `club:${teamId}`;
	if (sharedIdCollegeLeagues.includes(leagueId)) return `college:${teamId}`;
	const school = collegeSchools[leagueId]?.[teamId];
	return school ? `college:${school}` : createFavoriteTeamKey(leagueId, teamId);
};

export const starterTeamKey = (starter: Pick<StarterRivalry, 'league'>, teamId: string): string => (
	starter.league === 'college' ? `college:${teamId}` : rivalryTeamKey(starter.league, teamId)
);

export const starterRivalryPairKey = (starter: StarterRivalry): string => (
	rivalryPairKey(starterTeamKey(starter, starter.teams[0]), starterTeamKey(starter, starter.teams[1]))
);

export const automaticRivalryId = (pair: string): string => `${automaticRivalryIdPrefix}${pair}`;

export const customTeamKey = (teamKey: string): string | undefined => {
	const parsed = parseFavoriteTeamKey(teamKey);
	return parsed ? rivalryTeamKey(parsed.leagueId, parsed.teamId) : undefined;
};

export const rivalryPairKey = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`);

const rivalryRealm = (leagueId: LeagueId): string => {
	if (europeanClubLeagues.includes(leagueId)) return 'club';
	return isCollegeLeagueId(leagueId) ? 'college' : leagueId;
};

export const canMeetInRivalry = (a: LeagueId, b: LeagueId): boolean => rivalryRealm(a) === rivalryRealm(b);

export const normalizeRivalryName = (value: unknown): string | undefined => {
	if (typeof value !== 'string') return undefined;
	const clean = value.replace(/\p{Cc}/gu, ' ').replace(/\s+/g, ' ').trim();
	const cut = clean.slice(0, rivalryNameLimit);
	return (/[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut).trimEnd();
};

const isStoredId = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= storedIdLimit;
const isKeptStarterId = (id: unknown): id is string => isStoredId(id) && !retiredRivalryIds.has(id);

const isStarterSide = (id: string, team: unknown): team is string => {
	if (team === noRivalrySide) return true;
	const starter = starterRivalryMap.get(id);
	return starter ? starter.teams.includes(team as string) : isStoredId(team);
};

const normalizeCustomRivalry = (value: unknown): CustomRivalry | undefined => {
	if (!isPlainRecord(value) || !Array.isArray(value.teams) || value.teams.length !== 2) return undefined;
	const parsed = value.teams.map(team => (typeof team === 'string' ? parseFavoriteTeamKey(team) : null));
	const [first, second] = parsed;
	if (!first || !second || !canMeetInRivalry(first.leagueId, second.leagueId)) return undefined;
	const teams: [string, string] = [createFavoriteTeamKey(first.leagueId, first.teamId), createFavoriteTeamKey(second.leagueId, second.teamId)];
	if (customTeamKey(teams[0]) === customTeamKey(teams[1])) return undefined;
	const name = normalizeRivalryName(value.name);
	const side = value.side === noRivalrySide ? noRivalrySide : teams.find(team => team === value.side);
	return { teams, ...(name ? { name } : {}), ...(side ? { side } : {}), ...(value.off === true ? { off: true as const } : {}) };
};

export const customRivalryPairKey = (rivalry: Pick<CustomRivalry, 'teams'>): string => (
	rivalryPairKey(customTeamKey(rivalry.teams[0]) ?? rivalry.teams[0], customTeamKey(rivalry.teams[1]) ?? rivalry.teams[1])
);

const normalizeCustomRivalries = (value: unknown): CustomRivalry[] => {
	const seen = new Set<string>();
	const custom: CustomRivalry[] = [];
	for (const candidate of Array.isArray(value) ? value : []) {
		const rivalry = normalizeCustomRivalry(candidate);
		if (!rivalry) continue;
		const pair = customRivalryPairKey(rivalry);
		if (seen.has(pair)) continue;
		seen.add(pair);
		custom.push(rivalry);
		if (custom.length >= customRivalryLimit) break;
	}
	return custom;
};

export const normalizeRivalries = (value: unknown): StoredRivalries => {
	const stored = isPlainRecord(value) ? value : {};
	const names = isPlainRecord(stored.names) ? stored.names : {};
	const sides = isPlainRecord(stored.sides) ? stored.sides : {};
	return {
		off: [...new Set(Array.isArray(stored.off) ? stored.off.filter(isKeptStarterId) : [])],
		names: Object.fromEntries(Object.entries(names).flatMap(([id, name]) => {
			const clean = normalizeRivalryName(name);
			return isKeptStarterId(id) && clean !== undefined ? [[id, clean]] : [];
		})),
		sides: Object.fromEntries(Object.entries(sides).flatMap(([id, team]) => (isKeptStarterId(id) && isStarterSide(id, team) ? [[id, team]] : []))),
		custom: normalizeCustomRivalries(stored.custom),
	};
};

export const syncItemBytes = (key: string, value: unknown): number => (
	new TextEncoder().encode(JSON.stringify(value)).length + key.length
);

export const rivalriesFitSync = (rivalries: StoredRivalries): boolean => (
	syncItemBytes(rivalriesStorageKey, rivalries) <= syncItemByteLimit
);

export const starterRivalryName = (starter: StarterRivalry, stored: Pick<StoredRivalries, 'names'>): string | undefined => (
	(stored.names[starter.id] ?? starter.name) || undefined
);

export const favoriteRivalryKeys = (favoriteTeamIds: Iterable<string>): Set<string> => (
	new Set([...favoriteTeamIds].flatMap(key => customTeamKey(key) ?? []))
);

export const defaultSideIndex = (teamKeys: readonly [string, string], favoriteKeys: ReadonlySet<string>): 0 | 1 | undefined => {
	const first = favoriteKeys.has(teamKeys[0]);
	if (first === favoriteKeys.has(teamKeys[1])) return undefined;
	return first ? 0 : 1;
};

const rootedKey = (teamKeys: readonly [string, string], stored: string | undefined, favoriteKeys: ReadonlySet<string>): string | undefined => {
	if (stored === noRivalrySide) return undefined;
	if (stored !== undefined) return teamKeys.find(key => key === stored);
	const index = defaultSideIndex(teamKeys, favoriteKeys);
	return index === undefined ? undefined : teamKeys[index];
};

interface IndexedRivalry {
	id: string;
	name?: string;
	sideKey?: string;
}

export interface RivalryIndex {
	pairs: ReadonlyMap<string, IndexedRivalry>;
	switchedOff: ReadonlySet<string>;
	automaticNames: ReadonlyMap<string, string>;
	favorites: ReadonlySet<string>;
	hated: ReadonlySet<string>;
	ranksSlate?: boolean;
}

const indexed = (id: string, name: string | undefined, sideKey: string | undefined): IndexedRivalry => ({
	id,
	...(name ? { name } : {}),
	...(sideKey ? { sideKey } : {}),
});

export const compileRivalryIndex = (stored: StoredRivalries, prefs: Pick<UserPreferences, 'favoriteTeamIds' | 'rivalTeamIds'>): RivalryIndex => {
	const pairs = new Map<string, IndexedRivalry>();
	const switchedOff = new Set<string>();
	const off = new Set(stored.off);
	const favoriteKeys = favoriteRivalryKeys(prefs.favoriteTeamIds);
	for (const starter of starterRivalries) {
		if (off.has(starter.id)) {
			switchedOff.add(starterRivalryPairKey(starter));
			continue;
		}
		const teamKeys = [starterTeamKey(starter, starter.teams[0]), starterTeamKey(starter, starter.teams[1])] as const;
		const side = stored.sides[starter.id];
		const sideKey = rootedKey(teamKeys, side === undefined || side === noRivalrySide ? side : starterTeamKey(starter, side), favoriteKeys);
		pairs.set(starterRivalryPairKey(starter), indexed(starter.id, starterRivalryName(starter, stored), sideKey));
	}
	stored.custom.forEach((custom, index) => {
		if (custom.off) {
			switchedOff.add(customRivalryPairKey(custom));
			return;
		}
		const teamKeys = [customTeamKey(custom.teams[0]) ?? custom.teams[0], customTeamKey(custom.teams[1]) ?? custom.teams[1]] as const;
		const side = custom.side === undefined || custom.side === noRivalrySide ? custom.side : customTeamKey(custom.side);
		pairs.set(customRivalryPairKey(custom), indexed(`${customRivalryIdPrefix}${index}`, custom.name, rootedKey(teamKeys, side, favoriteKeys)));
	});
	const automaticNames = new Map<string, string>();
	for (const id of stored.off) if (id.startsWith(automaticRivalryIdPrefix)) switchedOff.add(id.slice(automaticRivalryIdPrefix.length));
	for (const [id, name] of Object.entries(stored.names)) {
		if (id.startsWith(automaticRivalryIdPrefix) && name) automaticNames.set(id.slice(automaticRivalryIdPrefix.length), name);
	}
	for (const pair of pairs.keys()) switchedOff.delete(pair);
	return { pairs, switchedOff, automaticNames, favorites: new Set(prefs.favoriteTeamIds), hated: new Set(prefs.rivalTeamIds) };
};

export const rivalryFor = (game: Pick<Game, 'league' | 'homeTeam' | 'awayTeam'>, index: RivalryIndex): GameRivalry | undefined => {
	const home = rivalryTeamKey(game.league, game.homeTeam.id);
	const away = rivalryTeamKey(game.league, game.awayTeam.id);
	const pair = rivalryPairKey(home, away);
	const listed = index.pairs.get(pair);
	if (listed) {
		const side = listed.sideKey === home ? 'home' : listed.sideKey === away ? 'away' : undefined;
		return { id: listed.id, ...(listed.name ? { name: listed.name } : {}), ...(side ? { side } : {}) };
	}
	if (index.switchedOff.has(pair)) return undefined;
	const favorite = (teamId: string) => isTeamListed(index.favorites, game.league, teamId);
	const hated = (teamId: string) => isTeamListed(index.hated, game.league, teamId);
	const homeId = game.homeTeam.id;
	const awayId = game.awayTeam.id;
	if (!(favorite(homeId) && hated(awayId)) && !(favorite(awayId) && hated(homeId))) return undefined;
	const name = index.automaticNames.get(pair);
	return { id: favoriteVsRivalId, ...(name ? { name } : {}) };
};

export interface AutomaticRivalry {
	id: string;
	favorite: string;
	rival: string;
}

const listedPairs = (stored: StoredRivalries): Set<string> => new Set([
	...starterRivalries.map(starterRivalryPairKey),
	...stored.custom.map(customRivalryPairKey),
]);

const meetInSameLeague = (a: LeagueId, b: LeagueId): boolean => (
	a === b || (europeanClubLeagues.includes(a) && europeanClubLeagues.includes(b))
);

export const automaticRivalries = (
	stored: StoredRivalries,
	lists: { favoriteTeamIds: Iterable<string>; rivalTeamIds: Iterable<string> },
): AutomaticRivalry[] => {
	const seen = listedPairs(stored);
	const rivals = [...lists.rivalTeamIds].flatMap(key => {
		const parsed = parseFavoriteTeamKey(key);
		return parsed ? [{ key, ...parsed }] : [];
	});
	const found: AutomaticRivalry[] = [];
	for (const favorite of lists.favoriteTeamIds) {
		const parsed = parseFavoriteTeamKey(favorite);
		if (!parsed) continue;
		const favoriteKey = rivalryTeamKey(parsed.leagueId, parsed.teamId);
		for (const rival of rivals) {
			if (!meetInSameLeague(parsed.leagueId, rival.leagueId)) continue;
			const rivalKey = rivalryTeamKey(rival.leagueId, rival.teamId);
			const pair = rivalryPairKey(favoriteKey, rivalKey);
			if (favoriteKey === rivalKey || seen.has(pair)) continue;
			seen.add(pair);
			found.push({ id: automaticRivalryId(pair), favorite, rival: rival.key });
		}
	}
	return found;
};
