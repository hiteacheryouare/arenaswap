import type { EspnTeamEntry } from '@arenaswap/sideline';
import {
	automaticRivalries,
	canMeetInRivalry,
	createFavoriteTeamKey,
	customTeamKey,
	defaultSideIndex,
	europeanClubLeagues,
	favoriteRivalryKeys,
	isCollegeLeagueId,
	noRivalrySide,
	parseFavoriteTeamKey,
	rivalryTeamKey,
	starterRivalries,
	starterTeamKey,
} from '@arenaswap/core';
import type { LeagueId, StarterRivalry, StarterRivalryLeague, StoredRivalries } from '@arenaswap/core';
import { leagueOrder } from './leagueOrder';
import { customRivalryId, isRivalryOn } from './rivalryUpdates';
import { nameSearchText, foldForNameSearch } from './searchText';

export type rivalryGroup = StarterRivalryLeague | 'custom';
export type rivalryRealm = 'college' | 'club' | 'other';

export interface rivalryRow {
	id: string;
	group: rivalryGroup;
	realm: rivalryRealm;
	teams: readonly [EspnTeamEntry, EspnTeamEntry];
	sides: readonly [string, string];
	sideIndex?: 0 | 1;
	defaultSideIndex?: 0 | 1;
	name?: string;
	starter?: StarterRivalry;
	automatic?: true;
	isOn: boolean;
}

export interface rivalryTeamLists {
	favoriteTeamIds: Iterable<string>;
	rivalTeamIds: Iterable<string>;
}

export const teamShortName = (team: EspnTeamEntry): string => team.shortName ?? team.name;

const byLeagueOrder = (a: EspnTeamEntry, b: EspnTeamEntry) => (leagueOrder[a.leagueId] ?? 99) - (leagueOrder[b.leagueId] ?? 99);

export const rivalryTeamDirectory = (teams: readonly EspnTeamEntry[]): Map<string, EspnTeamEntry> => {
	const directory = new Map<string, EspnTeamEntry>();
	for (const team of teams.toSorted(byLeagueOrder)) {
		const key = rivalryTeamKey(team.leagueId, team.id);
		if (!directory.has(key)) directory.set(key, team);
	}
	return directory;
};

const realmOf = (leagueId: LeagueId): rivalryRealm => {
	if (europeanClubLeagues.includes(leagueId)) return 'club';
	return isCollegeLeagueId(leagueId) ? 'college' : 'other';
};

const sideIndices = (sides: readonly [string, string], side: string | undefined, fallback: 0 | 1 | undefined) => {
	const index = side === undefined ? fallback : sides.indexOf(side);
	return {
		...(index === 0 || index === 1 ? { sideIndex: index } : {}),
		...(fallback === undefined ? {} : { defaultSideIndex: fallback }),
	};
};

const starterRow = (starter: StarterRivalry, stored: StoredRivalries, directory: ReadonlyMap<string, EspnTeamEntry>, favoriteKeys: ReadonlySet<string>): rivalryRow | undefined => {
	const first = directory.get(starterTeamKey(starter, starter.teams[0]));
	const second = directory.get(starterTeamKey(starter, starter.teams[1]));
	if (!first || !second) return undefined;
	const fallback = defaultSideIndex([starterTeamKey(starter, starter.teams[0]), starterTeamKey(starter, starter.teams[1])], favoriteKeys);
	return {
		id: starter.id,
		group: starter.league,
		realm: starter.league === 'college' ? 'college' : realmOf(starter.league),
		teams: [first, second],
		sides: starter.teams,
		...sideIndices(starter.teams, stored.sides[starter.id], fallback),
		...(stored.names[starter.id] === undefined ? {} : { name: stored.names[starter.id] }),
		starter,
		isOn: isRivalryOn(stored, starter.id),
	};
};

const customTeam = (teamKey: string, byKey: ReadonlyMap<string, EspnTeamEntry>, directory: ReadonlyMap<string, EspnTeamEntry>): EspnTeamEntry | undefined => {
	const exact = byKey.get(teamKey);
	if (exact) return exact;
	const shared = customTeamKey(teamKey);
	const found = shared ? directory.get(shared) : undefined;
	if (found) return found;
	const parsed = parseFavoriteTeamKey(teamKey);
	return parsed ? { leagueId: parsed.leagueId, id: parsed.teamId, name: parsed.teamId, abbreviation: parsed.teamId.slice(0, 3).toUpperCase() } : undefined;
};

export const rivalryRowsFor = (
	stored: StoredRivalries,
	trackedTeams: readonly EspnTeamEntry[],
	allTeams: readonly EspnTeamEntry[],
	teamLists: rivalryTeamLists = { favoriteTeamIds: [], rivalTeamIds: [] },
): rivalryRow[] => {
	const trackedDirectory = rivalryTeamDirectory(trackedTeams);
	const allDirectory = rivalryTeamDirectory(allTeams);
	const byKey = new Map(allTeams.map(team => [createFavoriteTeamKey(team.leagueId, team.id), team]));
	const favoriteKeys = favoriteRivalryKeys(teamLists.favoriteTeamIds);
	const custom = stored.custom.flatMap((rivalry, index): rivalryRow[] => {
		const first = customTeam(rivalry.teams[0], byKey, allDirectory);
		const second = customTeam(rivalry.teams[1], byKey, allDirectory);
		if (!first || !second) return [];
		const fallback = defaultSideIndex([rivalryTeamKey(first.leagueId, first.id), rivalryTeamKey(second.leagueId, second.id)], favoriteKeys);
		return [{
			id: customRivalryId(index),
			group: 'custom',
			realm: realmOf(first.leagueId),
			teams: [first, second],
			sides: rivalry.teams,
			...sideIndices(rivalry.teams, rivalry.side, fallback),
			...(rivalry.name ? { name: rivalry.name } : {}),
			isOn: rivalry.off !== true,
		}];
	});
	const starters = starterRivalries.flatMap(starter => starterRow(starter, stored, trackedDirectory, favoriteKeys) ?? []);
	const trackedLeagues = new Set(trackedTeams.map(team => team.leagueId));
	const automatic = automaticRivalries(stored, teamLists).flatMap(({ id, favorite, rival }): rivalryRow[] => {
		const first = customTeam(favorite, byKey, allDirectory);
		const second = customTeam(rival, byKey, allDirectory);
		if (!first || !second || !trackedLeagues.has(first.leagueId)) return [];
		const realm = realmOf(first.leagueId);
		const name = stored.names[id];
		return [{
			id,
			group: realm === 'college' ? 'college' : first.leagueId,
			realm,
			teams: [first, second],
			sides: [favorite, rival],
			sideIndex: 0,
			...(name ? { name } : {}),
			automatic: true,
			isOn: isRivalryOn(stored, id),
		}];
	});
	return [...custom, ...starters, ...automatic];
};

export const groupOrder = (group: rivalryGroup): number => {
	if (group === 'custom') return -1;
	return leagueOrder[group === 'college' ? 'ncaaf' : group] ?? 99;
};

export const pinnedRivalryRows = (rows: readonly rivalryRow[], favoriteTeamIds: Iterable<string>): rivalryRow[] => {
	const favorites = favoriteRivalryKeys(favoriteTeamIds);
	return rows.filter(row => (
		row.group === 'custom'
		|| row.automatic === true
		|| row.sideIndex !== undefined
		|| (row.starter !== undefined && row.starter.teams.some(teamId => favorites.has(starterTeamKey(row.starter!, teamId))))
	));
};

export const matchesRivalryQuery = (row: rivalryRow, title: string, query: string): boolean => {
	const words = foldForNameSearch(query).split(/\s+/).filter(Boolean);
	if (words.length === 0) return true;
	const text = nameSearchText([title, ...row.teams.flatMap(team => [team.name, team.shortName ?? '', team.abbreviation])].join('\n'));
	return words.every(word => text.includes(word));
};

export const rivalryCandidates = (teams: readonly EspnTeamEntry[], first: EspnTeamEntry | undefined): EspnTeamEntry[] => {
	const seen = new Set(first ? [rivalryTeamKey(first.leagueId, first.id)] : []);
	return teams.toSorted(byLeagueOrder).filter(team => {
		if (first && !canMeetInRivalry(first.leagueId, team.leagueId)) return false;
		const key = rivalryTeamKey(team.leagueId, team.id);
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
};

export const storedSideFor = (row: Pick<rivalryRow, 'sides' | 'defaultSideIndex'>, picked: 0 | 1 | undefined): string | undefined => {
	if (picked === row.defaultSideIndex) return undefined;
	return picked === undefined ? noRivalrySide : row.sides[picked];
};

export const customRivalryTeamKeys = (stored: StoredRivalries): string[] => stored.custom.flatMap(rivalry => rivalry.teams);
