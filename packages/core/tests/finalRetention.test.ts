/**
 * @jest-environment <rootDir>/tests/timeZoneEnvironment.ts
 */
import { estimatedWrapMs, finalRetentionMs, hasMissedItsWindow, isWithinFinalRetention, sportWrapAllowanceMs } from '../src/constants';
import type { Game, SportType } from '../src/types';

declare const setTimeZone: (zone: string) => void;

const at = (iso: string): number => new Date(iso).getTime();

const finished = (sportType: SportType, startIso: string | undefined): Pick<Game, 'sportType' | 'startTime'> => ({
	sportType,
	startTime: startIso,
});

afterEach(() => {
	setTimeZone('UTC');
});

describe('estimating when a game wrapped', () => {
	test('a start plus the sport\'s own allowance, not a flat guess', () => {
		const start = '2026-09-06T16:10:00.000Z';
		const now = at('2026-09-06T20:00:00.000Z');
		expect(estimatedWrapMs(finished('baseball', start), now)).toBe(at(start) + sportWrapAllowanceMs.baseball);
		expect(estimatedWrapMs(finished('basketball', start), now)).toBe(at(start) + sportWrapAllowanceMs.basketball);
	});

	test('a game with no usable start time is treated as having just wrapped', () => {
		const now = at('2026-09-06T20:00:00.000Z');
		expect(estimatedWrapMs(finished('baseball', undefined), now)).toBe(now);
		expect(estimatedWrapMs(finished('baseball', 'not a date'), now)).toBe(now);
	});
});

describe('the 24 hour retention window', () => {
	const start = '2026-09-06T16:10:00.000Z';
	const game = finished('baseball', start);

	test('a finished game is kept for 24 hours after its wrap and not a moment longer', () => {
		expect(isWithinFinalRetention(game, at('2026-09-06T19:26:00.000Z'))).toBe(true);
		expect(isWithinFinalRetention(game, at('2026-09-07T19:24:00.000Z'))).toBe(true);
		expect(isWithinFinalRetention(game, at('2026-09-07T19:26:00.000Z'))).toBe(false);
		expect(isWithinFinalRetention(game, at(start) + sportWrapAllowanceMs.baseball + finalRetentionMs)).toBe(true);
		expect(isWithinFinalRetention(game, at(start) + sportWrapAllowanceMs.baseball + finalRetentionMs + 1)).toBe(false);
		expect(isWithinFinalRetention(game, at('2026-09-06T17:00:00.000Z'))).toBe(true);
	});

	test('a game with no start time is kept, rather than dropped for a missing field', () => {
		expect(isWithinFinalRetention(finished('hockey', undefined), at('2026-09-06T20:00:00.000Z'))).toBe(true);
	});

	test('the window does not move with the viewer\'s time zone', () => {
		const closes = at(start) + sportWrapAllowanceMs.baseball + finalRetentionMs;
		setTimeZone('Asia/Tokyo');
		expect(isWithinFinalRetention(game, closes)).toBe(true);
		expect(isWithinFinalRetention(game, closes + 1)).toBe(false);
		setTimeZone('America/Los_Angeles');
		expect(isWithinFinalRetention(game, closes)).toBe(true);
		expect(isWithinFinalRetention(game, closes + 1)).toBe(false);
	});
});

const scheduled = (startTime: string | undefined): Pick<Game, 'status' | 'sportType' | 'startTime'> => ({
	status: 'pre',
	sportType: 'basketball',
	startTime,
});

describe('a scheduled game that never started', () => {
	const start = '2026-11-04T00:00:00.000Z';

	test('a scheduled game misses its window after the sport\'s whole allowance', () => {
		expect(hasMissedItsWindow(scheduled(start), at('2026-11-05T18:00:00.000Z'))).toBe(true);
		expect(hasMissedItsWindow(scheduled(start), at('2026-11-04T01:30:00.000Z'))).toBe(false);
		const wrap = at(start) + sportWrapAllowanceMs.basketball;
		expect(hasMissedItsWindow(scheduled(start), wrap)).toBe(false);
		expect(hasMissedItsWindow(scheduled(start), wrap + 1)).toBe(true);
	});

	test('a game with no start time is never called off', () => {
		expect(hasMissedItsWindow(scheduled(undefined), at('2026-11-05T18:00:00.000Z'))).toBe(false);
	});

	test('a delay before the start buys it a second allowance', () => {
		const wrap = at(start) + sportWrapAllowanceMs.basketball;
		const delayed = { ...scheduled(start), delayed: true };
		expect(hasMissedItsWindow(delayed, wrap + 1)).toBe(false);
		expect(hasMissedItsWindow(delayed, wrap + sportWrapAllowanceMs.basketball)).toBe(false);
		expect(hasMissedItsWindow(delayed, wrap + sportWrapAllowanceMs.basketball + 1)).toBe(true);
	});

	test('a rain delay past first pitch keeps a baseball game listed', () => {
		const threeHoursFortyIn = at(start) + (3 * 60 + 40) * 60_000;
		const baseball = { ...scheduled(start), sportType: 'baseball' as const };
		expect(hasMissedItsWindow(baseball, threeHoursFortyIn)).toBe(true);
		expect(hasMissedItsWindow({ ...baseball, delayed: true }, threeHoursFortyIn)).toBe(false);
	});

	test('only scheduled games are ever called off', () => {
		const now = at('2026-11-05T18:00:00.000Z');
		expect(hasMissedItsWindow({ ...scheduled(start), status: 'in' }, now)).toBe(false);
		expect(hasMissedItsWindow({ ...scheduled(start), status: 'post' }, now)).toBe(false);
	});
});
