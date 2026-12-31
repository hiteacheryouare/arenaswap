import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { isSameLocalDay } from '../utils/localDay';

const at = (year: number, month: number, day: number, hour: number, minute: number): number => (
	new Date(year, month, day, hour, minute).getTime()
);

// Quirk: Jest pins the zone to UTC, where local and UTC days match, and V8 reads the zone once per
// process, so checking another zone takes a process of its own.
const isSameNewYorkDay = (first: string, second: string): boolean => {
	const helperUrl = pathToFileURL(join(__dirname, '../utils/localDay.ts')).href;
	const script = `
		const { isSameLocalDay } = await import(${JSON.stringify(helperUrl)});
		console.log(isSameLocalDay(Date.parse(${JSON.stringify(first)}), Date.parse(${JSON.stringify(second)})));
	`;
	const output = execFileSync(
		process.execPath,
		['--no-warnings', '--experimental-strip-types', '--input-type=module', '--eval', script],
		{ env: { ...process.env, TZ: 'America/New_York' }, encoding: 'utf8' },
	);
	return JSON.parse(output) as boolean;
};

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

	test('follows the local day, not the UTC day, in New York', () => {
		expect(isSameNewYorkDay('2026-01-15T19:30:00-05:00', '2026-01-15T20:30:00-05:00')).toBe(true);
		expect(isSameNewYorkDay('2026-01-15T23:30:00-05:00', '2026-01-16T00:30:00-05:00')).toBe(false);
	});
});
