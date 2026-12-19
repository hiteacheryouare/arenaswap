import { chooseFeatured, isFrameableUrl, isOvertaken, planMultiview } from '../utils/multiviewLogic';
import type { multiviewPlanInput } from '../utils/multiviewLogic';
import { sensitivityThresholds } from '@arenaswap/core/constants';

const sensitivity = 4;
const margin = sensitivityThresholds[sensitivity]!;

const candidate = (gameId: string, tabId: number, url = `https://stream.example/${gameId}`) => ({ gameId, tabId, url });

const base: multiviewPlanInput = {
	candidates: [candidate('a', 1), candidate('b', 2), candidate('c', 3)],
	scores: [{ gameId: 'a', total: 80 }, { gameId: 'b', total: 70 }, { gameId: 'c', total: 30 }],
	boxedGameIds: [],
	shown: true,
	threshold: 65,
	games: 'hot',
	maxBoxes: 4,
	sensitivity,
};

describe('planMultiview', () => {
	test('opens for two hot games and boxes only those, best first', () => {
		expect(planMultiview(base)).toMatchObject({ open: true, gameIds: ['a', 'b'] });
	});

	test('stays shut with one hot game and nothing close behind it, or two close games neither over the threshold', () => {
		const behind = planMultiview({ ...base, scores: [{ gameId: 'a', total: 90 }, { gameId: 'b', total: 54 }, { gameId: 'c', total: 30 }] });
		expect(behind).toMatchObject({ open: false, warm: false, gameIds: [] });
		const plan = planMultiview({ ...base, scores: [{ gameId: 'a', total: 64 }, { gameId: 'b', total: 60 }] });
		expect(plan).toMatchObject({ open: false, warm: false });
	});

	test('warms up once a second game is within 10 points of the threshold', () => {
		const plan = planMultiview({ ...base, scores: [{ gameId: 'a', total: 90 }, { gameId: 'b', total: 55 }, { gameId: 'c', total: 30 }] });
		expect(plan).toMatchObject({ open: false, warm: true, gameIds: ['a', 'b'] });
	});

	test('keeps a box on screen through the points its commercial break takes off, until it sinks below the line on its own', () => {
		const onBreak = [{ gameId: 'a', total: 80 }, { gameId: 'b', total: 40, breakPenalty: 15 }, { gameId: 'c', total: 30 }];
		expect(planMultiview({ ...base, scores: onBreak, boxedGameIds: ['a', 'b'] })).toMatchObject({ open: true, gameIds: ['a', 'b'] });
		expect(planMultiview({ ...base, scores: onBreak, boxedGameIds: ['a', 'b'], shown: false })).toMatchObject({ open: false });
		expect(planMultiview({ ...base, scores: onBreak, boxedGameIds: [] })).toMatchObject({ open: false });
		const sunk = [{ gameId: 'a', total: 80 }, { gameId: 'b', total: 8, breakPenalty: 15 }, { gameId: 'c', total: 30 }];
		expect(planMultiview({ ...base, scores: sunk, boxedGameIds: ['a', 'b'] }).open).toBe(false);
	});

	test('warms up and boxes every registered game when Multiview shows all of them, but only opens for two hot ones', () => {
		const warmed = planMultiview({ ...base, games: 'all', scores: [{ gameId: 'a', total: 90 }, { gameId: 'b', total: 60 }, { gameId: 'c', total: 30 }] });
		expect(warmed).toMatchObject({ warm: true, gameIds: ['a', 'b', 'c'] });
		expect(planMultiview({ ...base, games: 'all' }).gameIds).toEqual(['a', 'b', 'c']);
		const oneHot = { ...base, games: 'all' as const, scores: [{ gameId: 'a', total: 90 }, { gameId: 'b', total: 20 }, { gameId: 'c', total: 30 }] };
		expect(planMultiview(oneHot).open).toBe(false);
	});

	test('gives boxes that are still warming up no margin under the threshold', () => {
		const warming = { ...base, boxedGameIds: ['a', 'b'], shown: false, scores: [{ gameId: 'a', total: 80 }, { gameId: 'b', total: 60 }] };
		expect(planMultiview(warming)).toMatchObject({ open: false, warm: true, gameIds: ['a', 'b'] });
		expect(planMultiview({ ...warming, shown: true }).open).toBe(true);
	});

	test('keeps a boxed game until it sinks a Sensitivity margin under the threshold, and gives a newcomer no such margin', () => {
		const sagging = { ...base, boxedGameIds: ['a', 'b'], scores: [{ gameId: 'a', total: 80 }, { gameId: 'b', total: base.threshold - margin + 1 }] };
		expect(planMultiview(sagging).gameIds).toEqual(['a', 'b']);
		const gone = { ...sagging, scores: [{ gameId: 'a', total: 80 }, { gameId: 'b', total: base.threshold - margin - 1 }] };
		expect(planMultiview(gone).open).toBe(false);
		const plan = planMultiview({ ...base, boxedGameIds: ['a', 'b'], scores: [...base.scores.slice(0, 2), { gameId: 'c', total: 60 }] });
		expect(plan.gameIds).toEqual(['a', 'b']);
	});

	test('keeps boxed games in place and puts newcomers behind them', () => {
		const plan = planMultiview({ ...base, boxedGameIds: ['b', 'a'], scores: [...base.scores.slice(0, 2), { gameId: 'c', total: 95 }] });
		expect(plan.gameIds).toEqual(['b', 'a', 'c']);
	});

	test('caps the boxes at the best games', () => {
		const plan = planMultiview({ ...base, games: 'all', maxBoxes: 2 });
		expect(plan.gameIds).toEqual(['a', 'b']);
	});

	test('takes the first tab of a game registered twice, skips a tab that cannot go in a box, and leaves out a game with no live score', () => {
		const plan = planMultiview({
			...base,
			candidates: [candidate('a', 1, 'chrome://newtab/'), candidate('a', 9), candidate('b', 2), candidate('b', 8)],
		});
		expect(plan.gameIds).toEqual(['a', 'b']);
		expect(plan.tabIdByGameId.get('a')).toBe(9);
		expect(plan.tabIdByGameId.get('b')).toBe(2);
		const withFinal = planMultiview({ ...base, candidates: [...base.candidates, candidate('final', 4)] });
		expect(withFinal.tabIdByGameId.has('final')).toBe(false);
	});
});

describe('isFrameableUrl', () => {
	test.each([
		['https://www.xfinity.com/stream/live/abc', true],
		['http://localhost:3000/', true],
		['chrome-extension://abc/popup.html', false],
		['not a url', false],
		[undefined, false],
	])('%s → %s', (url, expected) => {
		expect(isFrameableUrl(url)).toBe(expected);
	});
});

describe('chooseFeatured', () => {
	const scores = [{ gameId: 'a', total: 70 }, { gameId: 'b', total: 70 + margin - 2 }];
	const input = { gameIds: ['a', 'b'], scores, current: 'a', sensitivity, canChange: true };

	test('starts on the best game', () => {
		expect(chooseFeatured({ ...input, current: null })).toBe('b');
	});

	test('holds the big box until a rival leads by the Sensitivity margin', () => {
		expect(chooseFeatured(input)).toBe('a');
		expect(chooseFeatured({ ...input, scores: [{ gameId: 'a', total: 70 }, { gameId: 'b', total: 70 + margin }] })).toBe('b');
	});

	test('holds through the cooldown even when the margin is met', () => {
		expect(chooseFeatured({ ...input, scores: [{ gameId: 'a', total: 40 }, { gameId: 'b', total: 90 }], canChange: false })).toBe('a');
	});

	test('moves off a game that lost its box, and has nothing to feature without one', () => {
		expect(chooseFeatured({ ...input, gameIds: ['b'], canChange: false })).toBe('b');
		expect(chooseFeatured({ ...input, gameIds: [] })).toBeNull();
	});
});

describe('isOvertaken', () => {
	const overtakenBase = { soloGameId: 'a', boxedGameIds: ['a', 'b'], candidateGameIds: ['a', 'b', 'c'], sensitivity };

	test('a game outside Multiview past the solo game by the Sensitivity margin overtakes it', () => {
		expect(isOvertaken({ ...overtakenBase, scores: [{ gameId: 'a', total: 66 }, { gameId: 'c', total: 66 + margin }] })).toBe(true);
		expect(isOvertaken({ ...overtakenBase, scores: [{ gameId: 'a', total: 66 }, { gameId: 'c', total: 66 + margin - 1 }] })).toBe(false);
	});

	test('a boxed game or a game without an open tab never does', () => {
		expect(isOvertaken({ ...overtakenBase, scores: [{ gameId: 'a', total: 40 }, { gameId: 'b', total: 90 }] })).toBe(false);
		expect(isOvertaken({ ...overtakenBase, scores: [{ gameId: 'a', total: 40 }, { gameId: 'd', total: 90 }] })).toBe(false);
	});

	test('a solo game with no score left is overtaken by default', () => {
		expect(isOvertaken({ ...overtakenBase, scores: [] })).toBe(true);
	});
});
