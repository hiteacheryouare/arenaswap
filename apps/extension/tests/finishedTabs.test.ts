import {
	mergeFinishedTabNotice,
	normalizeFinishedTabNotice,
	resolveFinishedTabs,
	type ResolveFinishedTabsParams,
} from '../utils/finishedTabs';

const windowIdByTabId = new Map([[1, 100], [2, 100], [3, 200]]);
const tabCountByWindowId = new Map([[100, 2], [200, 1]]);

const base: ResolveFinishedTabsParams = {
	registry: [{ tabId: 1, gameId: 'g1' }, { tabId: 2, gameId: 'g2' }],
	action: 'free',
	finishedGameIds: new Set(['g1']),
	openTabIds: new Set([1, 2, 3]),
	activeTabIds: new Set<number>(),
	windowIdByTabId,
	tabCountByWindowId,
};

describe('resolveFinishedTabs', () => {
	test('takes the registration whose game is over and leaves the rest alone, taking every finished one at once', () => {
		expect(resolveFinishedTabs(base)).toEqual([{ tabId: 1, gameId: 'g1', close: false }]);
		expect(resolveFinishedTabs({ ...base, finishedGameIds: new Set(['g1', 'g2']) })).toHaveLength(2);
	});

	test('answers with nothing while the setting says to keep', () => {
		expect(resolveFinishedTabs({ ...base, action: 'keep', finishedGameIds: new Set(['g1', 'g2']) })).toEqual([]);
	});

	test('leaves the tab the user is looking at and still takes the other tabs', () => {
		expect(resolveFinishedTabs({ ...base, activeTabIds: new Set([1]) })).toEqual([]);
		expect(resolveFinishedTabs({
			...base,
			finishedGameIds: new Set(['g1', 'g2']),
			activeTabIds: new Set([1]),
		})).toEqual([{ tabId: 2, gameId: 'g2', close: false }]);
	});

	test('leaves a tab that is showing in another window, closing or freeing', () => {
		const finishedGameIds = new Set(['g1', 'g3']);
		const registry = [{ tabId: 1, gameId: 'g1' }, { tabId: 3, gameId: 'g3' }];
		for (const action of ['free', 'close'] as const) {
			expect(resolveFinishedTabs({ ...base, registry, action, finishedGameIds, activeTabIds: new Set([3]) }))
				.toEqual([{ tabId: 1, gameId: 'g1', close: action === 'close' }]);
		}
	});

	test('skips a registration whose tab has already closed', () => {
		expect(resolveFinishedTabs({ ...base, openTabIds: new Set([2, 3]) })).toEqual([]);
	});

	test('closes or frees by window size when the setting says close', () => {
		expect(resolveFinishedTabs({ ...base, action: 'close' })).toEqual([{ tabId: 1, gameId: 'g1', close: true }]);
		expect(resolveFinishedTabs({
			...base,
			action: 'close',
			registry: [{ tabId: 3, gameId: 'g1' }],
		})).toEqual([{ tabId: 3, gameId: 'g1', close: false }]);
		expect(resolveFinishedTabs({
			...base,
			action: 'close',
			registry: [{ tabId: 3, gameId: 'g1' }, { tabId: 1, gameId: 'g1' }],
			tabCountByWindowId: new Map([[100, 2], [200, 2]]),
		}).every(entry => entry.close)).toBe(true);
		expect(resolveFinishedTabs({
			...base,
			action: 'close',
			windowIdByTabId: undefined,
			tabCountByWindowId: undefined,
		})).toEqual([{ tabId: 1, gameId: 'g1', close: true }]);
	});
});

describe('normalizeFinishedTabNotice', () => {
	test('reads a stored notice back, treating zero and fractional counts as no news', () => {
		expect(normalizeFinishedTabNotice({ freed: 2, closed: 1 })).toEqual({ freed: 2, closed: 1 });
		expect(normalizeFinishedTabNotice({ freed: 0, closed: 0 })).toBeNull();
		expect(normalizeFinishedTabNotice({ freed: -3, closed: 1.5 })).toBeNull();
	});

	test('discards null', () => {
		expect(normalizeFinishedTabNotice(null)).toBeNull();
	});

	test('discards an array', () => {
		expect(normalizeFinishedTabNotice([])).toBeNull();
	});
});

describe('mergeFinishedTabNotice', () => {
	test('adds to what was already waiting, starting from nothing and staying null when there is no news', () => {
		expect(mergeFinishedTabNotice({ freed: 1, closed: 0 }, 2, 1)).toEqual({ freed: 3, closed: 1 });
		expect(mergeFinishedTabNotice(null, 0, 4)).toEqual({ freed: 0, closed: 4 });
		expect(mergeFinishedTabNotice(null, 0, 0)).toBeNull();
	});
});
