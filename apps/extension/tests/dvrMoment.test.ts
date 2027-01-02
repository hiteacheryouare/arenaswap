import { periodChoices, readClock } from '../utils/dvrMoment';

const football = { league: 'nfl', sportType: 'football' } as const;
const soccer = { league: 'epl', sportType: 'soccer' } as const;

test.each([
	['12:34', 754], [' 0:05 ', 5], ['45.3', 46], ['12', null], ['12:75', null], ['', null], ['Q1', null],
])('reads a football clock typed as "%s"', (typed, expected) => {
	expect(readClock(typed, football)).toBe(expected);
});

test('reads a soccer clock as minutes, with or without seconds', () => {
	expect(readClock('67', soccer)).toBe(67 * 60);
	expect(readClock('67:12', soccer)).toBe(67 * 60 + 12);
	expect(readClock('105:30', soccer)).toBe(105 * 60 + 30);
});

test('offers overtime only once the viewer has reached it', () => {
	expect(periodChoices(football, 1).map(choice => choice.period)).toEqual([1, 2, 3, 4]);
	expect(periodChoices(football, 5).map(choice => choice.period)).toEqual([1, 2, 3, 4, 5]);
	expect(periodChoices({ league: 'mlb', sportType: 'baseball' }, 1)).toHaveLength(18);
});
