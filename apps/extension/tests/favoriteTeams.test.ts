import type { EspnTeamEntry } from '@arenaswap/sideline';
import type { LeagueId } from '@arenaswap/core/types';
import { favoriteTeamRows, leaguesForFavoritePicker, matchesTeamQuery } from '../utils/favoriteTeams';

const team = (leagueId: LeagueId, id: string, name: string, abbreviation = name.slice(0, 3).toUpperCase()): EspnTeamEntry => (
	{ leagueId, id, name, abbreviation }
);

describe('leaguesForFavoritePicker', () => {
	test('orders enabled leagues as the popup does, adds favorite leagues once and ignores junk keys', () => {
		expect(leaguesForFavoritePicker(['nfl', 'nba', 'nhl'], [])).toEqual(['nba', 'nhl', 'nfl']);
		expect(leaguesForFavoritePicker(['nba'], ['nhl:6'])).toEqual(['nba', 'nhl']);
		expect(leaguesForFavoritePicker(['nba'], ['nba:2', 'nba:17'])).toEqual(['nba']);
		expect(leaguesForFavoritePicker(['nba'], ['quidditch:9', 'not-a-key', ''])).toEqual(['nba']);
		expect(leaguesForFavoritePicker([], [])).toEqual([]);
	});
});

describe('matchesTeamQuery', () => {
	const celtics = team('nba', '2', 'Boston Celtics', 'BOS');

	test('matches name, abbreviation and case, matches everything when blank, and reports a miss', () => {
		expect(matchesTeamQuery(celtics, '')).toBe(true);
		expect(matchesTeamQuery(celtics, '   ')).toBe(true);
		expect(matchesTeamQuery(celtics, 'CELT')).toBe(true);
		expect(matchesTeamQuery(celtics, 'boston')).toBe(true);
		expect(matchesTeamQuery(celtics, 'bos')).toBe(true);
		expect(matchesTeamQuery(celtics, 'lakers')).toBe(false);
	});

	test('needs every word but not in the order they were typed', () => {
		const flyers = team('nhl', '4', 'Philadelphia Flyers', 'PHI');
		expect(matchesTeamQuery(flyers, 'phi flyers')).toBe(true);
		expect(matchesTeamQuery(flyers, 'flyers philadelphia')).toBe(true);
		expect(matchesTeamQuery(flyers, 'flyers bruins')).toBe(false);
	});

	test.each([
		['st johns', "St. John's Red Storm"],
		['saint marys', "Saint Mary's Gaels"],
		['st marys', "Saint Mary's Gaels"],
		['hawaii', "Hawai'i Rainbow Warriors"],
		['hawaii', 'Hawai\u02BBi Rainbow Warriors'],
	])('finds "%s" in %s without the apostrophes and periods', (query, name) => {
		expect(matchesTeamQuery(team('ncaab', '1', name), query)).toBe(true);
	});

	test('ignores accents on either side, as the settings search does', () => {
		expect(matchesTeamQuery(team('laliga', '1068', 'Atlético Madrid', 'ATM'), 'atletico')).toBe(true);
		expect(matchesTeamQuery(team('mls', '9720', 'CF Montreal', 'MTL'), 'montréal')).toBe(true);
	});
});

describe('favoriteTeamRows', () => {
	const teams = [
		team('nba', '2', 'Boston Celtics'),
		team('nba', '17', 'Milwaukee Bucks'),
		team('nba', '1', 'Atlanta Hawks'),
		team('nhl', '6', 'Boston Bruins'),
	];

	test('keeps only the teams that are actually starred and leaves out a favorite with no team behind it', () => {
		const rows = favoriteTeamRows(teams, new Set(['nba:2']), ['nba', 'nhl']);

		expect(rows.map(row => row.team.name)).toEqual(['Boston Celtics']);

		const withMissing = favoriteTeamRows(teams, new Set(['nba:2', 'nba:999']), ['nba']);

		expect(withMissing).toHaveLength(1);
		expect(withMissing[0]!.key).toBe('nba:2');
	});

	test('marks a favorite whose league is switched off as untracked and sorts it last, whatever the league order', () => {
		const rows = favoriteTeamRows(teams, new Set(['nba:2', 'nhl:6']), ['nba']);

		expect(rows.find(row => row.team.name === 'Boston Celtics')!.isTracked).toBe(true);
		expect(rows.find(row => row.team.name === 'Boston Bruins')!.isTracked).toBe(false);

		const nhlTracked = favoriteTeamRows(teams, new Set(['nba:2', 'nhl:6']), ['nhl']);

		expect(nhlTracked.map(row => row.team.name)).toEqual(['Boston Bruins', 'Boston Celtics']);
	});

	test('sorts alphabetically within a league', () => {
		const rows = favoriteTeamRows(teams, new Set(['nba:2', 'nba:17', 'nba:1']), ['nba']);

		expect(rows.map(row => row.team.name)).toEqual(['Atlanta Hawks', 'Boston Celtics', 'Milwaukee Bucks']);
	});
});
