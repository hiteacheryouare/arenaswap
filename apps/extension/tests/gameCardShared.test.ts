import {
	formatClock,
	formatPeriod,
	isInteractiveCardTarget,
	powerScoreColor,
} from '../entrypoints/popup/components/gameCardShared';
import type { Game } from '@arenaswap/core/types';

const makeGame = (overrides: Partial<Game> & { league: Game['league']; sportType: Game['sportType']; period: number }): Game => ({
	id: 'g1',
	homeTeam: { id: 'h', name: 'Home', abbreviation: 'HOM', score: 0 },
	awayTeam: { id: 'a', name: 'Away', abbreviation: 'AWY', score: 0 },
	clockSeconds: 600,
	status: 'in',
	...overrides,
});

describe('formatPeriod', () => {
	test('formats NBA periods and overtime', () => {
		expect(formatPeriod(makeGame({ league: 'nba', sportType: 'basketball', period: 1 }))).toBe('Q1');
		expect(formatPeriod(makeGame({ league: 'nba', sportType: 'basketball', period: 4 }))).toBe('Q4');
		expect(formatPeriod(makeGame({ league: 'nba', sportType: 'basketball', period: 5 }))).toBe('OT');
		expect(formatPeriod(makeGame({ league: 'nba', sportType: 'basketball', period: 6 }))).toBe('2OT');
	});

	test('formats NHL periods, overtime, shootout and playoff overtime', () => {
		expect(formatPeriod(makeGame({ league: 'nhl', sportType: 'hockey', period: 4 }))).toBe('OT');
		expect(formatPeriod(makeGame({ league: 'nhl', sportType: 'hockey', period: 5 }))).toBe('SO');
		expect(formatPeriod(makeGame({ league: 'nhl', sportType: 'hockey', period: 5, isPostseason: true }))).toBe('2OT');
	});

	test('formats soccer halves, extra time and shootout', () => {
		expect(formatPeriod(makeGame({ league: 'mls', sportType: 'soccer', period: 1 }))).toBe('1H');
		expect(formatPeriod(makeGame({ league: 'mls', sportType: 'soccer', period: 2 }))).toBe('2H');
		expect(formatPeriod(makeGame({ league: 'mls', sportType: 'soccer', period: 3 }))).toBe('ET1');
		expect(formatPeriod(makeGame({ league: 'mls', sportType: 'soccer', period: 4 }))).toBe('ET2');
		expect(formatPeriod(makeGame({ league: 'mls', sportType: 'soccer', period: 5 }))).toBe('PENS');
	});

	test('formats MLB innings, extra innings included', () => {
		expect(formatPeriod(makeGame({ league: 'mlb', sportType: 'baseball', period: 7 }))).toBe('Inn 7');
		expect(formatPeriod(makeGame({ league: 'mlb', sportType: 'baseball', period: 10 }))).toBe('Inn 10');
		expect(formatPeriod(makeGame({ league: 'mlb', sportType: 'baseball', period: 11 }))).toBe('Inn 11');
	});

	test('formats NFL overtime as OT', () => {
		expect(formatPeriod(makeGame({ league: 'nfl', sportType: 'football', period: 5 }))).toBe('OT');
	});
});

describe('formatClock', () => {
	test('formats clock', () => {
		expect(formatClock(600)).toBe('10:00');
		expect(formatClock(5)).toBe('0:05');
		expect(formatClock(0)).toBe('0:00');
		expect(formatClock(75)).toBe('1:15');
	});
});

describe('powerScoreColor', () => {
	test('moves from the low colour to the high colour and stops at max', () => {
		const channels = (color: string) => color.match(/^rgb\((\d+),(\d+),(\d+)\)$/)!.slice(1).map(Number);
		const low = powerScoreColor(0, 100);
		const high = powerScoreColor(100, 100);
		const [lowR, lowG, lowB] = channels(low);
		const [highR, highG, highB] = channels(high);
		const [midR, midG, midB] = channels(powerScoreColor(50, 100));
		expect(powerScoreColor(200, 100)).toBe(high);
		expect(low).not.toBe(high);
		expect(midR).toBeGreaterThan(Math.min(lowR!, highR!));
		expect(midR).toBeLessThan(Math.max(lowR!, highR!));
		expect(midG).toBeGreaterThan(Math.min(lowG!, highG!));
		expect(midG).toBeLessThan(Math.max(lowG!, highG!));
		expect(midB).toBeGreaterThan(Math.min(lowB!, highB!));
		expect(midB).toBeLessThan(Math.max(lowB!, highB!));
	});
});

describe('isInteractiveCardTarget', () => {
	test('returns false for anything that is not an element', () => {
		expect(isInteractiveCardTarget(null)).toBe(false);
		expect(isInteractiveCardTarget({} as unknown as EventTarget)).toBe(false);
		expect(isInteractiveCardTarget('button' as unknown as EventTarget)).toBe(false);
	});
});
