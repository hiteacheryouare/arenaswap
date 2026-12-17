import { computeStandbyStreamDecision, usableStandbyTabId } from '../src/standbyStream';

const makeScores = (...totals: number[]) => totals.map(total => ({ total }));

const base = {
	standbyStreamEnabled: true,
	standbyStreamTabId: 42,
	standbyStreamThreshold: 20,
	registeredScores: makeScores(10, 5),
	onStandbyStream: false,
	activeTabIsStandby: false,
};

describe('computeStandbyStreamDecision', () => {
	test('returns none without its prerequisites: disabled, no tab id, or no scores', () => {
		expect(computeStandbyStreamDecision({ ...base, standbyStreamEnabled: false })).toBe('none');
		expect(computeStandbyStreamDecision({ ...base, standbyStreamTabId: null })).toBe('none');
		expect(computeStandbyStreamDecision({ ...base, registeredScores: [] })).toBe('none');
	});

	test('returns switchToStandby when every game is below threshold, even a single one, and not on standby', () => {
		expect(computeStandbyStreamDecision({ ...base, registeredScores: makeScores(5, 10, 15) })).toBe('switchToStandby');
		expect(computeStandbyStreamDecision({ ...base, registeredScores: makeScores(1) })).toBe('switchToStandby');
	});

	test('a favorite team losing big does not keep its fans off standby, but a favorite in a good game does', () => {
		const blownOutFavorite = { total: 4 + 12, favoriteBonus: 12 };
		const goodFavoriteGame = { total: 25 + 12, favoriteBonus: 12 };
		expect(computeStandbyStreamDecision({ ...base, registeredScores: [blownOutFavorite, { total: 5, favoriteBonus: 0 }] })).toBe('switchToStandby');
		expect(computeStandbyStreamDecision({ ...base, registeredScores: [goodFavoriteGame, { total: 5, favoriteBonus: 0 }] })).toBe('none');
		expect(computeStandbyStreamDecision({ ...base, onStandbyStream: true, activeTabIsStandby: true, registeredScores: [blownOutFavorite] })).toBe('stayOnStandby');
	});

	test('returns stayOnStandby when all games are below threshold and already on standby tab', () => {
		expect(computeStandbyStreamDecision({
			...base,
			onStandbyStream: true,
			activeTabIsStandby: true,
		})).toBe('stayOnStandby');
	});

	test('returns resume when onStandbyStream is true but user navigated away from standby tab', () => {
		expect(computeStandbyStreamDecision({
			...base,
			onStandbyStream: true,
			activeTabIsStandby: false,
		})).toBe('resume');
	});

	test('returns resume when a game crosses back above threshold while on standby', () => {
		expect(computeStandbyStreamDecision({
			...base,
			registeredScores: makeScores(5, 50),
			onStandbyStream: true,
			activeTabIsStandby: true,
		})).toBe('resume');
	});

	test('returns none when all games are above threshold and not on standby', () => {
		expect(computeStandbyStreamDecision({ ...base, registeredScores: makeScores(50, 80) })).toBe('none');
	});

	test('returns none when a game is exactly at the threshold (strict less-than)', () => {
		expect(computeStandbyStreamDecision({ ...base, registeredScores: makeScores(20, 10) })).toBe('none');
		expect(computeStandbyStreamDecision({ ...base, registeredScores: makeScores(20) })).toBe('none');
	});

	test('returns none when one game is above threshold and one is below (not ALL below)', () => {
		expect(computeStandbyStreamDecision({ ...base, registeredScores: makeScores(5, 25) })).toBe('none');
	});
});

describe('usableStandbyTabId', () => {
	const open = new Set([1, 2, 3]);

	test('keeps an open tab that holds no game and stands down when it is also a game tab', () => {
		expect(usableStandbyTabId(3, open, [{ tabId: 1 }, { tabId: 2 }])).toBe(3);
		expect(usableStandbyTabId(2, open, [{ tabId: 1 }, { tabId: 2 }])).toBeNull();
	});

	test('drops a closed or missing tab', () => {
		expect(usableStandbyTabId(9, open, [])).toBeNull();
		expect(usableStandbyTabId(null, open, [])).toBeNull();
	});
});
