import { createDefaultUserPreferences, normalizeUserPreferences } from '@arenaswap/core/constants';
import type { BackgroundState, Game, LeagueId, UserPreferences } from '@arenaswap/core/types';

jest.mock('@porkyproductions/hat', () => ({
	randomInRange: jest.fn().mockImplementation((_min: number, max: number) => max),
}));

jest.mock('@arenaswap/sideline', () => ({
	...jest.requireActual('@arenaswap/sideline'),
	fetchGamesWithLeagueLogos: jest.fn(),
	fetchNextScheduledStart: jest.fn().mockResolvedValue(null),
	fetchWinProbability: jest.fn().mockResolvedValue([]),
	fetchCompetitionSituation: jest.fn().mockResolvedValue({}),
	fetchTeamMonoLogos: jest.fn().mockResolvedValue({}),
}));

let mockStoredTape: { at: number; game: Game }[] = [];
jest.mock('../utils/tapeStore', () => ({
	addTapeFrame: jest.fn().mockResolvedValue(undefined),
	saveTape: jest.fn().mockResolvedValue(undefined),
	deleteTape: jest.fn().mockResolvedValue(undefined),
	readTape: jest.fn(() => Promise.resolve(mockStoredTape)),
}));

const flushPromises = () => new Promise<void>(r => setImmediate(r));
const drain = async (rounds = 16) => {
	for (let i = 0; i < rounds; i++) await flushPromises();
};

interface fakeTab {
	id: number;
	url: string;
	muted?: boolean;
	incognito?: boolean;
}

let sessionStore: Record<string, unknown> = {};
let localStore: Record<string, unknown> = {};
let syncStore: Record<string, unknown> = {};
let openTabs: fakeTab[] = [];
let nextTabId = 100;
let refused: LeagueId[] = [];
let slateNow: Game[] = [];
let answersLate: Promise<void> = Promise.resolve();
let notify: jest.Mock;
let sidelineFetch: jest.Mock;
let tabsCreate: jest.Mock;
let onMessageHandler!: (msg: unknown) => unknown;
let onCreatedHandler!: (tab: { id?: number; url?: string }) => unknown;
let onRemovedHandler!: (tabId: number, info: { isWindowClosing: boolean }) => unknown;

const readStore = (store: Record<string, unknown>, request: unknown): Record<string, unknown> => {
	if (typeof request === 'string') return request in store ? { [request]: store[request] } : {};
	return Object.fromEntries(Object.entries(request as Record<string, unknown>).map(([key, fallback]) => [key, key in store ? store[key] : fallback]));
};

const area = (store: () => Record<string, unknown>) => ({
	onChanged: { addListener: () => {} },
	get: jest.fn().mockImplementation((request: unknown) => Promise.resolve(readStore(store(), request))),
	set: jest.fn().mockImplementation((patch: Record<string, unknown>) => {
		Object.assign(store(), patch);
		return Promise.resolve();
	}),
	remove: jest.fn().mockImplementation((key: string) => {
		delete store()[key];
		return Promise.resolve();
	}),
});

const asTab = ({ id, url, muted, incognito }: fakeTab) => ({ id, url, incognito: incognito ?? false, windowId: 1, active: id === openTabs[0]?.id, mutedInfo: { muted: muted ?? false } });

const startWorker = async (games: Game[], atMs: number) => {
	slateNow = games;
	notify = jest.fn().mockResolvedValue(undefined);
	jest.resetModules();
	jest.useFakeTimers({ doNotFake: ['setImmediate'] });
	jest.setSystemTime(atMs);
	tabsCreate = jest.fn().mockImplementation(({ url }: { url: string }) => {
		const tab = { id: nextTabId++, url };
		openTabs.push(tab);
		return Promise.resolve(asTab(tab));
	});

	(globalThis as { defineBackground?: unknown }).defineBackground = (fn: () => void) => fn();
	(globalThis as { browser?: unknown }).browser = {
		storage: { onChanged: { addListener: () => {} }, sync: area(() => syncStore), session: area(() => sessionStore), local: area(() => localStore) },
		runtime: {
			getPlatformInfo: jest.fn().mockResolvedValue({}),
			getManifest: () => ({ permissions: [] }),
			sendMessage: jest.fn().mockResolvedValue(undefined),
			onStartup: { addListener: () => {} },
			onMessage: { addListener: (h: typeof onMessageHandler) => { onMessageHandler = h; } },
		},
		tabs: {
			query: jest.fn().mockImplementation((query: { active?: boolean }) => Promise.resolve(
				query.active ? openTabs.slice(0, 1).map(asTab) : openTabs.map(asTab),
			)),
			update: jest.fn().mockImplementation((tabId: number, change: { muted?: boolean }) => {
				const tab = openTabs.find(entry => entry.id === tabId);
				if (tab && change.muted !== undefined) tab.muted = change.muted;
				return Promise.resolve(undefined);
			}),
			create: tabsCreate,
			remove: jest.fn().mockResolvedValue(undefined),
			onActivated: { addListener: () => {} },
			onCreated: { addListener: (h: typeof onCreatedHandler) => { onCreatedHandler = h; } },
			onRemoved: { addListener: (h: typeof onRemovedHandler) => { onRemovedHandler = h; } },
			onUpdated: { addListener: () => {} },
		},
		windows: {
			update: jest.fn().mockResolvedValue(undefined),
			get: jest.fn().mockResolvedValue({ id: 1, state: 'normal' }),
			getLastFocused: jest.fn().mockResolvedValue({ id: 1, state: 'normal' }),
		},
		commands: { onCommand: { addListener: () => {} } },
		permissions: { contains: () => Promise.resolve(false) },
		alarms: { create: jest.fn(), clear: jest.fn(), onAlarm: { addListener: () => {} } },
		notifications: { onClicked: { addListener: jest.fn() }, create: notify },
		i18n: { getUILanguage: () => 'en' },
	};

	sidelineFetch = (require('@arenaswap/sideline') as { fetchGamesWithLeagueLogos: jest.Mock }).fetchGamesWithLeagueLogos;
	sidelineFetch.mockReset();
	sidelineFetch.mockImplementation(async (leagues: LeagueId[], { includeUpcoming, includeFinal }: { includeUpcoming: boolean; includeFinal: boolean }) => {
		await answersLate;
		return {
			games: slateNow.filter(game => leagues.includes(game.league) && !refused.includes(game.league)
				&& (includeUpcoming || game.status !== 'pre') && (includeFinal || game.status !== 'post')),
			leagueLogos: {},
			shedLeagues: leagues.filter(league => refused.includes(league)),
		};
	});
	require('../entrypoints/background');
	await drain();
};

const send = async (msg: unknown): Promise<unknown> => {
	const result = await onMessageHandler(msg);
	await drain();
	return result;
};

const quitBrowser = (tabsAfter: fakeTab[]) => {
	sessionStore = {};
	openTabs = tabsAfter;
};

const nba = (id: string, overrides: Partial<Game> = {}): Game => ({
	id,
	league: 'nba' as LeagueId,
	sportType: 'basketball',
	status: 'in',
	homeTeam: { id: `${id}-h`, name: 'Home', abbreviation: 'HOM', score: 90 },
	awayTeam: { id: `${id}-a`, name: 'Away', abbreviation: 'AWY', score: 88 },
	period: 3,
	clockSeconds: 300,
	...overrides,
});

const espn = 'https://www.espn.com/watch/player/_/id/1';
const max = 'https://play.max.com/channel/watch/2';
const nbc = 'https://www.nbc.com/live';
const evening = Date.parse('2026-12-20T20:00:00Z');

const prefs: Partial<UserPreferences> = {
	enabled: true,
	enabledLeagues: ['nba' as LeagueId],
	notificationsEnabled: false,
	standbyStreamEnabled: true,
};

const nextPolls = async (ms = 2 * 60 * 1000) => {
	for (let waited = 0; waited < ms; waited += 5_000) {
		jest.advanceTimersByTime(5_000);
		await drain(4);
	}
	await drain();
};

const watchTwoGamesWithStandby = async (games: Game[], extraPrefs: Partial<UserPreferences> = {}) => {
	syncStore = { prefs: normalizeUserPreferences({ ...createDefaultUserPreferences(), ...prefs, ...extraPrefs }) };
	localStore = { demoMode: false };
	sessionStore = {};
	openTabs = [{ id: 2, url: espn }, { id: 3, url: max }, { id: 4, url: nbc }, { id: 5, url: 'https://news.example/' }];
	await startWorker(games, evening);
	await send({ type: 'UPDATE_REGISTRY', tabRegistry: [{ tabId: 2, gameId: 'g1' }, { tabId: 3, gameId: 'g2' }] });
	await send({ type: 'SET_STANDBY_STREAM_TAB', tabId: 4 });
	jest.advanceTimersByTime(2_000);
	await drain();
};

interface storedMemory {
	games: { gameId: string; url: string }[];
	standby: { url: string } | null;
	muted: { url: string }[];
}

const memory = () => localStore.tabMemory as storedMemory;
const rememberedGames = () => memory().games.map(entry => [entry.gameId, entry.url]);

afterEach(() => {
	jest.useRealTimers();
	refused = [];
	answersLate = Promise.resolve();
});

describe('a browser restart', () => {
	test('gives every tab its game back under the new tab ids, and says so once', async () => {
		await watchTwoGamesWithStandby([nba('g1'), nba('g2')]);

		quitBrowser([{ id: 12, url: espn }, { id: 13, url: max }, { id: 14, url: nbc }, { id: 15, url: 'https://news.example/' }]);
		await startWorker([nba('g1'), nba('g2')], evening + 60 * 60 * 1000);

		expect(sessionStore.tabRegistry).toEqual([{ tabId: 12, gameId: 'g1' }, { tabId: 13, gameId: 'g2' }]);
		expect(sessionStore.standbyStreamTabId).toBe(14);
		expect(sessionStore.restoredTabsNotice).toBe(3);
	});

	test('drops a game that ended while the browser was shut', async () => {
		await watchTwoGamesWithStandby([nba('g1'), nba('g2')]);

		quitBrowser([{ id: 12, url: espn }, { id: 13, url: max }, { id: 14, url: nbc }]);
		await startWorker([nba('g1'), nba('g2', { status: 'post' })], evening + 60 * 60 * 1000);

		expect(sessionStore.tabRegistry).toEqual([{ tabId: 12, gameId: 'g1' }]);
	});

	test('gives a DVR game its tab back, paused where the fan left it', async () => {
		const hour = 60 * 60 * 1000;
		const final = nba('g1', { status: 'post', period: 4, clockSeconds: 0 });
		mockStoredTape = [
			...[0, 20, 40, 60, 80, 100].map(minutes => ({ at: evening - 24 * hour + minutes * 60_000, game: nba('g1', { period: 1, clockSeconds: 720 - minutes, homeTeam: { ...final.homeTeam, score: minutes } }) })),
			{ at: evening - 22 * hour, game: final },
		];
		await watchTwoGamesWithStandby([final, nba('g2')]);
		await send({ type: 'PLAY_DVR', gameId: 'g1', moment: { period: 1, clockSeconds: 720 } });
		await send({ type: 'UPDATE_REGISTRY', tabRegistry: [{ tabId: 2, gameId: 'g1' }] });
		await nextPolls(45 * 60_000);
		const shownGame = async () => (await send({ type: 'GET_STATE' }) as BackgroundState).games.find(game => game.id === 'g1');
		expect(await shownGame()).toMatchObject({ dvr: 'playing', homeTeam: { score: 40 } });

		quitBrowser([{ id: 12, url: espn }]);
		await startWorker([nba('g2')], evening + 6 * hour);
		expect(sessionStore.tabRegistry).toEqual([{ tabId: 12, gameId: 'g1' }]);
		expect(await shownGame()).toMatchObject({ dvr: 'playing', dvrPaused: true, homeTeam: { score: 40 } });
		mockStoredTape = [];
	});

	test('offers to reopen what did not come back, and reopens it in the background', async () => {
		await watchTwoGamesWithStandby([nba('g1'), nba('g2')]);

		quitBrowser([{ id: 12, url: espn }]);
		await startWorker([nba('g1'), nba('g2')], evening + 60 * 60 * 1000);
		const state = await send({ type: 'GET_STATE' }) as BackgroundState;
		expect(state.missingTabs).toEqual([{ url: nbc }, { url: max, gameId: 'g2' }]);

		await send({ type: 'REOPEN_MISSING_TABS' });
		expect(tabsCreate).toHaveBeenCalledWith({ url: nbc, active: false });
		expect(tabsCreate).toHaveBeenCalledWith({ url: max, active: false });
		const reopened = new Map(openTabs.map(tab => [tab.url, tab.id]));
		expect(sessionStore.tabRegistry).toEqual([{ tabId: 12, gameId: 'g1' }, { tabId: reopened.get(max), gameId: 'g2' }]);
		expect(sessionStore.standbyStreamTabId).toBe(reopened.get(nbc));
		expect((await send({ type: 'GET_STATE' }) as BackgroundState).missingTabs).toEqual([]);
	});

	test('forgets the offer when the fan waves it off', async () => {
		await watchTwoGamesWithStandby([nba('g1'), nba('g2')]);

		quitBrowser([{ id: 12, url: espn }]);
		await startWorker([nba('g1'), nba('g2')], evening + 60 * 60 * 1000);
		await send({ type: 'DISMISS_MISSING_TABS' });

		expect((await send({ type: 'GET_STATE' }) as BackgroundState).missingTabs).toEqual([]);
		expect(tabsCreate).not.toHaveBeenCalled();
	});

	test('hands a tab the browser restores late its game, and stops offering to reopen it', async () => {
		await watchTwoGamesWithStandby([nba('g1'), nba('g2')]);

		quitBrowser([{ id: 12, url: espn }, { id: 14, url: nbc }]);
		await startWorker([nba('g1'), nba('g2')], evening + 60 * 60 * 1000);
		openTabs.push({ id: 13, url: max });
		onCreatedHandler({ id: 13, url: max });
		await drain();

		expect(sessionStore.tabRegistry).toEqual([{ tabId: 12, gameId: 'g1' }, { tabId: 13, gameId: 'g2' }]);
		expect((await send({ type: 'GET_STATE' }) as BackgroundState).missingTabs).toEqual([]);
	});

	test('still remembers the tabs after the windows close them on the way out', async () => {
		await watchTwoGamesWithStandby([nba('g1'), nba('g2')]);

		for (const tabId of [2, 3, 4, 5]) onRemovedHandler(tabId, { isWindowClosing: true });
		await drain();
		jest.advanceTimersByTime(2_000);
		await drain();

		quitBrowser([{ id: 12, url: espn }, { id: 13, url: max }, { id: 14, url: nbc }]);
		await startWorker([nba('g1'), nba('g2')], evening + 60 * 60 * 1000);
		expect(sessionStore.tabRegistry).toEqual([{ tabId: 12, gameId: 'g1' }, { tabId: 13, gameId: 'g2' }]);
	});

	test('forgets a tab the fan closed by hand before quitting', async () => {
		await watchTwoGamesWithStandby([nba('g1'), nba('g2')]);

		openTabs = openTabs.filter(tab => tab.id !== 3);
		onRemovedHandler(3, { isWindowClosing: false });
		await drain();
		jest.advanceTimersByTime(2_000);
		await drain();

		quitBrowser([{ id: 12, url: espn }, { id: 14, url: nbc }]);
		await startWorker([nba('g1'), nba('g2')], evening + 60 * 60 * 1000);
		expect(sessionStore.tabRegistry).toEqual([{ tabId: 12, gameId: 'g1' }]);
		expect((await send({ type: 'GET_STATE' }) as BackgroundState).missingTabs).toEqual([]);
	});

	test('does not touch the tabs when the worker only went to sleep', async () => {
		await watchTwoGamesWithStandby([nba('g1'), nba('g2')]);
		sessionStore.tabRegistry = [{ tabId: 2, gameId: 'g1' }];

		await startWorker([nba('g1'), nba('g2')], evening + 60_000);
		expect(sessionStore.tabRegistry).toEqual([{ tabId: 2, gameId: 'g1' }]);
		expect(sessionStore.restoredTabsNotice).toBeUndefined();
	});

	test('keeps the same tabs through an extension update, where the ids survive', async () => {
		await watchTwoGamesWithStandby([nba('g1'), nba('g2')]);

		quitBrowser([...openTabs]);
		await startWorker([nba('g1'), nba('g2')], evening + 60_000);
		expect(sessionStore.tabRegistry).toEqual([{ tabId: 2, gameId: 'g1' }, { tabId: 3, gameId: 'g2' }]);
		expect(sessionStore.standbyStreamTabId).toBe(4);
	});
});

describe('a restart before our sources can answer', () => {
	const nhl = 'nhl' as LeagueId;
	const nbaLeague = 'nba' as LeagueId;
	const hockey = (id: string, overrides: Partial<Game> = {}) => nba(id, { league: nhl, sportType: 'hockey', ...overrides });
	const tonight = { status: 'pre' as const, startTime: '2026-12-20T23:00:00Z' };

	test('keeps the remembered tabs, then gives them their games back once the network is up', async () => {
		await watchTwoGamesWithStandby([nba('g1'), nba('g2')]);
		quitBrowser([{ id: 12, url: espn }, { id: 13, url: max }, { id: 14, url: nbc }]);
		refused = [nbaLeague];
		await startWorker([nba('g1'), nba('g2')], evening + 60 * 60 * 1000);
		expect(sessionStore.tabRegistry ?? []).toEqual([]);
		expect(rememberedGames()).toEqual([['g1', espn], ['g2', max]]);

		refused = [];
		await nextPolls();
		expect(sessionStore.tabRegistry).toEqual([{ tabId: 12, gameId: 'g1' }, { tabId: 13, gameId: 'g2' }]);
		expect(sessionStore.standbyStreamTabId).toBe(14);
		expect(sessionStore.restoredTabsNotice).toBe(3);
	});

	test('waits for a game that starts later today, which only the wider slate knows about', async () => {
		await watchTwoGamesWithStandby([nba('g1'), nba('g2', tonight)]);
		quitBrowser([{ id: 12, url: espn }, { id: 13, url: max }]);
		refused = [nbaLeague];
		await startWorker([nba('g1'), nba('g2', tonight)], evening + 60 * 60 * 1000);
		refused = [];
		await nextPolls();
		expect(sessionStore.tabRegistry).toEqual([{ tabId: 12, gameId: 'g1' }, { tabId: 13, gameId: 'g2' }]);
	});

	test('survives the worker being killed, and even another restart, while still waiting', async () => {
		await watchTwoGamesWithStandby([nba('g1'), nba('g2')]);
		refused = [nbaLeague];
		quitBrowser([{ id: 12, url: espn }, { id: 13, url: max }, { id: 14, url: nbc }]);
		await startWorker([nba('g1'), nba('g2')], evening + 60 * 60 * 1000);
		await startWorker([nba('g1'), nba('g2')], evening + 61 * 60 * 1000);
		quitBrowser([{ id: 22, url: espn }, { id: 23, url: max }, { id: 24, url: nbc }]);
		refused = [];
		await startWorker([nba('g1'), nba('g2')], evening + 62 * 60 * 1000);
		expect(sessionStore.tabRegistry).toEqual([{ tabId: 22, gameId: 'g1' }, { tabId: 23, gameId: 'g2' }]);
		expect(sessionStore.standbyStreamTabId).toBe(24);
	});

	test('restores the leagues that answered, and holds the one that was refused', async () => {
		const both = { enabledLeagues: [nbaLeague, nhl] };
		await watchTwoGamesWithStandby([nba('g1'), hockey('g2')], both);
		quitBrowser([{ id: 12, url: espn }, { id: 13, url: max }, { id: 14, url: nbc }]);
		refused = [nhl];
		await startWorker([nba('g1'), hockey('g2')], evening + 60 * 60 * 1000);
		expect(sessionStore.tabRegistry).toEqual([{ tabId: 12, gameId: 'g1' }]);
		expect(rememberedGames()).toEqual([['g1', espn], ['g2', max]]);

		refused = [];
		await nextPolls();
		expect(sessionStore.tabRegistry).toEqual([{ tabId: 12, gameId: 'g1' }, { tabId: 13, gameId: 'g2' }]);
	});

	test('remembers a tab assigned while it waits, alongside the ones it is holding', async () => {
		const both = { enabledLeagues: [nbaLeague, nhl] };
		await watchTwoGamesWithStandby([nba('g1'), hockey('g2')], both);
		const reopened = [{ id: 13, url: max }, { id: 15, url: 'https://news.example/' }];
		quitBrowser(reopened);
		refused = [nhl];
		await startWorker([nba('g1'), nba('g3'), hockey('g2')], evening + 60 * 60 * 1000);
		await send({ type: 'UPDATE_REGISTRY', tabRegistry: [{ tabId: 15, gameId: 'g3' }] });
		await nextPolls(5_000);
		expect(rememberedGames()).toEqual([['g3', 'https://news.example/'], ['g2', max]]);

		await startWorker([nba('g1'), nba('g3'), hockey('g2')], evening + 62 * 60 * 1000);
		refused = [];
		await nextPolls();
		expect(sessionStore.tabRegistry).toEqual([{ tabId: 15, gameId: 'g3' }, { tabId: 13, gameId: 'g2' }]);
	});

	test('asks less and less often for the wider slate of a league that keeps refusing', async () => {
		refused = [nhl];
		await watchTwoGamesWithStandby([nba('g1')], { enabledLeagues: [nbaLeague, nhl] });
		const wideRequests = () => sidelineFetch.mock.calls.filter(([, options]) => options.includeUpcoming === true).length;
		await nextPolls(30 * 60 * 1000);
		expect(wideRequests()).toBeGreaterThan(2);
		expect(wideRequests()).toBeLessThanOrEqual(8);
	});

	test('still lets go of a game that ended, once the league answers', async () => {
		await watchTwoGamesWithStandby([nba('g1'), nba('g2')]);
		quitBrowser([{ id: 12, url: espn }, { id: 13, url: max }]);
		refused = [nbaLeague];
		await startWorker([nba('g1')], evening + 60 * 60 * 1000);
		refused = [];
		await nextPolls();
		expect(sessionStore.tabRegistry).toEqual([{ tabId: 12, gameId: 'g1' }]);
		expect(rememberedGames()).toEqual([['g1', espn]]);
	});

	test('does not hand a game back to a tab the fan closed while it waited', async () => {
		await watchTwoGamesWithStandby([nba('g1'), nba('g2')]);
		quitBrowser([{ id: 12, url: espn }, { id: 13, url: max }]);
		refused = [nbaLeague];
		await startWorker([nba('g1'), nba('g2')], evening + 60 * 60 * 1000);
		openTabs = openTabs.filter(tab => tab.id !== 13);
		onRemovedHandler(13, { isWindowClosing: false });
		refused = [];
		await nextPolls();
		expect(sessionStore.tabRegistry).toEqual([{ tabId: 12, gameId: 'g1' }]);
		expect((await send({ type: 'GET_STATE' }) as BackgroundState).missingTabs.map(tab => tab.gameId)).toEqual([undefined]);
	});
});

describe('a TV channel tab through a restart', () => {
	test.each([['on', true], ['off', false]])('comes back on the next game with default finals and upcoming games %s', async (_label, showUpcomingGames) => {
		const early = nba('g1', { tvNetworks: ['ESPN'], startTime: '2026-12-20T18:00:00Z' });
		const late = nba('late', { tvNetworks: ['ESPN'], startTime: '2026-12-20T20:30:00Z' });
		await watchTwoGamesWithStandby([early, nba('g2')], { showUpcomingGames, keepFinalGames: false });
		quitBrowser([{ id: 12, url: espn }, { id: 13, url: max }]);
		await startWorker([{ ...early, status: 'post' }, late, nba('g2')], evening + 60 * 60 * 1000);
		expect(sessionStore.tabRegistry).toEqual([{ tabId: 12, gameId: 'late' }, { tabId: 13, gameId: 'g2' }]);
	});
});

describe('a tab in a private window', () => {
	test('works for the session, and is never written to disk or offered again', async () => {
		await watchTwoGamesWithStandby([nba('g1'), nba('g2')]);
		openTabs = openTabs.map(tab => ({ ...tab, incognito: tab.id === 3 || tab.id === 4 }));
		await send({ type: 'UPDATE_REGISTRY', tabRegistry: [{ tabId: 2, gameId: 'g1' }] });
		await send({ type: 'UPDATE_REGISTRY', tabRegistry: [{ tabId: 2, gameId: 'g1' }, { tabId: 3, gameId: 'g2' }] });
		await nextPolls(20_000);
		expect(sessionStore.tabRegistry).toEqual([{ tabId: 2, gameId: 'g1' }, { tabId: 3, gameId: 'g2' }]);
		expect(rememberedGames()).toEqual([['g1', espn]]);
		expect(memory().standby).toBeNull();
		expect(JSON.stringify(localStore.tabMemory)).not.toContain(max);

		quitBrowser([{ id: 12, url: espn }]);
		await startWorker([nba('g1'), nba('g2')], evening + 60 * 60 * 1000);
		expect((await send({ type: 'GET_STATE' }) as BackgroundState).missingTabs).toEqual([]);
	});

	test('leaves no trace in the teams you watch', async () => {
		await watchTwoGamesWithStandby([nba('g1'), nba('g2'), nba('g3')]);
		openTabs = openTabs.map(tab => ({ ...tab, incognito: tab.id === 5 }));
		const watched = () => JSON.stringify(localStore.watchedTeamGames);
		expect(watched()).toContain('g1-h');
		await send({ type: 'UPDATE_REGISTRY', tabRegistry: [{ tabId: 2, gameId: 'g1' }, { tabId: 5, gameId: 'g3' }] });
		expect(watched()).not.toContain('g3-h');

		await send({ type: 'UPDATE_REGISTRY', tabRegistry: [{ tabId: 2, gameId: 'g1' }, { tabId: 3, gameId: 'g3' }] });
		expect(watched()).toContain('g3-h');
	});
});

describe('the offer to reopen tabs', () => {
	const missOneGameAndStandby = async () => {
		await watchTwoGamesWithStandby([nba('g1'), nba('g2')]);
		quitBrowser([{ id: 12, url: espn }]);
		await startWorker([nba('g1'), nba('g2')], evening + 60 * 60 * 1000);
	};

	test('survives a tab opening, and a click, while the worker is still starting', async () => {
		await missOneGameAndStandby();
		let answer = () => {};
		answersLate = new Promise(resolve => { answer = resolve; });
		await startWorker([nba('g1'), nba('g2')], evening + 61 * 60 * 1000);
		onCreatedHandler({ id: 90, url: 'https://news.example/' });
		await drain();
		const reopened = send({ type: 'REOPEN_MISSING_TABS' });
		await drain();
		answer();
		await drain(40);
		await reopened;
		expect(tabsCreate.mock.calls.map(([{ url }]) => url)).toEqual([nbc, max]);
	});

	test('drops the Standby Stream once the fan picks another', async () => {
		await missOneGameAndStandby();
		openTabs.push({ id: 30, url: 'https://highlights.example/' });
		await send({ type: 'SET_STANDBY_STREAM_TAB', tabId: 30 });
		expect((await send({ type: 'GET_STATE' }) as BackgroundState).missingTabs).toEqual([{ url: max, gameId: 'g2' }]);
		expect(sessionStore.missingTabs).toEqual([{ url: max, gameId: 'g2' }]);
	});
});

describe('channel tabs while our sources are slow or refusing', () => {
	const network = { tvNetworks: ['ESPN'] };
	const early = nba('g1', { ...network, startTime: '2026-12-20T18:00:00Z' });
	const late = nba('late', { ...network, startTime: '2026-12-20T20:30:00Z' });

	test('asks for the guide slate again only after its retry hold', async () => {
		const wideRequests = () => sidelineFetch.mock.calls.filter(([, options]) => options.includeUpcoming === true).length;
		await watchTwoGamesWithStandby([nba('g1', { ...network, period: 4, clockSeconds: 200, startTime: '2026-12-20T18:00:00Z' }), nba('g2')], { showUpcomingGames: false, notificationsEnabled: true });
		const answer = sidelineFetch.getMockImplementation()!;
		sidelineFetch.mockImplementation((leagues: LeagueId[], options: { includeUpcoming: boolean }) => (
			options.includeUpcoming ? Promise.reject(new Error('refused')) : answer(leagues, options)
		));
		await nextPolls(11 * 60 * 1000);
		const before = wideRequests();
		await nextPolls(4 * 60 * 1000);
		expect(wideRequests() - before).toBeGreaterThan(0);
		expect(wideRequests() - before).toBeLessThanOrEqual(4);
	});

	test('does not overwrite a tab the fan moves to another game while the channel looks for its next one', async () => {
		await watchTwoGamesWithStandby([early, nba('g2'), nba('g3')], { showUpcomingGames: false });
		await nextPolls(11 * 60 * 1000);
		slateNow = [{ ...early, status: 'post' }, late, nba('g2'), nba('g3')];
		const answer = sidelineFetch.getMockImplementation()!;
		let release = () => {};
		const held = new Promise<void>(resolve => { release = resolve; });
		const asked = jest.fn();
		sidelineFetch.mockImplementation(async (leagues: LeagueId[], options: { includeUpcoming: boolean }) => {
			if (options.includeUpcoming) {
				asked();
				await held;
			}
			return answer(leagues, options);
		});
		for (let waited = 0; asked.mock.calls.length === 0 && waited < 120; waited += 5) await nextPolls(5_000);
		expect(asked).toHaveBeenCalled();
		await send({ type: 'UPDATE_REGISTRY', tabRegistry: [{ tabId: 2, gameId: 'g3' }, { tabId: 3, gameId: 'g2' }] });
		release();
		await drain(40);
		expect(sessionStore.tabRegistry).toEqual([{ tabId: 2, gameId: 'g3' }, { tabId: 3, gameId: 'g2' }]);
	});
});
