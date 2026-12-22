import { isFavoriteTeamGame, isTeamListed, teamKeysFor, withoutTeamKeys } from '../src/leagues';
import { getFavoriteTeamCount, rivalSidesOf } from '../src/scoring';
import type { Game, LeagueId, Team } from '../src/types';

const team = (id: string, abbreviation: string): Team => ({ id, name: abbreviation, abbreviation, score: 0 });

const match = (league: LeagueId, homeId: string, awayId: string): Game => ({
	id: `${league}-${homeId}-${awayId}`,
	league,
	sportType: 'soccer',
	homeTeam: team(homeId, 'HOM'),
	awayTeam: team(awayId, 'AWY'),
	period: 1,
	clockSeconds: 0,
	status: 'in',
});

const arsenal = '359';
const bayern = '132';

describe('a club followed in its domestic league', () => {
	test('counts as a favorite in the Champions League and the Europa League', () => {
		const favorites = new Set(['epl:359']);
		expect(getFavoriteTeamCount(match('ucl', bayern, arsenal), favorites)).toBe(1);
		expect(getFavoriteTeamCount(match('uel', arsenal, bayern), favorites)).toBe(1);
		expect(isFavoriteTeamGame(match('ucl', bayern, arsenal), favorites)).toBe(true);
	});

	test('counts as a rival in the Champions League and the Europa League', () => {
		expect(rivalSidesOf(match('ucl', bayern, arsenal), ['epl:359'])).toEqual(['away']);
		expect(rivalSidesOf(match('uel', arsenal, bayern), ['epl:359'])).toEqual(['home']);
	});

	test('counts both clubs when both are followed from different leagues', () => {
		expect(getFavoriteTeamCount(match('ucl', bayern, arsenal), new Set(['epl:359', 'bundesliga:132']))).toBe(2);
	});

	test('still counts in its own league', () => {
		expect(getFavoriteTeamCount(match('epl', arsenal, '363'), new Set(['epl:359']))).toBe(1);
	});
});

describe('a club followed in a European competition', () => {
	test('counts in its domestic league and in the other European competition', () => {
		const favorites = new Set(['ucl:359']);
		expect(getFavoriteTeamCount(match('epl', arsenal, '363'), favorites)).toBe(1);
		expect(getFavoriteTeamCount(match('uel', arsenal, bayern), favorites)).toBe(1);
	});
});

describe('competitions that are not club siblings', () => {
	test.each<LeagueId>(['fifawc', 'fifawwc', 'olysocm', 'olysocw', 'mls', 'ligamx', 'nwsl'])('a favorite from the Premier League does not match %s', league => {
		const favorites = new Set(['epl:359']);
		expect(getFavoriteTeamCount(match(league, arsenal, bayern), favorites)).toBe(0);
		expect(rivalSidesOf(match(league, arsenal, bayern), ['epl:359'])).toEqual([]);
	});

	test('a national team favorite does not match a club competition with the same id', () => {
		expect(getFavoriteTeamCount(match('ucl', arsenal, bayern), new Set(['fifawc:359']))).toBe(0);
		expect(getFavoriteTeamCount(match('fifawc', arsenal, bayern), new Set(['ucl:359']))).toBe(0);
	});

	test('teams outside soccer only match their own league', () => {
		expect(teamKeysFor('nba', '2')).toEqual(['nba:2']);
		expect(isTeamListed(new Set(['nba:2']), 'wnba', '2')).toBe(false);
	});
});

describe('the other clubs in a league never match', () => {
	test('a different team id in a sibling competition is not a favorite', () => {
		expect(getFavoriteTeamCount(match('ucl', bayern, '86'), new Set(['epl:359']))).toBe(0);
	});
});

describe('removing a team from a list', () => {
	test('drops every key the club is stored under and leaves other teams alone', () => {
		expect(withoutTeamKeys(['epl:359', 'ucl:359', 'epl:363', 'fifawc:359'], 'uel', arsenal)).toEqual(['epl:363', 'fifawc:359']);
	});
});
