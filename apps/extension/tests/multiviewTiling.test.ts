import type { MultiviewLineup } from '@arenaswap/core/types';
import { createMultiviewTiling, lateTileMs } from '../utils/multiviewTiling';
import type { tilingDeps } from '../utils/multiviewTiling';
import { homeWithEveryTabBack, indexWithTabsOut, planTiles, readTilesRecord, tileRects, wantedTiles, withoutPrivateTiles } from '../utils/multiviewTilingLogic';
import type { strandedTiles, tile, tileRect, tilesRecord } from '../utils/multiviewTilingLogic';

const area: tileRect = { left: 0, top: 25, width: 1440, height: 875 };

const lineupOf = (gameIds: string[], featuredGameId: string | null, solo = false): MultiviewLineup => ({
	boxes: gameIds.map((gameId, index) => ({ gameId, url: `https://example.com/${gameId}`, relayTabId: 10 + index })),
	featuredGameId,
	solo,
	games: [],
});

describe('tileRects', () => {
	it('lays four games out like the Multiview ladder: featured top left, rail on the right', () => {
		const rects = tileRects(['a', 'b', 'c', 'd'], 'b', area);
		expect(rects.get('b')).toEqual({ left: 0, top: 25, width: 1080, height: 875 });
		expect(rects.get('a')).toEqual({ left: 1080, top: 25, width: 360, height: 292 });
		expect(rects.get('c')).toEqual({ left: 1080, top: 317, width: 360, height: 291 });
		expect(rects.get('d')).toEqual({ left: 1080, top: 608, width: 360, height: 292 });
	});

	it('fills the bottom row once the rail is full and leaves no gaps', () => {
		const rects = tileRects(['a', 'b', 'c', 'd', 'e', 'f'], 'a', area);
		expect(rects.get('a')).toEqual({ left: 0, top: 25, width: 960, height: 583 });
		expect([...rects.values()].filter(rect => rect.top + rect.height === 900).map(rect => rect.left)).toEqual([0, 480, 960]);
		const covered = [...rects.values()].reduce((sum, rect) => sum + rect.width * rect.height, 0);
		expect(covered).toBe(area.width * area.height);
	});

	it('splits two games side by side and gives one game the whole area', () => {
		expect([...tileRects(['a', 'b'], 'b', area).values()]).toEqual([
			{ left: 0, top: 25, width: 720, height: 875 },
			{ left: 720, top: 25, width: 720, height: 875 },
		]);
		expect(tileRects(['a'], 'a', area).get('a')).toEqual(area);
	});
});

describe('wantedTiles', () => {
	it('tiles every box with a tab, or only the featured game while Multiview runs solo', () => {
		const lineup = lineupOf(['a', 'b', 'c'], 'b');
		lineup.boxes[2].relayTabId = undefined;
		expect(wantedTiles(lineup)).toEqual([{ gameId: 'a', tabId: 10 }, { gameId: 'b', tabId: 11 }]);
		expect(wantedTiles({ ...lineup, solo: true })).toEqual([{ gameId: 'b', tabId: 11 }]);
		expect(wantedTiles({ ...lineup, featuredGameId: 'gone', solo: true })).toEqual([{ gameId: 'a', tabId: 10 }]);
	});
});

describe('planTiles', () => {
	it('keeps tiles that still match, and moves a game whose tab changed', () => {
		const at = (gameId: string, tabId: number): tile => ({ gameId, tabId, windowId: 100 + tabId, rect: area, home: { windowId: 1, index: 0 } });
		const plan = planTiles([at('a', 1), at('b', 2), at('c', 3)], [{ gameId: 'a', tabId: 1 }, { gameId: 'b', tabId: 9 }, { gameId: 'd', tabId: 4 }]);
		expect(plan.staying.map(current => current.gameId)).toEqual(['a']);
		expect(plan.leaving.map(current => current.gameId)).toEqual(['b', 'c']);
		expect(plan.joining).toEqual([{ gameId: 'b', tabId: 9 }, { gameId: 'd', tabId: 4 }]);
	});
});

describe('tab homes', () => {
	const takeOut = (window: number[], out: tile[], tabId: number) => {
		const index = window.indexOf(tabId);
		window.splice(index, 1);
		out.push({ gameId: String(tabId), tabId, windowId: 0, rect: area, home: homeWithEveryTabBack(1, index, out.map(other => other.home)) });
	};
	const putBack = (window: number[], out: tile[], tabId: number) => {
		const current = out.find(other => other.tabId === tabId)!;
		out.splice(out.indexOf(current), 1);
		window.splice(indexWithTabsOut(current.home, out.map(other => other.home)), 0, tabId);
	};

	it.each([
		[[2, 4, 1], [1, 2, 4]],
		[[4, 2, 1], [4, 1, 2]],
		[[1, 4, 2], [2, 4, 1]],
	])('puts tabs taken out in the order %j back where they were when they return in the order %j', (outOrder, backOrder) => {
		const window = [0, 1, 2, 3, 4, 5];
		const out: tile[] = [];
		for (const tabId of outOrder) takeOut(window, out, tabId);
		for (const tabId of backOrder) putBack(window, out, tabId);
		expect(window).toEqual([0, 1, 2, 3, 4, 5]);
	});
});

describe('readTilesRecord', () => {
	it('drops anything that is not a whole record', () => {
		expect(readTilesRecord(null)).toBeNull();
		expect(readTilesRecord({ anchorTabId: 1, area })).toBeNull();
		const anchorHome = { windowId: 1, index: 2 };
		expect(readTilesRecord({ anchorTabId: 1, anchorHome, area, featuredGameId: 7, wanted: [{ gameId: 'a', tabId: 3 }, { gameId: 'b' }], tiles: [{ gameId: 'a' }, null] }))
			.toEqual({ anchorTabId: 1, anchorHome, area, featuredGameId: null, wanted: [{ gameId: 'a', tabId: 3 }], tiles: [] });
	});
});

describe('withoutPrivateTiles', () => {
	const at = (gameId: string, tabId: number, incognito?: boolean): tile => ({ gameId, tabId, windowId: 100 + tabId, rect: area, home: { windowId: 1, index: 0 }, url: `https://example.com/${gameId}`, incognito });
	const record: tilesRecord = {
		anchorTabId: 99, anchorHome: { windowId: 1, index: 0 }, area, featuredGameId: 'b',
		wanted: [{ gameId: 'a', tabId: 1 }, { gameId: 'b', tabId: 2 }], tiles: [at('a', 1), at('b', 2, true)],
	};

	it('keeps nothing of a private tab, and no record at all when every tile is private', () => {
		expect(withoutPrivateTiles(record)).toEqual({ ...record, featuredGameId: null, wanted: [{ gameId: 'a', tabId: 1 }], tiles: [at('a', 1)] });
		expect(withoutPrivateTiles({ ...record, tiles: [at('b', 2, true)] })).toBeNull();
	});
});

class fakeBrowser {
	windows = new Map<number, { tabs: number[]; rect: tileRect; popup: boolean }>();
	created: { tabId: number; windowId: number }[] = [];
	saved: tilesRecord | null = null;
	stranded: strandedTiles | null = null;
	watched: number | undefined = 99;
	urls = new Map<number, string>();
	private nextWindowId = 100;

	constructor(layout: Record<number, number[]>) {
		for (const [windowId, tabs] of Object.entries(layout)) this.windows.set(Number(windowId), { tabs: [...tabs], rect: area, popup: false });
	}

	windowOf = (tabId: number) => [...this.windows].find(([, window]) => window.tabs.includes(tabId))?.[0];

	private takeTab = (tabId: number) => {
		const windowId = this.windowOf(tabId);
		if (windowId === undefined) throw new Error(`no tab ${tabId}`);
		const window = this.windows.get(windowId)!;
		window.tabs = window.tabs.filter(other => other !== tabId);
		if (window.tabs.length === 0) this.windows.delete(windowId);
	};

	closeTab = (tabId: number) => this.takeTab(tabId);

	urlOf = (tabId: number) => this.urls.get(tabId) ?? `https://example.com/tab/${tabId}`;

	deps = (stored: unknown = null): tilingDeps => ({
		load: async () => stored,
		save: async record => { this.saved = record && structuredClone(record); },
		loadStranded: async () => this.stranded,
		saveStranded: async stranded => { this.stranded = stranded && structuredClone(stranded); },
		placeOf: async tabId => {
			const windowId = this.windowOf(tabId);
			return windowId === undefined ? null : { windowId, index: this.windows.get(windowId)!.tabs.indexOf(tabId), url: this.urlOf(tabId) };
		},
		watchedTabId: async () => this.watched,
		boundsOf: async windowId => this.windows.get(windowId)?.rect ?? null,
		openWindow: async (tabId, rect) => {
			this.takeTab(tabId);
			const windowId = this.nextWindowId++;
			this.windows.set(windowId, { tabs: [tabId], rect, popup: true });
			this.created.push({ tabId, windowId });
			return windowId;
		},
		placeWindow: async (windowId, rect) => { this.windows.get(windowId)!.rect = rect; },
		moveHome: async (tabId, { windowId, index }) => {
			if (this.windowOf(tabId) === undefined) return true;
			const home = this.windows.get(windowId);
			if (!home) return false;
			this.takeTab(tabId);
			home.tabs.splice(index, 0, tabId);
			return true;
		},
		gather: async tabIds => {
			for (const tabId of tabIds) this.takeTab(tabId);
			this.windows.set(this.nextWindowId++, { tabs: tabIds, rect: area, popup: false });
		},
		findTile: async ({ tabId, windowId, url }) => {
			const single = [...this.windows].filter(([, window]) => window.popup && window.tabs.length === 1);
			const same = single.find(([id, window]) => id === windowId && window.tabs[0] === tabId);
			return (same ?? single.find(([, window]) => this.urlOf(window.tabs[0]!) === url))?.[1].tabs[0] ?? null;
		},
	});
}

const popups = (browser: fakeBrowser) => [...browser.windows.values()].filter(window => window.popup);

describe('createMultiviewTiling', () => {
	it('moves every boxed tab into its own window on the ladder, featured last so it opens on top', async () => {
		const browser = new fakeBrowser({ 1: [5, 10, 11, 99, 12] });
		const tiling = createMultiviewTiling(browser.deps());
		expect(await tiling.start(99, lineupOf(['a', 'b', 'c'], 'b'))).toBe(true);

		expect(browser.windows.get(1)!.tabs).toEqual([5, 99]);
		expect(browser.created.map(entry => entry.tabId)).toEqual([10, 12, 11]);
		expect(popups(browser).map(window => [window.tabs[0], window.rect])).toEqual([
			[10, { left: 960, top: 25, width: 480, height: 438 }],
			[12, { left: 960, top: 463, width: 480, height: 437 }],
			[11, { left: 0, top: 25, width: 960, height: 875 }],
		]);
		expect(await tiling.active()).toBe(true);
		expect(await tiling.seenAs(12)).toBe(99);
		expect(await tiling.seenAs(5)).toBeUndefined();
		expect(await tiling.heard(99)).toBe(11);
		expect(await tiling.heard(10)).toBe(11);
		expect(await tiling.heard(5)).toBeUndefined();
		expect(await tiling.start(99, lineupOf(['a'], 'a'))).toBe(false);
	});

	it('re-tiles when the lineup changes and says when the heard tab changed', async () => {
		const browser = new fakeBrowser({ 1: [10, 11, 12, 99] });
		const tiling = createMultiviewTiling(browser.deps());
		await tiling.start(99, lineupOf(['a', 'b'], 'a'));

		expect(await tiling.follow(lineupOf(['a', 'b'], 'a'))).toEqual({ tiled: true, heardChanged: false });
		expect(await tiling.follow(lineupOf(['a', 'b', 'c'], 'c'))).toEqual({ tiled: true, heardChanged: true });
		expect(await tiling.heard(99)).toBe(12);
		expect(browser.windows.get(browser.windowOf(12)!)!.rect).toEqual({ left: 0, top: 25, width: 960, height: 875 });
		expect(browser.windows.get(browser.windowOf(10)!)!.rect).toEqual({ left: 960, top: 25, width: 480, height: 438 });

		await tiling.follow(lineupOf(['a', 'b', 'c'], 'c', true));
		expect(browser.windows.get(1)!.tabs).toEqual([10, 11, 99]);
		expect(popups(browser).map(window => window.tabs)).toEqual([[12]]);
	});

	it('puts every tab back where it was', async () => {
		const browser = new fakeBrowser({ 1: [5, 10, 6, 11, 99], 2: [7, 12] });
		const tiling = createMultiviewTiling(browser.deps());
		await tiling.start(99, lineupOf(['a', 'b', 'c'], 'a'));

		expect(await tiling.release(42)).toBe(false);
		expect(await tiling.release(99)).toBe(true);
		expect(browser.windows.get(1)!.tabs).toEqual([5, 10, 6, 11, 99]);
		expect(browser.windows.get(2)!.tabs).toEqual([7, 12]);
		expect(popups(browser)).toEqual([]);
		expect(browser.saved).toBeNull();
		expect(await tiling.active()).toBe(false);
		expect(await tiling.follow(lineupOf(['a'], 'a'))).toEqual({ tiled: false, heardChanged: false });
	});

	it('still puts the tabs back after the background restarts', async () => {
		const browser = new fakeBrowser({ 1: [10, 11, 99] });
		await createMultiviewTiling(browser.deps()).start(99, lineupOf(['a', 'b'], 'a'));

		const restarted = createMultiviewTiling(browser.deps(browser.saved));
		expect(await restarted.seenAs(11)).toBe(99);
		await restarted.settle(null);
		expect(browser.windows.get(1)!.tabs).toEqual([10, 11, 99]);
		expect(popups(browser)).toEqual([]);
	});

	it('keeps tiling for its own Multiview tab on settle', async () => {
		const browser = new fakeBrowser({ 1: [10, 11, 99] });
		const tiling = createMultiviewTiling(browser.deps());
		await tiling.start(99, lineupOf(['a', 'b'], 'a'));
		await tiling.settle(99);
		expect(await tiling.active()).toBe(true);
	});

	it('forgets a closed tile without moving anything, then sends the rest home', async () => {
		const browser = new fakeBrowser({ 1: [10, 11, 12, 99] });
		const tiling = createMultiviewTiling(browser.deps());
		await tiling.start(99, lineupOf(['a', 'b', 'c'], 'a'));
		browser.closeTab(11);

		expect(await tiling.drop(11)).toBe(true);
		expect(await tiling.drop(11)).toBe(false);
		await tiling.release(99);
		expect(browser.windows.get(1)!.tabs).toEqual([10, 12, 99]);
	});

	it('gathers tabs whose window has closed into a new one', async () => {
		const browser = new fakeBrowser({ 1: [99], 2: [10], 3: [11] });
		const tiling = createMultiviewTiling(browser.deps());
		await tiling.start(99, lineupOf(['a', 'b'], 'a'));
		expect(browser.windows.has(2)).toBe(false);

		await tiling.release(99);
		expect([...browser.windows.values()].map(window => window.tabs)).toEqual([[99], [11, 10]]);
	});

	it('raises the tiles by opening them again, featured last', async () => {
		const browser = new fakeBrowser({ 1: [10, 11, 12, 99] });
		const tiling = createMultiviewTiling(browser.deps());
		expect(await tiling.raise()).toBe(false);
		await tiling.start(99, lineupOf(['a', 'b', 'c'], 'b'));
		browser.created = [];

		expect(await tiling.raise()).toBe(true);
		expect(browser.created.map(entry => entry.tabId)).toEqual([10, 12, 11]);
		expect(popups(browser)).toHaveLength(3);
		expect(browser.saved?.tiles.map(current => current.windowId)).toEqual(browser.created.map(entry => entry.windowId));
	});

	it('raises the tiles only when the user comes back to the Multiview tab itself', async () => {
		const browser = new fakeBrowser({ 1: [10, 11, 99] });
		const tiling = createMultiviewTiling(browser.deps());
		await tiling.start(99, lineupOf(['a', 'b'], 'a'));
		browser.created = [];

		expect(await tiling.raiseFor(10)).toBe(false);
		expect(await tiling.raiseFor(undefined)).toBe(false);
		expect(browser.created).toEqual([]);
		expect(await tiling.raiseFor(99)).toBe(true);
		expect(browser.created.map(entry => entry.tabId)).toEqual([11, 10]);
	});

	it('holds back a joining game while the user is away, and opens it with the rest on the next raise', async () => {
		const browser = new fakeBrowser({ 1: [5, 10, 11, 12, 13, 99] });
		const tiling = createMultiviewTiling(browser.deps());
		await tiling.start(99, lineupOf(['a', 'b'], 'a'));
		browser.watched = 5;
		browser.created = [];

		expect(await tiling.follow(lineupOf(['a', 'c'], 'a'))).toEqual({ tiled: true, heardChanged: false });
		expect(browser.created).toEqual([]);
		expect(browser.windows.get(1)!.tabs).toEqual([5, 11, 12, 13, 99]);
		expect(popups(browser).map(window => window.tabs)).toEqual([[10]]);
		expect(browser.saved?.wanted).toEqual([{ gameId: 'a', tabId: 10 }, { gameId: 'c', tabId: 11 }]);

		expect(await tiling.raise()).toBe(true);
		expect(browser.created.map(entry => entry.tabId)).toEqual([11, 10]);
		expect(browser.windows.get(1)!.tabs).toEqual([5, 12, 13, 99]);

		browser.watched = 11;
		browser.created = [];
		await tiling.follow(lineupOf(['a', 'c', 'd'], 'a'));
		expect(browser.created.map(entry => entry.tabId)).toEqual([12]);
	});

	it('sends tabs home to the right place after the Multiview tab between them has closed', async () => {
		const browser = new fakeBrowser({ 1: [5, 99, 10, 6, 11] });
		const tiling = createMultiviewTiling(browser.deps());
		await tiling.start(99, lineupOf(['a', 'b'], 'a'));
		browser.closeTab(99);

		await tiling.release();
		expect(browser.windows.get(1)!.tabs).toEqual([5, 10, 6, 11]);
	});

	it('finds its windows by address after a browser restart hands every tab a new id', async () => {
		const browser = new fakeBrowser({ 1: [10, 11, 12, 99] });
		await createMultiviewTiling(browser.deps()).start(99, lineupOf(['a', 'b', 'c'], 'a'));
		const stored = browser.saved;

		const restored = new fakeBrowser({ 3: [40, 41] });
		restored.windows.set(7, { tabs: [30], rect: area, popup: true });
		restored.windows.set(8, { tabs: [31], rect: area, popup: true });
		restored.windows.set(9, { tabs: [32, 33], rect: area, popup: true });
		restored.urls.set(30, browser.urlOf(10));
		restored.urls.set(31, browser.urlOf(11));
		restored.urls.set(32, browser.urlOf(12));

		const tiling = createMultiviewTiling(restored.deps(stored));
		await tiling.settle(null);
		expect(await tiling.active()).toBe(false);
		expect(restored.saved).toBeNull();
		expect(popups(restored).map(window => window.tabs)).toEqual([[32, 33]]);
		expect([...restored.windows.values()].filter(window => !window.popup).map(window => window.tabs)).toEqual([[40, 41], [31, 30]]);
	});

	describe('when the browser brings the tiled windows back after it has started', () => {
		const quitWhileTiled = async () => {
			const before = new fakeBrowser({ 1: [10, 11, 99] });
			await createMultiviewTiling(before.deps()).start(99, lineupOf(['a', 'b'], 'a'));
			const restarted = new fakeBrowser({ 3: [40] });
			await createMultiviewTiling(restarted.deps(before.saved)).settle(null, true);
			expect(restarted.saved).toBeNull();
			return restarted;
		};
		const bringBack = (browser: fakeBrowser, windowId: number, tabId: number, url: string, popup = true) => {
			browser.windows.set(windowId, { tabs: [tabId], rect: area, popup });
			browser.urls.set(tabId, url);
		};
		const url = 'https://example.com/tab/10';

		it('gathers them as they turn up, even once the background has restarted', async () => {
			const browser = await quitWhileTiled();
			const tiling = createMultiviewTiling(browser.deps());
			await tiling.gatherLate('https://example.com/elsewhere');
			expect(browser.stranded?.tiles).toHaveLength(2);
			bringBack(browser, 7, 30, url);
			await tiling.gatherLate(url);
			expect(popups(browser)).toEqual([]);
			expect(browser.stranded?.tiles.map(current => current.gameId)).toEqual(['b']);
		});

		it('leaves the same address alone in an ordinary window, and any window once enough time has passed', async () => {
			const browser = await quitWhileTiled();
			const tiling = createMultiviewTiling(browser.deps());
			bringBack(browser, 6, 29, url, false);
			await tiling.gatherLate(url);
			expect(browser.stranded?.tiles).toHaveLength(2);

			bringBack(browser, 7, 30, url);
			const now = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + lateTileMs + 1);
			await tiling.gatherLate(url);
			now.mockRestore();
			expect(popups(browser)).toHaveLength(1);
			expect(browser.stranded).toBeNull();
		});
	});

	it('gives up tiling when no window would open', async () => {
		const browser = new fakeBrowser({ 1: [10, 11, 99] });
		const tiling = createMultiviewTiling({ ...browser.deps(), openWindow: async () => undefined });
		expect(await tiling.start(99, lineupOf(['a', 'b'], 'a'))).toBe(false);
		expect(await tiling.active()).toBe(false);
		expect(browser.saved).toBeNull();
		expect(browser.windows.get(1)!.tabs).toEqual([10, 11, 99]);
	});

	it('counts a tab as its own while it is on the way into a window', async () => {
		const browser = new fakeBrowser({ 1: [5, 10, 99] });
		const deps = browser.deps();
		const heldWhileMoving: boolean[] = [];
		const tiling = createMultiviewTiling({
			...deps,
			openWindow: async (tabId, rect) => {
				heldWhileMoving.push(await tiling.holds(tabId));
				return deps.openWindow(tabId, rect);
			},
		});
		await tiling.start(99, lineupOf(['a'], 'a'));
		expect(heldWhileMoving).toEqual([true]);
		expect(await tiling.holds(10)).toBe(true);
		expect(await tiling.holds(5)).toBe(false);
		await tiling.release();
		expect(await tiling.holds(10)).toBe(false);
	});
});
