import { isSameLocalDay } from '../utils/localDay';

const at = (year: number, month: number, day: number, hour: number, minute: number): number => (
	new Date(year, month, day, hour, minute).getTime()
);

describe('isSameLocalDay', () => {
	test('is true for two times on the same local day', () => {
		expect(isSameLocalDay(at(2026, 0, 15, 0, 1), at(2026, 0, 15, 23, 59))).toBe(true);
		expect(isSameLocalDay(at(2026, 0, 15, 12, 0), at(2026, 0, 15, 12, 0))).toBe(true);
	});

	test('is false on either side of midnight', () => {
		expect(isSameLocalDay(at(2026, 0, 15, 23, 59), at(2026, 0, 16, 0, 1))).toBe(false);
		expect(isSameLocalDay(at(2026, 0, 16, 0, 1), at(2026, 0, 15, 23, 59))).toBe(false);
	});

	test('is false across a month, a year, and the same date in another year', () => {
		expect(isSameLocalDay(at(2026, 0, 31, 23, 59), at(2026, 1, 1, 0, 1))).toBe(false);
		expect(isSameLocalDay(at(2026, 11, 31, 23, 59), at(2027, 0, 1, 0, 1))).toBe(false);
		expect(isSameLocalDay(at(2026, 0, 15, 12, 0), at(2027, 0, 15, 12, 0))).toBe(false);
	});
});
