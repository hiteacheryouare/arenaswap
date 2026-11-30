import type { Game, LeagueId, Team, TeamMonoLogoMap, TeamMonoMarks } from '@arenaswap/core/types';
import { isFreshWithin, weekMs } from './cacheFreshness';

export const monoLogoCacheKey = 'arenaswap.teamMonoLogos';

export const monoLogoCacheTtlMs = weekMs;

// Raised whenever an entry gains a field, so a cache written before it is fetched again rather than
// read as a week of teams that have none.
export const monoLogoCacheVersion = 2;

export interface storedMonoLogos {
	version: number;
	fetchedAt: number;
	logos: TeamMonoLogoMap;
}

export const isMonoLogoCacheFresh = (stored: unknown, now: number): stored is storedMonoLogos => {
	if (typeof stored !== 'object' || stored === null) return false;
	const { version, fetchedAt, logos } = stored as Partial<storedMonoLogos>;
	if (version !== monoLogoCacheVersion) return false;
	if (typeof fetchedAt !== 'number' || !Number.isFinite(fetchedAt)) return false;
	if (typeof logos !== 'object' || logos === null) return false;
	return isFreshWithin(fetchedAt, monoLogoCacheTtlMs, now);
};

export const missingMonoLogoLeagues = (logos: TeamMonoLogoMap, leagueIds: LeagueId[]): LeagueId[] => (
	leagueIds.filter(leagueId => logos[leagueId] === undefined)
);

const paintTeam = (team: Team, marks: Record<string, TeamMonoMarks>): Team => {
	const onColorLogos = marks[team.id]?.onColor;
	return onColorLogos ? { ...team, onColorLogos } : team;
};

export const paintOnColorLogos = (games: Game[], logos: TeamMonoLogoMap): Game[] => games.map(game => {
	const marks = logos[game.league];
	if (!marks) return game;
	const awayTeam = paintTeam(game.awayTeam, marks);
	const homeTeam = paintTeam(game.homeTeam, marks);
	return awayTeam === game.awayTeam && homeTeam === game.homeTeam ? game : { ...game, awayTeam, homeTeam };
});
