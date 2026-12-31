import { teamMarkets } from '@arenaswap/core/constants';
import type { TeamPack } from '@arenaswap/core/types';
import en from '../locales/en.json';
import { cityAddedKeys, crestOrder, isOnList, leaguesOfMarkets, marketLeagues, matchesCityQuery } from '../utils/cityPacks';

const market = { id: 'test', country: 'US', teams: ['nba:2', 'nfl:17', 'mlb:2', 'mlb:5'] };

describe('city names', () => {
	test('every market in the table has one', () => {
		const names = en.cities as Record<string, string>;
		for (const entry of teamMarkets) expect(names[entry.id]).toEqual(expect.any(String));
	});
});

describe('matchesCityQuery', () => {
	test('matches every word, ignoring case and accents, and never an empty query', () => {
		expect(matchesCityQuery('São Paulo', 'sao')).toBe(true);
		expect(matchesCityQuery('New York', 'york new')).toBe(true);
		expect(matchesCityQuery('Boston', 'bos')).toBe(true);
		expect(matchesCityQuery('Boston', 'austin')).toBe(false);
		expect(matchesCityQuery('Boston', '   ')).toBe(false);
	});
});

describe('crestOrder', () => {
	test('puts the teams on the list first, keeping table order within each half', () => {
		expect(crestOrder(market, new Set(['mlb:5', 'nfl:17']))).toEqual(['nfl:17', 'mlb:5', 'nba:2', 'mlb:2']);
	});
});

describe('isOnList', () => {
	test('finds a club starred from another competition', () => {
		expect(isOnList(new Set(['ucl:359']), 'epl:359')).toBe(true);
		expect(isOnList(new Set(['nba:2']), 'nfl:2')).toBe(false);
	});
});

describe('cityAddedKeys', () => {
	test('lists what cities on that list added, leaving out the teams starred first', () => {
		const packs: TeamPack[] = [
			{ list: 'favorite', market: 'boston', offered: ['nba:2', 'nfl:17'], own: ['nfl:17'] },
			{ list: 'rival', market: 'newYork', offered: ['nba:18'], own: [] },
		];
		expect([...cityAddedKeys(packs, 'favorite')]).toEqual(['nba:2']);
		expect([...cityAddedKeys(packs, 'rival')]).toEqual(['nba:18']);
	});
});

describe('marketLeagues', () => {
	test('covers every league in the table once, with no college leagues', () => {
		expect(new Set(marketLeagues).size).toBe(marketLeagues.length);
		expect(leaguesOfMarkets([market]).toSorted()).toEqual(['mlb', 'nba', 'nfl']);
		expect(marketLeagues).not.toContain('ncaaf');
	});
});
