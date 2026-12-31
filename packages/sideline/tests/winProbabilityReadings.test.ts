import type { LeagueId } from '@arenaswap/core';
import { parseWinProbabilityReadings } from '../src/winProbabilityReadings';

const chance = (playId?: string) => ({ homeWinPercentage: 0.5, playId });

const progressOf = (raw: unknown, league: LeagueId) => parseWinProbabilityReadings(raw, league).map(reading => reading.progress);

describe('the progress of each reading', () => {
	test('starts at 0 until a play matches, then holds through readings without a play or period', () => {
		const progress = progressOf({
			plays: [
				{ id: 'half', period: { number: 3 }, clock: { displayValue: '12:00' } },
				{ id: 'noPeriod', clock: { displayValue: '1:00' } },
			],
			winprobability: [chance('missing'), chance('half'), chance(), chance('noPeriod')],
		}, 'nba');

		expect(progress).toEqual([0, 0.5, 0.5, 0.5].map(value => expect.closeTo(value)));
	});

	test('puts the middle of an inning between its top and bottom', () => {
		const progress = progressOf({
			plays: ['Top', 'Middle', 'Bottom'].map(type => ({ id: type, period: { number: 3, type } })),
			winprobability: [chance('Top'), chance('Middle'), chance('Bottom')],
		}, 'mlb');

		expect(progress).toEqual([2.25 / 9, 2.5 / 9, 2.75 / 9].map(value => expect.closeTo(value)));
	});
});

describe('a summary that gives no readings', () => {
	test('a league we do not ship', () => {
		expect(parseWinProbabilityReadings({ winprobability: [chance()] }, 'quidditch' as LeagueId)).toEqual([]);
	});

	test('a payload that is not a summary', () => {
		for (const payload of [undefined, null, [], { winprobability: 'nope' }]) {
			expect(parseWinProbabilityReadings(payload, 'nba')).toEqual([]);
		}
	});
});
