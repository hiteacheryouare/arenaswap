import type { LeagueId } from '@arenaswap/core';
import { parseWinProbabilityReadings } from '../src/winProbabilityReadings';

const play = (id: string, period: number, clock?: string, type?: string) => ({
	id,
	period: { number: period, type },
	clock: clock === undefined ? undefined : { displayValue: clock },
});

const chance = (homeWinPercentage: unknown, playId?: string) => ({ homeWinPercentage, playId });

const progressOf = (raw: unknown, league: LeagueId) => parseWinProbabilityReadings(raw, league).map(reading => reading.progress);

describe('the probability of each reading', () => {
	test('a probability that is not a finite number is skipped, and the rest are kept', () => {
		const readings = parseWinProbabilityReadings({
			winprobability: [
				chance(0.5),
				chance(Number.NaN),
				chance(Number.POSITIVE_INFINITY),
				chance('0.7'),
				chance(undefined),
				{},
				chance(0.6),
			],
		}, 'nba');

		expect(readings.map(reading => reading.homeWinProbability)).toEqual([0.5, 0.6]);
	});

	test('a probability outside 0 to 1 is clamped', () => {
		const readings = parseWinProbabilityReadings({
			winprobability: [chance(-0.2), chance(0), chance(1), chance(1.01)],
		}, 'nba');

		expect(readings.map(reading => reading.homeWinProbability)).toEqual([0, 0, 1, 1]);
	});
});

describe('the progress of each reading', () => {
	test('is read from the period and clock of the play it names', () => {
		const progress = progressOf({
			plays: [play('tip', 1, '12:00'), play('midway', 2, '6:00'), play('buzzer', 4, '0:00'), play('overtime', 5, '2:30')],
			winprobability: [chance(0.5, 'tip'), chance(0.5, 'midway'), chance(0.5, 'buzzer'), chance(0.5, 'overtime')],
		}, 'nba');

		expect(progress[0]).toBe(0);
		expect(progress[1]).toBeCloseTo(0.375);
		expect(progress[2]).toBeCloseTo(1);
		expect(progress[3]).toBeGreaterThan(1);
	});

	test('finds football plays inside finished drives and the current one', () => {
		const progress = progressOf({
			drives: {
				previous: [{ plays: [play('first', 1, '7:30')] }, { plays: [play('second', 2, '15:00')] }],
				current: { plays: [play('third', 3, '15:00')] },
			},
			winprobability: [chance(0.5, 'first'), chance(0.5, 'second'), chance(0.5, 'third')],
		}, 'nfl');

		expect(progress[0]).toBeCloseTo(0.125);
		expect(progress[1]).toBeCloseTo(0.25);
		expect(progress[2]).toBeCloseTo(0.5);
	});

	test('never goes backwards when a play arrives out of order', () => {
		const progress = progressOf({
			plays: [play('late', 3, '12:00'), play('early', 1, '6:00'), play('later', 4, '12:00')],
			winprobability: [chance(0.5, 'late'), chance(0.5, 'early'), chance(0.5, 'later')],
		}, 'nba');

		expect(progress[0]).toBeCloseTo(0.5);
		expect(progress[1]).toBe(progress[0]);
		expect(progress[2]).toBeCloseTo(0.75);
	});

	test('stays where it was for a reading without a matching play or period', () => {
		const progress = progressOf({
			plays: [play('half', 3, '12:00'), { id: 'noPeriod', clock: { displayValue: '1:00' } }],
			winprobability: [chance(0.5, 'missing'), chance(0.5, 'half'), chance(0.5, 'missing'), chance(0.5), chance(0.5, 'noPeriod')],
		}, 'nba');

		expect(progress[0]).toBe(0);
		expect(progress[1]).toBeCloseTo(0.5);
		expect(progress.slice(2)).toEqual([progress[1], progress[1], progress[1]]);
	});

	test('tells the top of an inning from the middle and the bottom', () => {
		const progress = progressOf({
			plays: [play('top', 3, undefined, 'Top'), play('middle', 3, undefined, 'Middle'), play('bottom', 3, undefined, 'Bottom')],
			winprobability: [chance(0.5, 'top'), chance(0.5, 'middle'), chance(0.5, 'bottom')],
		}, 'mlb');

		expect(progress[0]).toBeCloseTo(2.25 / 9);
		expect(progress[1]).toBeCloseTo(2.5 / 9);
		expect(progress[2]).toBeCloseTo(2.75 / 9);
	});
});

describe('a summary that gives no readings', () => {
	test('a league we do not ship', () => {
		expect(parseWinProbabilityReadings({ winprobability: [chance(0.5)] }, 'quidditch' as LeagueId)).toEqual([]);
	});

	test('a payload that is not a summary', () => {
		const payloads = [undefined, null, 'nope', 7, [], { winprobability: 'nope' }];

		expect(payloads.map(payload => parseWinProbabilityReadings(payload, 'nba'))).toEqual(payloads.map(() => []));
	});

	test('a summary without a win probability line', () => {
		expect(parseWinProbabilityReadings({ plays: [play('tip', 1, '12:00')] }, 'nba')).toEqual([]);
	});
});
