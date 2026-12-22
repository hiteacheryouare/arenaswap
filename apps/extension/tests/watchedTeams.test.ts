import type { Game, LeagueId, SportType, Team } from '@arenaswap/core/types';
import { createProfile, deleteProfile, switchProfile } from '../utils/profiles';
import {
	newlyAssignedGames,
	suggestedTeams,
	withGamesWatched,
	withTeamsPassed,
	type teamWatch,
	type watchedTeamsSnapshot,
} from '../utils/watchedTeams';
import { loadWatchedTeams, passTeams, recordWatchedGames } from '../utils/watchedTeamsStorage';

const dayMs = 24 * 60 * 60 * 1000;
const start = new Date(2026, 10, 1, 19).getTime();
const day = (n: number) => start + n * dayMs;

const team = (id: string, name: string): Team => ({ id, name, abbreviation: name.slice(0, 3).toUpperCase(), score: 0 });

const game = (id: string, league: LeagueId, sportType: SportType, away: Team, home: Team): Game => ({
	id, league, sportType, awayTeam: away, homeTeam: home, period: 1, clockSeconds: 600, status: 'in',
});

const celtics = team('2', 'Celtics');
const knicks = team('18', 'Knicks');
const heat = team('14', 'Heat');
const nets = team('17', 'Nets');
const yankees = team('10', 'Yankees');
const redSox = team('2', 'Red Sox');
const arsenal = team('359', 'Arsenal');
const chelsea = team('363', 'Chelsea');
const bayern = team('132', 'Bayern');

const nbaLeagues: LeagueId[] = ['nba'];

const watchNights = (games: readonly Game[], nights: readonly number[], from: teamWatch[] = []): teamWatch[] => (
	games.reduce((watches, entry, index) => withGamesWatched(watches, [entry], day(nights[index])), from)
);

const suggest = (snapshot: watchedTeamsSnapshot, at: number, overrides: Partial<Parameters<typeof suggestedTeams>[0]> = {}) => suggestedTeams({
	...snapshot, favoriteTeamIds: [], rivalTeamIds: [], enabledLeagues: nbaLeagues, now: at, ...overrides,
});

describe('which games count as watched', () => {
	const games = [game('a', 'nba', 'basketball', knicks, celtics), game('b', 'nba', 'basketball', heat, nets)];

	test('only games that newly got a tab count, not games that already had one', () => {
		expect(newlyAssignedGames([{ tabId: 1, gameId: 'a' }], [{ tabId: 1, gameId: 'a' }, { tabId: 2, gameId: 'b' }], games)).toEqual([games[1]]);
		expect(newlyAssignedGames([{ tabId: 1, gameId: 'a' }], [{ tabId: 2, gameId: 'a' }], games)).toEqual([]);
		expect(newlyAssignedGames([], [{ tabId: 1, gameId: 'demo-1' }], games)).toEqual([]);
	});

	test('moving a game between tabs or reassigning it later still counts it once', () => {
		const once = withGamesWatched([], [games[0]], day(0));
		expect(withGamesWatched(once, [games[0]], day(0) + 3_600_000)).toEqual(once);
		expect(once.map(watch => watch.team)).toEqual(['nba:18', 'nba:2']);
	});

	test('history older than 60 days falls away the next time something is recorded', () => {
		const old = withGamesWatched([], [games[0]], day(0));
		expect(withGamesWatched(old, [games[1]], day(61)).map(watch => watch.gameId)).toEqual(['b', 'b']);
	});
});

describe('suggesting teams from a season of watching', () => {
	const celticsNights = [
		game('g1', 'nba', 'basketball', knicks, celtics),
		game('g2', 'nba', 'basketball', celtics, heat),
		game('g3', 'nba', 'basketball', nets, celtics),
	];

	test('a team turns up after its third game, most-watched first, and not before', () => {
		const twoGames = watchNights(celticsNights.slice(0, 2), [0, 3]);
		expect(suggest({ watches: twoGames, passed: {} }, day(4))).toEqual([]);

		const threeGames = watchNights(celticsNights, [0, 3, 6]);
		expect(suggest({ watches: threeGames, passed: {} }, day(7))).toEqual(['nba:2']);
	});

	test('three games spread past 60 days are not a habit', () => {
		const watches = watchNights(celticsNights, [0, 30, 61]);
		expect(suggest({ watches, passed: {} }, day(61))).toEqual([]);
	});

	test('baseball needs five games, so one series does not make a fan', () => {
		const series = [0, 1, 2, 3, 4].map(n => game(`y${n}`, 'mlb', 'baseball', redSox, yankees));
		const threeGames = watchNights(series.slice(0, 3), [0, 1, 2]);
		expect(suggest({ watches: threeGames, passed: {} }, day(3), { enabledLeagues: ['mlb'] })).toEqual([]);

		const fiveGames = watchNights(series, [0, 1, 2, 5, 6]);
		expect(suggest({ watches: fiveGames, passed: {} }, day(7), { enabledLeagues: ['mlb'] }).toSorted()).toEqual(['mlb:10', 'mlb:2']);
	});

	test('favorites, rivals and leagues the fan no longer tracks never come up', () => {
		const watches = watchNights(celticsNights, [0, 3, 6]);
		const snapshot = { watches, passed: {} };
		expect(suggest(snapshot, day(7), { favoriteTeamIds: ['nba:2'] })).toEqual([]);
		expect(suggest(snapshot, day(7), { rivalTeamIds: ['nba:2'] })).toEqual([]);
		expect(suggest(snapshot, day(7), { enabledLeagues: ['nfl'] })).toEqual([]);
	});

	test('a club counts across its league and Europe, and is offered where it was last watched', () => {
		const watches = watchNights([
			game('e1', 'epl', 'soccer', chelsea, arsenal),
			game('e2', 'ucl', 'soccer', arsenal, bayern),
			game('e3', 'epl', 'soccer', arsenal, chelsea),
		], [0, 3, 7]);
		const snapshot = { watches, passed: {} };
		expect(suggest(snapshot, day(8), { enabledLeagues: ['epl', 'ucl'] })).toEqual(['epl:359']);
		expect(suggest(snapshot, day(8), { enabledLeagues: ['ucl'] })).toEqual(['ucl:359']);
		expect(suggest(snapshot, day(8), { enabledLeagues: ['epl', 'ucl'], favoriteTeamIds: ['ucl:359'] })).toEqual([]);
	});
});

describe('passing on a suggestion', () => {
	const celticsGame = (n: number) => game(`c${n}`, 'nba', 'basketball', knicks, celtics);
	const heatGame = (n: number) => game(`h${n}`, 'nba', 'basketball', heat, nets);

	test('a passed team stays away 90 days, then has to be watched again to come back', () => {
		const watches = watchNights([celticsGame(1), celticsGame(2), celticsGame(3)], [0, 3, 6]);
		const passed = withTeamsPassed({}, ['nba:2', 'nba:18'], day(7));
		expect(suggest({ watches, passed }, day(8))).toEqual([]);

		expect(suggest({ watches, passed }, day(97))).toEqual([]);

		const backAtIt = watchNights([celticsGame(4), celticsGame(5), celticsGame(6)], [98, 100, 102], watches);
		expect(suggest({ watches: backAtIt, passed }, day(103)).toSorted()).toEqual(['nba:18', 'nba:2']);
	});

	test('a new team waits out 30 days after the last pass, then shows without a higher bar', () => {
		const passed = withTeamsPassed({}, ['nba:2'], day(0));
		const heatHabit = watchNights([heatGame(1), heatGame(2), heatGame(3)], [10, 14, 18]);
		expect(suggest({ watches: heatHabit, passed }, day(20))).toEqual([]);
		expect(suggest({ watches: heatHabit, passed }, day(30)).toSorted()).toEqual(['nba:14', 'nba:17']);
	});

	test('old passes are dropped once their 90 days are up', () => {
		const passed = withTeamsPassed({}, ['nba:2'], day(0));
		expect(withTeamsPassed(passed, ['nba:14'], day(91))).toEqual({ 'nba:14': day(91) });
	});
});

interface fakeStorage {
	local: Map<string, unknown>;
}

const storageArea = (store: Map<string, unknown>) => ({
	get: async (defaults: Record<string, unknown>) => Object.fromEntries(
		Object.entries(defaults).map(([key, fallback]) => [key, store.has(key) ? structuredClone(store.get(key)) : fallback]),
	),
	set: async (values: Record<string, unknown>) => {
		Object.entries(values).forEach(([key, value]) => store.set(key, structuredClone(value)));
	},
});

const installBrowser = (): fakeStorage => {
	const local = new Map<string, unknown>();
	const sync = new Map<string, unknown>();
	const pageStorage = new Map<string, string>();
	Object.assign(globalThis, {
		browser: {
			storage: { sync: storageArea(sync), local: storageArea(local) },
			runtime: { sendMessage: async () => {} },
		},
		localStorage: {
			getItem: (key: string) => pageStorage.get(key) ?? null,
			setItem: (key: string, value: string) => { pageStorage.set(key, value); },
		},
	});
	return { local };
};

describe('watch history in storage', () => {
	afterEach(() => {
		delete (globalThis as { browser?: unknown }).browser;
		delete (globalThis as { localStorage?: unknown }).localStorage;
	});

	const nights = [1, 2, 3].map(n => game(`s${n}`, 'nba', 'basketball', knicks, celtics));

	test('each profile keeps its own history and passes, and deleting a profile deletes them', async () => {
		installBrowser();
		for (const [index, entry] of nights.entries()) await recordWatchedGames([entry], day(index));
		await passTeams(['nba:18'], day(3));

		const kids = await createProfile('Kids');
		expect(await loadWatchedTeams()).toEqual({ watches: [], passed: {} });
		await recordWatchedGames([game('k1', 'nba', 'basketball', heat, nets)], day(4));

		await switchProfile('main');
		const main = await loadWatchedTeams();
		expect(new Set(main.watches.map(watch => watch.gameId))).toEqual(new Set(['s1', 's2', 's3']));
		expect(main.passed).toEqual({ 'nba:18': day(3) });
		expect(suggest(main, day(4))).toEqual([]);
		expect(suggest(main, day(34))).toEqual(['nba:2']);

		const fake = { local: (globalThis as unknown as { browser: { storage: { local: ReturnType<typeof storageArea> } } }).browser.storage.local };
		await deleteProfile(kids.activeId);
		const stored = await fake.local.get({ watchedTeamGames: {}, passedTeams: {} });
		expect(Object.keys(stored.watchedTeamGames as object)).toEqual(['main']);
		expect(Object.keys(stored.passedTeams as object)).toEqual(['main']);
	});

	test('nothing is written to sync', async () => {
		installBrowser();
		await recordWatchedGames(nights, day(0));
		await passTeams(['nba:2'], day(0));
		const sync = (globalThis as unknown as { browser: { storage: { sync: ReturnType<typeof storageArea> } } }).browser.storage.sync;
		expect(await sync.get({ watchedTeamGames: null, passedTeams: null })).toEqual({ watchedTeamGames: null, passedTeams: null });
	});
});
