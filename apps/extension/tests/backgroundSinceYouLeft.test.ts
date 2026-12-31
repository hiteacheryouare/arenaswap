import { createDefaultUserPreferences, normalizeUserPreferences } from '@arenaswap/core/constants';
import type { BackgroundState, Game, LeagueId, TabRegistration, UserPreferences } from '@arenaswap/core/types';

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
	fetchSummary: jest.fn(),
}));

const flushPromises = () => new Promise<void>(r => setImmediate(r));
const drain = async (rounds = 16) => {
	for (let i = 0; i < rounds; i++) await flushPromises();
};

const bootAt = 1_000_000;
const registry: TabRegistration[] = [{ gameId: 'left', tabId: 2 }, { gameId: 'thriller', tabId: 3 }, { gameId: 'fresh', tabId: 4 }];

let activeTabId = 2;
let tabsUpdate: jest.Mock;
let notify: jest.Mock;
let runtimeSend: jest.Mock;
let summaryFetch: jest.Mock;
let onActivatedHandler!: (info: { tabId: number }) => unknown;
let onMessageHandler!: (msg: unknown) => unknown;

const hockey = (id: string, home: number, away: number, period: number, clockSeconds: number, status: Game['status'] = 'in'): Game => ({
	id,
	league: 'nhl' as LeagueId,
	sportType: 'hockey',
	status,
	homeTeam: { id: `${id}-h`, name: 'Home', abbreviation: 'HOM', score: home },
	awayTeam: { id: `${id}-a`, name: 'Away', abbreviation: 'AWY', score: away },
	period,
	clockSeconds,
});

const goal = (game: string, side: 'h' | 'a', home: number, away: number, period: number, elapsed: string, scorer: string) => ({
	scoringPlay: true,
	homeScore: home,
	awayScore: away,
	team: { id: `${game}-${side}` },
	period: { number: period },
	clock: { displayValue: elapsed },
	participants: [{ type: 'scorer', athlete: { shortName: `A. ${scorer}` } }],
});

type slate = Game[];
let slateNow: slate = [];

const serve = (games: slate) => {
	slateNow = games;
};

const store = (initial: Record<string, unknown>) => ({
	get: jest.fn().mockImplementation((request: unknown) => {
		if (typeof request === 'string') return Promise.resolve(request in initial ? { [request]: initial[request] } : {});
		return Promise.resolve(Object.fromEntries(Object.entries(request as Record<string, unknown>).map(([key, fallback]) => [key, key in initial ? initial[key] : fallback])));
	}),
	set: jest.fn().mockImplementation((patch: Record<string, unknown>) => {
		Object.assign(initial, patch);
		return Promise.resolve();
	}),
});

const startWorker = async (prefs: Partial<UserPreferences>) => {
	jest.resetModules();
	jest.useFakeTimers({ doNotFake: ['setImmediate'] });
	jest.setSystemTime(bootAt);

	activeTabId = 2;
	tabsUpdate = jest.fn().mockImplementation((tabId: number, change: { active?: boolean }) => {
		if (change.active) {
			activeTabId = tabId;
			onActivatedHandler({ tabId });
		}
		return Promise.resolve(undefined);
	});
	notify = jest.fn().mockResolvedValue(undefined);
	runtimeSend = jest.fn().mockResolvedValue(undefined);

	(globalThis as { defineBackground?: unknown }).defineBackground = (fn: () => void) => fn();
	(globalThis as { browser?: unknown }).browser = {
		storage: {
			onChanged: { addListener: () => {} },
			sync: { ...store({ prefs: normalizeUserPreferences({ ...createDefaultUserPreferences(), ...prefs }) }), onChanged: { addListener: () => {} } },
			session: store({ tabRegistry: registry }),
			local: store({ demoMode: false }),
		},
		runtime: {
			getPlatformInfo: jest.fn().mockResolvedValue({}),
			getManifest: () => ({ manifest_version: 3 }),
			sendMessage: runtimeSend,
			onStartup: { addListener: () => {} },
			onMessage: { addListener: (h: (msg: unknown) => unknown) => { onMessageHandler = h; } },
		},
		tabs: {
			query: jest.fn().mockImplementation((query: { active?: boolean }) => Promise.resolve(query.active ? [{ id: activeTabId }] : [1, 2, 3, 4].map(id => ({ id, windowId: 1 })))),
			update: tabsUpdate,
			create: jest.fn().mockResolvedValue(undefined),
			remove: jest.fn().mockResolvedValue(undefined),
			onActivated: { addListener: (h: typeof onActivatedHandler) => { onActivatedHandler = h; } },
			onCreated: { addListener: () => {} },
			onRemoved: { addListener: () => {} },
			onUpdated: { addListener: () => {} },
		},
		windows: {
			update: jest.fn().mockResolvedValue(undefined),
			get: jest.fn().mockResolvedValue({ id: 1, state: 'normal' }),
			getLastFocused: jest.fn().mockResolvedValue({ id: 1, state: 'normal' }),
		},
		commands: { onCommand: { addListener: () => {} } },
		alarms: { create: jest.fn(), clear: jest.fn(), onAlarm: { addListener: () => {} } },
		notifications: { onClicked: { addListener: jest.fn() }, create: notify, clear: jest.fn().mockResolvedValue(true) },
		i18n: { getUILanguage: () => 'en' },
	};

	const sideline = require('@arenaswap/sideline') as { fetchGamesWithLeagueLogos: jest.Mock; fetchSummary: jest.Mock };
	sideline.fetchGamesWithLeagueLogos.mockImplementation(() => Promise.resolve({ games: slateNow, leagueLogos: {}, shedLeagues: [] }));
	summaryFetch = sideline.fetchSummary;
	summaryFetch.mockReset();
	summaryFetch.mockResolvedValue({ plays: [
		goal('left', 'h', 1, 0, 1, '6:00', 'Early'),
		goal('left', 'a', 1, 1, 2, '2:00', 'Leveler'),
		goal('left', 'a', 1, 2, 2, '5:00', 'Smith'),
		goal('left', 'h', 2, 2, 3, '1:10', 'Jones'),
	] });

	require('../entrypoints/background');
	await drain();
};

const advance = async (ms: number) => {
	for (let elapsed = 0; elapsed < ms; elapsed += 1_000) {
		jest.advanceTimersByTime(1_000);
		await drain(4);
	}
	await drain(40);
};

const lastMessage = (): string => notify.mock.calls.at(-1)?.[1].message;
const lastBroadcast = (): BackgroundState | undefined => runtimeSend.mock.calls.map(([msg]) => msg).filter(msg => msg.type === 'SCORES_UPDATED').at(-1);

const watching: Partial<UserPreferences> = {
	enabled: true,
	enabledLeagues: ['nhl' as LeagueId],
	sensitivity: 7,
	cooldownSeconds: 0,
	switchDelaySeconds: 0,
	notificationsEnabled: true,
	sinceYouLeft: true,
};

const leaveForTheThriller = async (prefs: Partial<UserPreferences>) => {
	serve([hockey('left', 1, 1, 2, 900), hockey('thriller', 3, 3, 3, 60), hockey('fresh', 4, 0, 3, 900)]);
	await startWorker(prefs);
	await advance(30_000);
	expect(activeTabId).toBe(3);
};

const comeBackWhenItEnds = async (to: Game) => {
	serve([to, hockey('thriller', 4, 3, 3, 0, 'post'), hockey('fresh', 4, 0, 3, 600)]);
	await advance(60_000);
};

afterEach(() => {
	jest.useRealTimers();
});

describe('since you left, in the worker', () => {
	test('lists the goals scored while you were away when it switches you back', async () => {
		await leaveForTheThriller(watching);
		await comeBackWhenItEnds(hockey('left', 2, 2, 3, 1000));

		expect(activeTabId).toBe(2);
		expect(lastMessage()).toMatch(/Smith.*P2 15:00.*Jones.*P3 18:50/s);
		expect(lastMessage()).not.toMatch(/Leveler|Early/);
		expect(lastBroadcast()?.catchUp).toMatchObject({ gameId: 'left', from: { home: 1, away: 1 }, to: { home: 2, away: 2 } });
	});

	const clickTab = async (tabId: number) => {
		activeTabId = tabId;
		onActivatedHandler({ tabId });
		await drain();
	};

	test('leaves out the goals you watched after going back to the game yourself', async () => {
		await leaveForTheThriller({ ...watching, cooldownSeconds: 600 });
		await clickTab(2);
		serve([hockey('left', 2, 2, 3, 1000), hockey('thriller', 3, 3, 3, 50), hockey('fresh', 4, 0, 3, 900)]);
		await advance(60_000);
		await clickTab(1);
		serve([hockey('left', 2, 2, 3, 900), hockey('thriller', 4, 3, 3, 0, 'post'), hockey('fresh', 4, 0, 3, 600)]);
		await advance(11 * 60_000);

		expect(activeTabId).toBe(2);
		expect(lastMessage()).not.toMatch(/Since you left|Smith|Jones/);
	});

	test('catches you up on a game you left yourself', async () => {
		serve([hockey('left', 1, 1, 3, 900), hockey('thriller', 1, 0, 1, 900)]);
		await startWorker(watching);
		await advance(20_000);
		await clickTab(1);
		serve([hockey('left', 2, 2, 3, 60), hockey('thriller', 1, 0, 1, 800)]);
		await advance(60_000);

		expect(activeTabId).toBe(2);
		expect(lastMessage()).toMatch(/Smith.*Jones/s);
	});

	test('clears the detail list once you have opened it', async () => {
		await leaveForTheThriller(watching);
		await comeBackWhenItEnds(hockey('left', 2, 2, 3, 1000));
		expect(lastBroadcast()?.catchUp?.gameId).toBe('left');

		await onMessageHandler({ type: 'CATCH_UP_SEEN', gameId: 'left' });
		await advance(16_000);
		expect(lastBroadcast()?.catchUp).toBeNull();
	});

	test('says nothing new when nothing was scored while you were away', async () => {
		await leaveForTheThriller(watching);
		await comeBackWhenItEnds(hockey('left', 1, 1, 3, 1000));

		expect(activeTabId).toBe(2);
		expect(lastMessage()).not.toMatch(/Since you left/);
		expect(lastBroadcast()?.catchUp).toBeNull();
	});

	test('stays out of the way for anyone who left it off', async () => {
		await leaveForTheThriller({ ...watching, sinceYouLeft: false });
		await comeBackWhenItEnds(hockey('left', 2, 2, 3, 1000));

		expect(activeTabId).toBe(2);
		expect(lastMessage()).not.toMatch(/Since you left|Smith/);
		expect(summaryFetch).not.toHaveBeenCalled();
	});
});
