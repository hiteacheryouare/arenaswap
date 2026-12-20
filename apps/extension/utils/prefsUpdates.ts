import { createFavoriteTeamKey, isTeamListed, withoutTeamKeys } from '@arenaswap/core/constants';
import type { LeagueId, SportType, UserPreferences } from '@arenaswap/core/types';
import { insertLeagueAtDefaultPosition, leagueOrder, leaguesBySportType, moveLeague } from './leagueOrder';

export const withLeagueToggled = (prefs: UserPreferences, leagueId: LeagueId): UserPreferences => {
	const enabledLeagues = prefs.enabledLeagues.includes(leagueId)
		? prefs.enabledLeagues.filter(id => id !== leagueId)
		: insertLeagueAtDefaultPosition(prefs.enabledLeagues, leagueId);
	return { ...prefs, enabledLeagues };
};

export const withSportToggled = (prefs: UserPreferences, sport: SportType, selectAll: boolean): UserPreferences => {
	const sportLeagueIds = leaguesBySportType[sport].map(l => l.id);
	const enabledLeagues = selectAll
		? sportLeagueIds.reduce(insertLeagueAtDefaultPosition, prefs.enabledLeagues)
		: prefs.enabledLeagues.filter(id => !sportLeagueIds.includes(id));
	return { ...prefs, enabledLeagues };
};

export const withLeagueMoved = (prefs: UserPreferences, fromIndex: number, toIndex: number): UserPreferences => ({
	...prefs,
	enabledLeagues: moveLeague(prefs.enabledLeagues, fromIndex, toIndex),
});

export const withLeagueOrderReset = (prefs: UserPreferences): UserPreferences => ({
	...prefs,
	enabledLeagues: prefs.enabledLeagues.toSorted((a, b) => leagueOrder[a] - leagueOrder[b]),
});

export const withFavoriteTeamToggled = (prefs: UserPreferences, leagueId: LeagueId, teamId: string): UserPreferences => {
	const favoriteTeamIds = isTeamListed(new Set(prefs.favoriteTeamIds), leagueId, teamId)
		? withoutTeamKeys(prefs.favoriteTeamIds, leagueId, teamId)
		: [...prefs.favoriteTeamIds, createFavoriteTeamKey(leagueId, teamId)];
	return { ...prefs, favoriteTeamIds, rivalTeamIds: withoutTeamKeys(prefs.rivalTeamIds, leagueId, teamId) };
};

export const withRivalTeamToggled = (prefs: UserPreferences, leagueId: LeagueId, teamId: string): UserPreferences => {
	const rivalTeamIds = isTeamListed(new Set(prefs.rivalTeamIds), leagueId, teamId)
		? withoutTeamKeys(prefs.rivalTeamIds, leagueId, teamId)
		: [...prefs.rivalTeamIds, createFavoriteTeamKey(leagueId, teamId)];
	return { ...prefs, rivalTeamIds, favoriteTeamIds: withoutTeamKeys(prefs.favoriteTeamIds, leagueId, teamId) };
};
