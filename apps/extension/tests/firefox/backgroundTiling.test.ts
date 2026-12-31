import { createDefaultUserPreferences, normalizeUserPreferences, pollIntervalMs } from '@arenaswap/core/constants';
import type { Game, LeagueId, MultiviewLineup, TabRegistration, UserPreferences } from '@arenaswap/core/types';
import { bossCommandName } from '../../utils/bossMode';
import { multiviewSoloGraceMs } from '../../utils/multiview';
import { multiviewTilesKey, tileCloseGraceMs } from '../../utils/multiviewTiling';
import type { tileRect, tilesRecord } from '../../utils/multiviewTilingLogic';

jest.mock('@porkyproductions/hat', () => ({
	randomInRange: jest.fn().mockImplementation((_min: number, max: number) => max),
}));

jest.mock('@arenaswap/sideline', () => ({
	...jest.requireActual('@arenaswap/sideline'),
	fetchGamesWithLeagueLogos: jest.fn(),
	fetchNextScheduledStart: jest.fn().mockResolvedValue(null),
	fetchWinProbability: jest.fn().mockResolvedValue([]),
	fetchTeamMonoLogos: jest.fn().mockResolvedValue({}),
	fetchCompetitionSituation: jest.fn().mockResolvedValue({}),
	fetchLeagueStandings: jest.fn().mockResolvedValue({}),
}));

const flushPromises = () => new Promise<void>(r => setImmediate(r));
const drain = async (rounds = 24) => {
	for (let i = 0; i < rounds; i++) await flushPromises();
};

const multiviewPage = 'moz-extension://x/multiview.html';
const screen: tileRect = { left: 0, top: 25, width: 1440, height: 875 };

interface fakeWindow {
	id: number;
	type: 'normal' | 'popup';
	tabs: number[];
	active?: number;
	rect: tileRect;
}

type listener = (...args: never[]) => unknown;

class fakeFirefox {
	windows = new Map<number, fakeWindow>();
	urls = new Map<number, string>();
	muted = new Map<number, boolean>();
	pinned = new Set<number>();
	incognito = new Set<number>();
	focused: number[] = [];
	created: { tabId: number; windowId: number; type: string }[] = [];
	listeners = new Map<string, listener[]>();
	private nextTabId = 50;
	private nextWindowId = 100;

	constructor(layout: { id: number; type?: 'normal' | 'popup'; tabs: Record<number, string> }[]) {
		for (const { id, type = 'normal', tabs } of layout) {
			const ids = Object.keys(tabs).map(Number);
			this.windows.set(id, { id, type, tabs: ids, active: ids[0], rect: screen });
			for (const tabId of ids) this.urls.set(tabId, tabs[tabId]!);
			this.focused.push(id);
		}
	}

	on = (event: string) => ({ addListener: (fn: listener) => { this.listeners.set(event, [...this.listeners.get(event) ?? [], fn]); } });

	fire = (event: string, ...args: unknown[]) => {
		for (const fn of this.listeners.get(event) ?? []) (fn as (...all: unknown[]) => unknown)(...args);
	};

	windowOf = (tabId: number) => [...this.windows.values()].find(window => window.tabs.includes(tabId));

	focusedWindow = () => this.windows.get(this.focused.at(-1)!);

	popups = () => [...this.windows.values()].filter(window => window.type === 'popup');

	tabsIn = (windowId: number) => this.windows.get(windowId)?.tabs ?? [];

	private focus = (windowId: number) => {
		if (this.focused.at(-1) === windowId) return;
		this.focused = [...this.focused.filter(id => id !== windowId), windowId];
		queueMicrotask(() => this.fire('windows.onFocusChanged', windowId));
	};

	private take = (tabId: number) => {
		const from = this.windowOf(tabId);
		if (!from) throw new Error(`Invalid tab ID: ${tabId}`);
		from.tabs = from.tabs.filter(other => other !== tabId);
		if (from.active === tabId) from.active = from.tabs[0];
		if (from.tabs.length === 0) {
			this.windows.delete(from.id);
			this.focused = this.focused.filter(id => id !== from.id);
		}
	};

	private place = (tabId: number, windowId: number, index: number) => {
		const window = this.windows.get(windowId);
		if (!window) throw new Error(`Invalid window ID: ${windowId}`);
		window.tabs.splice(index < 0 ? window.tabs.length : Math.min(index, window.tabs.length), 0, tabId);
		window.active ??= tabId;
	};

	private tabInfo = (tabId: number) => {
		const window = this.windowOf(tabId);
		if (!window) throw new Error(`Invalid tab ID: ${tabId}`);
		return { id: tabId, windowId: window.id, index: window.tabs.indexOf(tabId), url: this.urls.get(tabId), pinned: this.pinned.has(tabId), incognito: this.incognito.has(tabId), active: window.active === tabId, mutedInfo: { muted: this.muted.get(tabId) ?? false } };
	};

	private windowInfo = (window: fakeWindow, populate = false) => ({
		id: window.id,
		type: window.type,
		state: 'normal',
		focused: this.focused.at(-1) === window.id,
		...window.rect,
		...(populate ? { tabs: window.tabs.map(this.tabInfo) } : {}),
	});

	closeWindow = (windowId: number) => {
		const window = this.windows.get(windowId)!;
		this.windows.delete(windowId);
		this.focused = this.focused.filter(id => id !== windowId);
		for (const tabId of window.tabs) this.fire('tabs.onRemoved', tabId, { windowId, isWindowClosing: true });
	};

	clickWindow = (windowId: number) => this.focus(windowId);

	api = () => ({
		tabs: {
			query: jest.fn(async (query: { active?: boolean; pinned?: boolean; windowId?: number }) => {
				if (query.active) {
					const window = this.focusedWindow();
					return window?.active === undefined ? [] : [this.tabInfo(window.active)];
				}
				return [...this.windows.values()].flatMap(window => window.tabs.map(this.tabInfo))
					.filter(tab => (query.windowId === undefined || tab.windowId === query.windowId) && (query.pinned === undefined || tab.pinned === query.pinned));
			}),
			get: jest.fn(async (tabId: number) => this.tabInfo(tabId)),
			update: jest.fn(async (tabId: number, patch: { active?: boolean; muted?: boolean; pinned?: boolean }) => {
				const window = this.windowOf(tabId);
				if (!window) throw new Error(`Invalid tab ID: ${tabId}`);
				if ('muted' in patch) this.muted.set(tabId, Boolean(patch.muted));
				if (patch.pinned) {
					window.tabs = window.tabs.filter(other => other !== tabId);
					window.tabs.splice(window.tabs.filter(other => this.pinned.has(other)).length, 0, tabId);
					this.pinned.add(tabId);
				}
				if (patch.active && window.active !== tabId) {
					window.active = tabId;
					queueMicrotask(() => this.fire('tabs.onActivated', { tabId, windowId: window.id }));
				}
				return this.tabInfo(tabId);
			}),
			create: jest.fn(async ({ url, windowId, index, active = true }: { url?: string; windowId?: number; index?: number; active?: boolean }) => {
				const tabId = this.nextTabId++;
				const target = windowId ?? this.focused.toReversed().find(id => this.windows.get(id)?.type === 'normal')!;
				this.urls.set(tabId, url ?? 'about:newtab');
				this.place(tabId, target, index ?? -1);
				if (active) this.windows.get(target)!.active = tabId;
				return this.tabInfo(tabId);
			}),
			remove: jest.fn(async (tabId: number) => {
				const window = this.windowOf(tabId);
				if (!window) throw new Error(`Invalid tab ID: ${tabId}`);
				this.take(tabId);
				queueMicrotask(() => this.fire('tabs.onRemoved', tabId, { windowId: window.id, isWindowClosing: false }));
			}),
			move: jest.fn(async (tabIds: number | number[], { windowId, index }: { windowId: number; index: number }) => {
				[tabIds].flat().forEach((tabId, offset) => {
					const pinnedCount = this.tabsIn(windowId).filter(other => this.pinned.has(other)).length;
					const at = index < 0 ? Infinity : index + offset;
					if (this.pinned.has(tabId) ? at > pinnedCount : at < pinnedCount) return;
					if (this.windowOf(tabId)?.id !== windowId) this.pinned.delete(tabId);
					this.take(tabId);
					this.place(tabId, windowId, index < 0 ? -1 : index + offset);
				});
			}),
			onActivated: this.on('tabs.onActivated'),
			onCreated: this.on('tabs.onCreated'),
			onRemoved: this.on('tabs.onRemoved'),
			onUpdated: this.on('tabs.onUpdated'),
		},
		windows: {
			WINDOW_ID_NONE: -1,
			create: jest.fn(async ({ tabId, type = 'normal', left, top, width, height }: { tabId?: number; type?: 'normal' | 'popup' } & Partial<tileRect>) => {
				const id = this.nextWindowId++;
				if (tabId !== undefined) this.take(tabId);
				if (tabId !== undefined) this.pinned.delete(tabId);
				this.windows.set(id, { id, type, tabs: tabId === undefined ? [] : [tabId], active: tabId, rect: { left: left ?? 0, top: top ?? 0, width: width ?? 800, height: height ?? 600 } });
				if (tabId !== undefined) this.created.push({ tabId, windowId: id, type });
				this.focus(id);
				if (tabId !== undefined) queueMicrotask(() => this.fire('tabs.onActivated', { tabId, windowId: id }));
				return this.windowInfo(this.windows.get(id)!);
			}),
			update: jest.fn(async (windowId: number, patch: Partial<tileRect> & { focused?: boolean }) => {
				const window = this.windows.get(windowId);
				if (!window) throw new Error(`Invalid window ID: ${windowId}`);
				const { focused, ...rect } = patch;
				window.rect = { ...window.rect, ...rect };
				if (focused) this.focus(windowId);
				return this.windowInfo(window);
			}),
			get: jest.fn(async (windowId: number) => {
				const window = this.windows.get(windowId);
				if (!window) throw new Error(`Invalid window ID: ${windowId}`);
				return this.windowInfo(window);
			}),
			getLastFocused: jest.fn(async () => {
				const id = this.focused.at(-1);
				if (id === undefined) throw new Error('No window');
				return this.windowInfo(this.windows.get(id)!);
			}),
			getAll: jest.fn(async ({ populate, windowTypes }: { populate?: boolean; windowTypes?: string[] } = {}) => (
				[...this.windows.values()].filter(window => !windowTypes || windowTypes.includes(window.type)).map(window => this.windowInfo(window, populate))
			)),
			onFocusChanged: this.on('windows.onFocusChanged'),
		},
	});
}

const storageArea = (store: Record<string, unknown>) => ({
	get: jest.fn().mockImplementation((request: Record<string, unknown>) => (
		Promise.resolve(Object.fromEntries(Object.entries(request).map(([key, fallback]) => [key, key in store ? store[key] : fallback])))
	)),
	set: jest.fn().mockImplementation((patch: Record<string, unknown>) => {
		Object.assign(store, JSON.parse(JSON.stringify(patch)));
		return Promise.resolve();
	}),
});

const mkGame = (id: string, home: number, away: number, clockSeconds: number): Game => ({
	id,
	league: 'nba' as LeagueId,
	sportType: 'basketball',
	status: 'in',
	homeTeam: { id: `${id}-h`, name: 'Home', abbreviation: 'HOM', score: home },
	awayTeam: { id: `${id}-a`, name: 'Away', abbreviation: 'AWY', score: away },
	period: 4,
	clockSeconds,
});

const thriller = (id: string) => mkGame(id, 100, 100, 20);
const runaway = (id: string) => mkGame(id, 120, 90, 300);

const multiviewPrefs: Partial<UserPreferences> = {
	enabled: true,
	enabledLeagues: ['nba' as LeagueId],
	sensitivity: 7,
	cooldownSeconds: 0,
	switchDelaySeconds: 0,
	notificationsEnabled: false,
	multiviewEnabled: true,
	multiviewThreshold: 65,
};

const gameUrl = (tabId: number) => `https://stream.example/${tabId}`;

let firefox: fakeFirefox;
let api: ReturnType<fakeFirefox['api']>;
let localStore: Record<string, unknown>;
let sessionStore: Record<string, unknown>;
let fetchMock: jest.Mock;
let sendRuntime: jest.Mock;
let onMessage!: (msg: unknown, sender: unknown) => unknown;
let onCommand!: (command: string) => unknown;

const startWorker = async ({ browser, games, session, local, prefs = multiviewPrefs }: {
	browser: fakeFirefox;
	games: Game[];
	session: Record<string, unknown>;
	local?: Record<string, unknown>;
	prefs?: Partial<UserPreferences>;
}) => {
	jest.resetModules();
	jest.useFakeTimers({ doNotFake: ['setImmediate', 'queueMicrotask'] });
	jest.setSystemTime(1_000_000);
	firefox = browser;
	api = browser.api();
	localStore = { demoMode: false, ...local };
	sessionStore = session;
	sendRuntime = jest.fn().mockResolvedValue(undefined);
	const syncStore = { prefs: normalizeUserPreferences({ ...createDefaultUserPreferences(), ...prefs }) };

	(globalThis as { defineBackground?: unknown }).defineBackground = (fn: () => void) => fn();
	(globalThis as { browser?: unknown }).browser = {
		storage: {
			onChanged: { addListener: () => {} },
			sync: { ...storageArea(syncStore), onChanged: { addListener: () => {} } },
			session: storageArea(session),
			local: storageArea(localStore),
		},
		runtime: {
			getPlatformInfo: jest.fn().mockResolvedValue({}),
			getManifest: () => ({ permissions: ['tabs', 'storage', 'scripting'] }),
			getURL: (path: string) => `moz-extension://x${path}`,
			sendMessage: sendRuntime,
			onStartup: { addListener: () => {} },
			onMessage: { addListener: (fn: typeof onMessage) => { onMessage = fn; } },
		},
		permissions: { contains: jest.fn().mockResolvedValue(true) },
		scripting: {
			getRegisteredContentScripts: jest.fn().mockResolvedValue([]),
			registerContentScripts: jest.fn().mockResolvedValue(undefined),
			unregisterContentScripts: jest.fn().mockResolvedValue(undefined),
		},
		...api,
		commands: { onCommand: { addListener: (fn: typeof onCommand) => { onCommand = fn; } } },
		alarms: { create: jest.fn(), clear: jest.fn(), onAlarm: { addListener: () => {} } },
		notifications: { onClicked: { addListener: jest.fn() }, create: jest.fn().mockResolvedValue(undefined), clear: jest.fn().mockResolvedValue(undefined) },
		i18n: { getUILanguage: () => 'en-US' },
	};

	fetchMock = (require('@arenaswap/sideline') as { fetchGamesWithLeagueLogos: jest.Mock }).fetchGamesWithLeagueLogos;
	fetchMock.mockResolvedValue({ games, leagueLogos: {}, shedLeagues: [] });

	require('../../entrypoints/background');
	await drain();
};

const sendMessage = async (msg: unknown, senderTabId: number): Promise<unknown> => {
	const result = await onMessage(msg, { tab: { id: senderTabId } });
	await drain();
	return result;
};

const poll = async () => {
	jest.advanceTimersByTime(pollIntervalMs + 5_000);
	await drain();
};

const wait = async (ms: number) => {
	await drain();
	jest.advanceTimersByTime(ms);
	await drain();
};

const setGames = (games: Game[]) => fetchMock.mockResolvedValue({ games, leagueLogos: {}, shedLeagues: [] });

const multiviewTabId = 50;
const registry = (entries: [string, number][]): TabRegistration[] => entries.map(([gameId, tabId]) => ({ gameId, tabId }));

const mainWindow = (): fakeFirefox => new fakeFirefox([{ id: 1, tabs: { 1: 'https://news.example/', 2: gameUrl(2), 3: gameUrl(3), 4: gameUrl(4) } }]);

const openMultiview = async (games = [thriller('g2'), thriller('g3')], prefs?: Partial<UserPreferences>, browser = mainWindow()) => {
	await startWorker({ browser, games, session: { tabRegistry: registry([['g2', 2], ['g3', 3], ['g4', 4]]) }, prefs });
	await poll();
	expect(firefox.tabsIn(1)).toContain(multiviewTabId);
	expect(firefox.focusedWindow()?.active).toBe(multiviewTabId);
	return firefox.tabsIn(1).filter(id => id !== multiviewTabId);
};

const tile = async () => {
	const lineup = await sendMessage({ type: 'GET_MULTIVIEW' }, multiviewTabId) as MultiviewLineup;
	await sendMessage({ type: 'MULTIVIEW_TILE' }, multiviewTabId);
	return lineup;
};

const lastLineup = () => sendRuntime.mock.calls.map(([msg]) => msg as { type: string } & MultiviewLineup).filter(msg => msg.type === 'MULTIVIEW_UPDATED').at(-1);

const savedTiles = () => localStore[multiviewTilesKey] as tilesRecord | null | undefined;

afterEach(() => {
	jest.useRealTimers();
});

describe('Firefox Multiview falling back to tiled windows', () => {
	// Quirk: every test boots the whole background worker, and on a cold cache the first one also compiles
	// it under the firefox project's own FIREFOX define, which overran Jest's 5 s default under load.
	jest.setTimeout(30_000);

	test('tells the page which tab feeds each box, then tiles the whole lineup on the ladder when the page asks, featured on top and the only one heard', async () => {
		await openMultiview();
		const lineup = await tile();
		expect(lineup.boxes.map(box => [box.gameId, box.relayTabId])).toEqual([['g2', 2], ['g3', 3]]);
		const featuredTab = lineup.featuredGameId === 'g2' ? 2 : 3;
		const otherTab = featuredTab === 2 ? 3 : 2;

		expect(firefox.created.map(entry => [entry.tabId, entry.type])).toEqual([[otherTab, 'popup'], [featuredTab, 'popup']]);
		expect(firefox.focusedWindow()?.tabs).toEqual([featuredTab]);
		expect(firefox.windowOf(featuredTab)?.rect).toEqual({ left: 0, top: 25, width: 720, height: 875 });
		expect(firefox.windowOf(otherTab)?.rect).toEqual({ left: 720, top: 25, width: 720, height: 875 });
		expect(firefox.tabsIn(1)).toEqual([1, multiviewTabId, 4]);

		expect(firefox.muted.get(featuredTab)).toBe(false);
		expect(firefox.muted.get(otherTab)).toBe(true);
		expect(firefox.muted.get(multiviewTabId)).toBe(true);

		firefox.clickWindow(firefox.windowOf(otherTab)!.id);
		await poll();
		expect(firefox.muted.get(featuredTab)).toBe(false);
		expect(firefox.muted.get(otherTab)).toBe(true);

		expect(lastLineup()?.boxes.every(box => box.relayTabId === undefined)).toBe(true);
		expect((await sendMessage({ type: 'GET_MULTIVIEW' }, multiviewTabId) as MultiviewLineup).boxes.every(box => box.relayTabId === undefined)).toBe(true);
		expect(savedTiles()).toMatchObject({ anchorTabId: multiviewTabId, anchorHome: { windowId: 1, index: 1 } });
		expect(savedTiles()?.tiles.map(current => current.tabId)).toEqual([otherTab, featuredTab]);
	});

	test('ends Multiview and sends every other game home when the user closes a tiled window', async () => {
		const before = await openMultiview();
		await tile();
		firefox.closeWindow(firefox.windowOf(3)!.id);
		await drain();
		expect(firefox.tabsIn(1)).toContain(multiviewTabId);

		await wait(tileCloseGraceMs);
		expect(firefox.tabsIn(1)).toEqual(before.filter(id => id !== 3));
		expect(firefox.popups()).toEqual([]);
		expect(savedTiles()).toBeNull();
	});

	test('leaves a quit alone, then gathers the windows Firefox brought back once it restarts', async () => {
		await openMultiview();
		await tile();
		const record = structuredClone(savedTiles());
		const createdBefore = api.windows.create.mock.calls.length;

		for (const window of firefox.popups()) firefox.closeWindow(window.id);
		await wait(tileCloseGraceMs / 2);
		firefox.closeWindow(1);
		await wait(tileCloseGraceMs * 0.75);
		expect(api.windows.create.mock.calls.length).toBe(createdBefore);
		expect(api.tabs.move).not.toHaveBeenCalled();
		expect(api.tabs.remove).not.toHaveBeenCalled();
		expect(savedTiles()).toEqual(record);

		const restored = new fakeFirefox([
			{ id: 7, tabs: { 70: 'https://news.example/', 71: gameUrl(4), 72: multiviewPage } },
			{ id: 8, type: 'popup', tabs: { 80: gameUrl(2) } },
			{ id: 9, type: 'popup', tabs: { 81: gameUrl(3) } },
		]);
		restored.focused = [7, 8, 9];
		await startWorker({ browser: restored, games: [runaway('g2'), runaway('g3')], session: {}, local: { [multiviewTilesKey]: record } });

		expect(restored.popups()).toEqual([]);
		expect(restored.tabsIn(7)).toEqual(expect.arrayContaining([70, 71, 80, 81]));
		expect(savedTiles()).toBeNull();
	});

	test('puts the games back and opens the decoy when the boss button is pressed', async () => {
		const before = await openMultiview();
		await tile();

		onCommand(bossCommandName);
		await drain();
		expect(firefox.popups()).toEqual([]);
		expect(firefox.tabsIn(1).filter(id => before.includes(id))).toEqual(before);
		expect(api.tabs.create).toHaveBeenLastCalledWith({});
		expect(savedTiles()).toBeNull();
	});

	test('sends the tiles home before switching to the game left standing', async () => {
		const before = await openMultiview();
		await tile();

		setGames([thriller('g2'), runaway('g3')]);
		await poll();
		expect(firefox.popups()).toHaveLength(1);
		const ended = () => api.tabs.remove.mock.calls.some(([tabId]) => tabId === multiviewTabId);
		for (let waited = 0; !ended() && waited <= multiviewSoloGraceMs; waited += pollIntervalMs) await poll();
		expect(firefox.popups()).toEqual([]);
		expect(firefox.tabsIn(1)).toEqual(before);
		expect(firefox.focusedWindow()?.id).toBe(1);
		expect(firefox.focusedWindow()?.active).toBe(2);
		expect(api.tabs.remove).toHaveBeenCalledWith(multiviewTabId);
	});

	test('brings the tiles back up over the Multiview window when the user clicks it, and leaves them be for any other window', async () => {
		await openMultiview();
		const lineup = await tile();
		const featuredTab = lineup.featuredGameId === 'g2' ? 2 : 3;
		const opened = firefox.created.length;

		firefox.clickWindow(1);
		await drain();
		expect(firefox.created.length).toBe(opened + 2);
		expect(firefox.focusedWindow()?.tabs).toEqual([featuredTab]);
		await drain();
		expect(firefox.created.length).toBe(opened + 2);

		const other = await api.windows.create({});
		await api.tabs.move(1, { windowId: other.id, index: 0 });
		await drain();
		expect(firefox.created.length).toBe(opened + 2);
	});

	test('holds a game that joins while the user is away until they come back to Multiview', async () => {
		await openMultiview([thriller('g2'), thriller('g3'), runaway('g4')], { ...multiviewPrefs, cooldownSeconds: 600 });
		await tile();
		await api.tabs.update(1, { active: true });
		await api.windows.update(1, { focused: true });
		await drain();
		const opened = firefox.created.length;

		setGames([thriller('g2'), thriller('g3'), thriller('g4')]);
		await poll();
		expect((sessionStore[multiviewTilesKey] as tilesRecord).wanted.map(target => target.gameId)).toEqual(expect.arrayContaining(['g2', 'g3', 'g4']));
		expect(firefox.created.length).toBe(opened);
		expect(firefox.tabsIn(1)).toContain(4);

		await api.tabs.update(multiviewTabId, { active: true });
		await drain();
		expect(firefox.created.slice(opened).map(entry => entry.tabId)).toEqual(expect.arrayContaining([2, 3, 4]));
		expect(firefox.popups()).toHaveLength(3);
	});

	test('opens no windows over the decoy when the page asks to tile after the boss button', async () => {
		await openMultiview();
		onCommand(bossCommandName);
		await drain();
		await sendMessage({ type: 'MULTIVIEW_TILE' }, multiviewTabId);
		expect(firefox.created).toEqual([]);
		expect(api.tabs.remove).toHaveBeenCalledWith(multiviewTabId);
	});

	test('puts a pinned game back where it was, still pinned', async () => {
		const browser = new fakeFirefox([{ id: 1, tabs: { 2: gameUrl(2), 1: 'https://mail.example/', 3: gameUrl(3), 4: gameUrl(4) } }]);
		browser.windows.get(1)!.tabs = [2, 1, 3, 4];
		browser.pinned = new Set([2, 1]);
		const before = await openMultiview(undefined, undefined, browser);
		await tile();
		expect(browser.pinned.has(2)).toBe(false);

		onCommand(bossCommandName);
		await drain();
		expect(firefox.popups()).toEqual([]);
		expect(firefox.tabsIn(1).filter(id => before.includes(id))).toEqual([2, 1, 3, 4]);
		expect([...browser.pinned].toSorted()).toEqual([1, 2]);
	});

	test('puts a game back beside the tabs you pinned while it was out', async () => {
		const browser = new fakeFirefox([{ id: 1, tabs: { 2: gameUrl(2), 3: gameUrl(3), 4: gameUrl(4), 5: 'https://mail.example/' } }]);
		await openMultiview(undefined, undefined, browser);
		await tile();
		await api.tabs.update(5, { pinned: true });

		onCommand(bossCommandName);
		await drain();
		expect(firefox.popups()).toEqual([]);
		expect(firefox.tabsIn(1).slice(0, 3)).toEqual([5, 2, 3]);
	});

	test('gathers the tiled windows when the last session is restored by hand', async () => {
		await openMultiview();
		await tile();
		const record = structuredClone(savedTiles());

		const home = new fakeFirefox([{ id: 7, tabs: { 70: 'about:home' } }]);
		await startWorker({ browser: home, games: [runaway('g2'), runaway('g3')], session: {}, local: { [multiviewTilesKey]: record } });
		for (const [windowId, tabId, url] of [[8, 80, gameUrl(2)], [9, 81, gameUrl(3)]] as const) {
			home.windows.set(windowId, { id: windowId, type: 'popup', tabs: [tabId], active: tabId, rect: screen });
			home.urls.set(tabId, url);
			firefox.fire('tabs.onUpdated', tabId, { url }, { id: tabId, url });
		}
		await drain();
		expect(home.popups()).toEqual([]);
		expect(home.tabsIn(7)).toEqual([70, 80, 81]);
	});

	test('keeps a private game out of everything it writes to disk, and still puts it back', async () => {
		const browser = mainWindow();
		browser.incognito.add(3);
		const before = await openMultiview(undefined, undefined, browser);
		await tile();
		await wait(2_000);
		expect(firefox.popups()).toHaveLength(2);
		expect(savedTiles()?.tiles.map(current => current.tabId)).toEqual([2]);
		expect(JSON.stringify(localStore)).toContain(gameUrl(2));
		expect(JSON.stringify(localStore)).not.toContain(gameUrl(3));

		await startWorker({ browser, games: [thriller('g2'), thriller('g3')], session: sessionStore, local: localStore });
		onCommand(bossCommandName);
		await drain();
		expect(firefox.popups()).toEqual([]);
		expect(firefox.tabsIn(1).filter(id => before.includes(id))).toEqual(before);
	});
});
