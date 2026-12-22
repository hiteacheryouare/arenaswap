import { isPlainRecord } from '@arenaswap/core';
import { createFavoriteTeamKey, europeanClubLeagues, isLeagueId, isTeamListed, parseFavoriteTeamKey } from '@arenaswap/core/constants';
import type { Game, LeagueId, SportType, TabRegistration } from '@arenaswap/core/types';

export const watchedTeamGamesKey = 'watchedTeamGames';
export const passedTeamsKey = 'passedTeams';

const dayMs = 24 * 60 * 60 * 1000;
export const watchWindowMs = 60 * dayMs;
export const passHiddenMs = 90 * dayMs;
export const passQuietMs = 30 * dayMs;
export const gamesToSuggest = 3;
export const baseballGamesToSuggest = 5;

export interface teamWatch {
	team: string;
	gameId: string;
	sport: SportType;
	at: number;
}

export interface watchedTeamsSnapshot {
	watches: teamWatch[];
	passed: Record<string, number>;
}

interface suggestedTeamsParams extends watchedTeamsSnapshot {
	favoriteTeamIds: readonly string[];
	rivalTeamIds: readonly string[];
	enabledLeagues: readonly LeagueId[];
	now?: number;
}

const teamIdentity = (key: string): string => {
	const parsed = parseFavoriteTeamKey(key);
	if (!parsed) return key;
	return europeanClubLeagues.includes(parsed.leagueId) ? `club:${parsed.teamId}` : key;
};

const isTimestamp = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

const normalizeWatch = (value: unknown): teamWatch | null => {
	if (!isPlainRecord(value)) return null;
	const { team, gameId, sport, at } = value;
	if (typeof team !== 'string' || !parseFavoriteTeamKey(team)) return null;
	if (typeof gameId !== 'string' || !gameId || typeof sport !== 'string' || !isTimestamp(at)) return null;
	return { team, gameId, sport: sport as SportType, at };
};

export const normalizeWatches = (value: unknown): teamWatch[] => (
	Array.isArray(value) ? value.flatMap(item => normalizeWatch(item) ?? []) : []
);

export const normalizePassed = (value: unknown): Record<string, number> => (
	isPlainRecord(value)
		? Object.fromEntries(Object.entries(value).filter((entry): entry is [string, number] => isTimestamp(entry[1])))
		: {}
);

export const forProfile = (value: unknown, profileId: string): unknown => (
	isPlainRecord(value) ? value[profileId] : undefined
);

export const newlyAssignedGames = (
	previous: readonly TabRegistration[],
	next: readonly TabRegistration[],
	games: readonly Game[],
): Game[] => {
	const before = new Set(previous.map(entry => entry.gameId));
	const added = new Set(next.map(entry => entry.gameId).filter(gameId => !before.has(gameId)));
	return games.filter(game => added.has(game.id));
};

export const withGamesWatched = (watches: readonly teamWatch[], games: readonly Game[], now = Date.now()): teamWatch[] => {
	const kept = watches.filter(watch => now - watch.at < watchWindowMs);
	const seen = new Set(kept.map(watch => `${watch.team}|${watch.gameId}`));
	const added = games.flatMap(game => [game.awayTeam, game.homeTeam]
		.filter(team => isLeagueId(game.league) && team.id)
		.map(team => ({ team: createFavoriteTeamKey(game.league, team.id), gameId: game.id, sport: game.sportType, at: now }))
		.filter(watch => !seen.has(`${watch.team}|${watch.gameId}`)));
	return [...kept, ...added];
};

export const withTeamsPassed = (passed: Readonly<Record<string, number>>, teamKeys: readonly string[], now = Date.now()): Record<string, number> => ({
	...Object.fromEntries(Object.entries(passed).filter(([, at]) => now - at < passHiddenMs)),
	...Object.fromEntries(teamKeys.map(key => [teamIdentity(key), now])),
});

export const suggestedTeams = ({
	watches, passed, favoriteTeamIds, rivalTeamIds, enabledLeagues, now = Date.now(),
}: suggestedTeamsParams): string[] => {
	const tracked = new Set(enabledLeagues);
	const listed = new Set([...favoriteTeamIds, ...rivalTeamIds]);
	const activePasses = Object.values(passed).filter(at => now - at < passHiddenMs);
	const inQuiet = activePasses.some(at => now - at < passQuietMs);

	const byTeam = new Map<string, teamWatch[]>();
	for (const watch of watches) {
		if (now - watch.at >= watchWindowMs) continue;
		const identity = teamIdentity(watch.team);
		byTeam.set(identity, [...byTeam.get(identity) ?? [], watch]);
	}

	const ranked = [...byTeam].flatMap(([identity, teamWatches]) => {
		const passedAt = passed[identity];
		if (passedAt !== undefined && now - passedAt < passHiddenMs) return [];
		if (inQuiet) return [];

		const games = new Set(teamWatches.map(watch => watch.gameId)).size;
		const needed = teamWatches.some(watch => watch.sport === 'baseball') ? baseballGamesToSuggest : gamesToSuggest;
		if (games < needed) return [];

		const latest = teamWatches
			.filter(watch => tracked.has(parseFavoriteTeamKey(watch.team)!.leagueId))
			.toSorted((a, b) => b.at - a.at)[0];
		if (!latest) return [];
		const { leagueId, teamId } = parseFavoriteTeamKey(latest.team)!;
		if (isTeamListed(listed, leagueId, teamId)) return [];
		return [{ key: latest.team, games, lastAt: latest.at }];
	});

	return ranked.toSorted((a, b) => b.games - a.games || b.lastAt - a.lastAt).map(entry => entry.key);
};
