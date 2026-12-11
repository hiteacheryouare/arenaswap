import { keepsRelativeOrder } from '../src/components/useReorderGlide';

describe('keepsRelativeOrder', () => {
	it('notices a reorder, even when the slate changes in the same push', () => {
		expect(keepsRelativeOrder(['a', 'b', 'c'], ['b', 'a', 'c'])).toBe(false);
		expect(keepsRelativeOrder(['a', 'b', 'c', 'd'], ['d', 'a', 'b', 'c'])).toBe(false);
		expect(keepsRelativeOrder(['a', 'gone', 'b'], ['b', 'new', 'a'])).toBe(false);
	});

	it('ignores a slate that only gains or loses cards, and the first render', () => {
		expect(keepsRelativeOrder(['a', 'b'], ['new', 'a', 'b'])).toBe(true);
		expect(keepsRelativeOrder(['a', 'b'], ['a', 'new', 'b'])).toBe(true);
		expect(keepsRelativeOrder(['a', 'gone', 'b'], ['a', 'b'])).toBe(true);
		expect(keepsRelativeOrder([], ['a', 'b'])).toBe(true);
	});
});
