import { missedStart, tapeTimeAt } from '../src';
import type { TapeFrame } from '../src';
import type { Game } from '../src/types';

const start = Date.UTC(2027, 0, 1, 18);
const second = 1000;

const team = { id: 'h', name: 'Home', abbreviation: 'HOM', score: 0 };
const frame = (at: number, game: Partial<Game>): TapeFrame => ({ at: start + at * second, game: {
	id: 'g', league: 'nfl', sportType: 'football', status: 'in', period: 1, clockSeconds: 900, homeTeam: team, awayTeam: { ...team, id: 'a' }, ...game,
} });
const secondsIn = (tape: TapeFrame[], moment: Parameters<typeof tapeTimeAt>[1]) => (tapeTimeAt(tape, moment)! - start) / second;

const football = [
	frame(0, {}),
	frame(40, { clockSeconds: 860 }),
	frame(3000, { clockSeconds: 0 }),
	frame(3230, { period: 2, clockSeconds: 870 }),
	frame(9000, { period: 4, clockSeconds: 2 }),
	frame(9060, { period: 4, clockSeconds: 0, status: 'post' }),
];

test.each([
	['the opening kickoff', { period: 1, clockSeconds: 900 }, 0],
	['a clock between two plays', { period: 1, clockSeconds: 870 }, 30],
	['the start of a quarter, before its first play', { period: 2, clockSeconds: 900 }, 3200],
	['the last second, without running into the final', { period: 4, clockSeconds: 0 }, 9000],
	['a quarter the game never reached', { period: 5, clockSeconds: 600 }, 9000],
])('finds %s on the recording', (_, moment, expected) => {
	expect(secondsIn(football, moment)).toBe(expected);
});

test('a soccer clock counts up, so later minutes land later', () => {
	const soccer = { league: 'epl', sportType: 'soccer' } as const;
	const match = [frame(0, { ...soccer, clockSeconds: 0 }), frame(1200, { ...soccer, clockSeconds: 1200 }), frame(3800, { ...soccer, period: 2, clockSeconds: 2760 })];
	expect(secondsIn(match, { period: 1, clockSeconds: 1170 })).toBe(1170);
	expect(secondsIn(match, { period: 2, clockSeconds: 2700 })).toBe(3740);
});

test('baseball goes by the half inning', () => {
	const baseball = { league: 'mlb', sportType: 'baseball', clockSeconds: 0 } as const;
	const match = [frame(0, { ...baseball, topOfInning: true }), frame(600, { ...baseball, topOfInning: false }), frame(1300, { ...baseball, period: 2, topOfInning: true })];
	expect(secondsIn(match, { period: 1, topOfInning: false })).toBe(600);
	expect(secondsIn(match, { period: 2, topOfInning: true })).toBe(1300);
});

test('a recording that began a minute after kickoff is not called late, and one from the second half is', () => {
	expect(missedStart({ league: 'nfl', sportType: 'football' }, { period: 1, clockSeconds: 840 })).toBe(false);
	expect(missedStart({ league: 'epl', sportType: 'soccer' }, { period: 2, clockSeconds: 2700 })).toBe(true);
	expect(missedStart({ league: 'epl', sportType: 'soccer' }, { period: 1, clockSeconds: 900 })).toBe(true);
});
