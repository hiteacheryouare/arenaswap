import { createDefaultUserPreferences, normalizeUserPreferences } from '../src/preferences';
import { parseFavoriteTeamKey } from '../src/leagues';
import {
	maxTeamPacksPerList,
	sharedLeaguesOf,
	teamMarketMap,
	teamMarkets,
	teamPackFor,
	withTeamPackFollowed,
	withTeamPackUnfollowed,
} from '../src/teamPacks';
import type { UserPreferences } from '../src/types';

const market = (id: string) => {
	const found = teamMarketMap.get(id);
	if (!found) throw new Error(`no market ${id}`);
	return found;
};

const prefsWith = (overrides: Partial<UserPreferences> = {}): UserPreferences => ({ ...createDefaultUserPreferences(), ...overrides });
const reload = (prefs: UserPreferences) => normalizeUserPreferences(JSON.parse(JSON.stringify(prefs)));
const toggledOff = (prefs: UserPreferences, key: string) => reload({ ...prefs, favoriteTeamIds: prefs.favoriteTeamIds.filter(id => id !== key) });

const boston = market('boston');
const providence = market('providence');
const newYork = market('newYork');

describe('the market table', () => {
	test('holds only real pro team keys, two or more per market, each market once', () => {
		const college = new Set(['ncaaf', 'ncaab', 'ncaaw', 'ncaamh', 'cbase', 'csoft']);
		expect(new Set(teamMarkets.map(entry => entry.id)).size).toBe(teamMarkets.length);
		for (const entry of teamMarkets) {
			expect(new Set(entry.teams).size).toBe(entry.teams.length);
			expect(entry.teams.length).toBeGreaterThanOrEqual(2);
			for (const key of entry.teams) {
				const parsed = parseFavoriteTeamKey(key);
				expect(parsed).not.toBeNull();
				expect(college.has(parsed!.leagueId)).toBe(false);
			}
		}
	});
});

describe('following a city', () => {
	test('stars every team that is the only one from its league there', () => {
		const prefs = withTeamPackFollowed(prefsWith(), 'favorite', 'boston');
		expect(sharedLeaguesOf(boston).size).toBe(0);
		expect(prefs.favoriteTeamIds).toEqual(boston.teams);
	});

	test('leaves leagues with several teams for the fan to pick', () => {
		const prefs = withTeamPackFollowed(prefsWith(), 'favorite', 'newYork');
		const shared = sharedLeaguesOf(newYork);
		expect(shared.has('mlb')).toBe(true);
		expect(prefs.favoriteTeamIds).toEqual(newYork.teams.filter(key => !shared.has(key.split(':')[0]!)));
		expect(teamPackFor(prefs, 'newYork')?.offered).toEqual(newYork.teams);
	});

	test('never takes a team off the other list', () => {
		const prefs = withTeamPackFollowed(prefsWith({ rivalTeamIds: ['nba:2'] }), 'favorite', 'boston');
		expect(prefs.rivalTeamIds).toEqual(['nba:2']);
		expect(prefs.favoriteTeamIds).not.toContain('nba:2');
	});

	test('counts a club starred from another competition as already there', () => {
		const prefs = withTeamPackFollowed(prefsWith({ favoriteTeamIds: ['ucl:359'] }), 'favorite', 'london');
		expect(prefs.favoriteTeamIds.filter(key => key.endsWith(':359'))).toEqual(['ucl:359']);
		expect(teamPackFor(prefs, 'london')?.own).toEqual(['epl:359']);
	});

	test('moves a city followed on the other list', () => {
		const asRival = withTeamPackFollowed(prefsWith(), 'rival', 'boston');
		const asFavorite = withTeamPackFollowed(asRival, 'favorite', 'boston');
		expect(asFavorite.rivalTeamIds).toEqual([]);
		expect(asFavorite.favoriteTeamIds).toEqual(boston.teams);
		expect(asFavorite.teamPacks).toHaveLength(1);
	});

	test(`stops at ${maxTeamPacksPerList} cities on a list`, () => {
		const cities = teamMarkets.slice(0, maxTeamPacksPerList + 1).map(entry => entry.id);
		const prefs = cities.reduce((current, id) => withTeamPackFollowed(current, 'favorite', id), prefsWith());
		expect(prefs.teamPacks.map(pack => pack.market)).toEqual(cities.slice(0, maxTeamPacksPerList));
		expect(withTeamPackFollowed(prefs, 'rival', cities.at(-1)!).teamPacks).toHaveLength(maxTeamPacksPerList + 1);
	});
});

describe('a followed city over time', () => {
	test('keeps a removed team removed', () => {
		const prefs = toggledOff(withTeamPackFollowed(prefsWith(), 'favorite', 'boston'), 'nfl:17');
		expect(reload(prefs).favoriteTeamIds).not.toContain('nfl:17');
	});

	test('brings in a team the table gains', () => {
		const prefs = withTeamPackFollowed(prefsWith(), 'favorite', 'boston');
		const beforeExpansion = {
			...prefs,
			favoriteTeamIds: prefs.favoriteTeamIds.filter(key => key !== 'nwsl:131562'),
			teamPacks: prefs.teamPacks.map(pack => ({ ...pack, offered: pack.offered.filter(key => key !== 'nwsl:131562') })),
		};
		expect(reload(beforeExpansion).favoriteTeamIds).toContain('nwsl:131562');
	});

	test('keeps a team that has left the city', () => {
		const prefs = withTeamPackFollowed(prefsWith(), 'favorite', 'boston');
		const relocated = {
			...prefs,
			favoriteTeamIds: [...prefs.favoriteTeamIds, 'nba:9'],
			teamPacks: prefs.teamPacks.map(pack => ({ ...pack, offered: [...pack.offered, 'nba:9'] })),
		};
		expect(reload(relocated).favoriteTeamIds).toContain('nba:9');
	});

	test('drops a city the table no longer has, keeping its teams', () => {
		const prefs = reload({ ...prefsWith({ favoriteTeamIds: ['nba:2'] }), teamPacks: [{ list: 'favorite', market: 'atlantis', offered: ['nba:2'], own: [] }] });
		expect(prefs.teamPacks).toEqual([]);
		expect(prefs.favoriteTeamIds).toEqual(['nba:2']);
	});
});

describe('unfollowing a city', () => {
	test('keeps teams the fan starred on their own', () => {
		const prefs = withTeamPackFollowed(prefsWith({ favoriteTeamIds: ['mlb:2'] }), 'favorite', 'boston');
		expect(withTeamPackUnfollowed(prefs, 'boston').favoriteTeamIds).toEqual(['mlb:2']);
	});

	test('removes the teams picked inside it', () => {
		const prefs = withTeamPackFollowed(prefsWith(), 'favorite', 'newYork');
		const picked = reload({ ...prefs, favoriteTeamIds: [...prefs.favoriteTeamIds, 'mlb:10'] });
		expect(withTeamPackUnfollowed(picked, 'newYork').favoriteTeamIds).toEqual([]);
	});

	test('keeps teams another followed city still covers, until that one goes too', () => {
		const both = withTeamPackFollowed(withTeamPackFollowed(prefsWith(), 'favorite', 'boston'), 'favorite', 'providence');
		const withoutBoston = withTeamPackUnfollowed(both, 'boston');
		expect(withoutBoston.favoriteTeamIds).toEqual(providence.teams);
		expect(withTeamPackUnfollowed(withoutBoston, 'providence').favoriteTeamIds).toEqual([]);
		expect(withTeamPackUnfollowed(withTeamPackUnfollowed(both, 'providence'), 'boston').favoriteTeamIds).toEqual([]);
	});
});

describe('stored city packs', () => {
	test('drop duplicates, malformed entries and anything past the limit', () => {
		const ids = teamMarkets.slice(0, maxTeamPacksPerList + 1).map(entry => entry.id);
		const prefs = normalizeUserPreferences({
			teamPacks: [
				{ list: 'favorite', market: 'boston' },
				{ list: 'rival', market: 'boston', offered: [], own: [] },
				{ list: 'enemy', market: 'chicago', offered: [], own: [] },
				null,
				...ids.filter(id => id !== 'boston').map(id => ({ list: 'favorite', market: id, offered: [], own: [] })),
			],
		});
		expect(prefs.teamPacks.map(pack => `${pack.list}:${pack.market}`)).toEqual(
			['boston', ...ids.filter(id => id !== 'boston')].slice(0, maxTeamPacksPerList).map(id => `favorite:${id}`),
		);
	});

	test('fit in one synced item with the biggest cities on both lists', () => {
		const biggest = teamMarkets.toSorted((a, b) => b.teams.length - a.teams.length).map(entry => entry.id);
		let prefs = prefsWith({ favoriteTeamIds: Array.from({ length: 40 }, (_, index) => `ncaaf:${2000 + index}`) });
		for (const id of biggest.slice(0, maxTeamPacksPerList)) prefs = withTeamPackFollowed(prefs, 'favorite', id);
		for (const id of biggest.slice(maxTeamPacksPerList, maxTeamPacksPerList * 2)) prefs = withTeamPackFollowed(prefs, 'rival', id);
		const everyPick = reload({ ...prefs, favoriteTeamIds: [...new Set([...prefs.favoriteTeamIds, ...prefs.teamPacks.filter(pack => pack.list === 'favorite').flatMap(pack => pack.offered)])] });
		expect(new TextEncoder().encode(`prefs${JSON.stringify(everyPick)}`).length).toBeLessThan(8192);
	});
});

describe('favorites and rivals', () => {
	test('drop a rival that is the same club as a favorite in another competition', () => {
		expect(normalizeUserPreferences({ favoriteTeamIds: ['epl:359'], rivalTeamIds: ['ucl:359', 'epl:363'] }).rivalTeamIds).toEqual(['epl:363']);
	});
});
