import { i18n } from '#i18n';
import type { Game } from '@arenaswap/core/types';
import { bonusKind, describeRedCard, describeScorers, formatMatchMinute, resolveStatus } from '@arenaswap/ui/src/components/gameSituation';

const t = i18n.t;

const makeGame = (overrides: Partial<Game> = {}): Game => ({
	id: 'g1',
	league: 'nba',
	sportType: 'basketball',
	status: 'in',
	period: 3,
	clockSeconds: 400,
	homeTeam: { id: 'h', name: 'Home Team', abbreviation: 'HOM', score: 80 },
	awayTeam: { id: 'a', name: 'Away Team', abbreviation: 'AWY', score: 75 },
	...overrides,
});

describe('resolveStatus', () => {
	test('hands back each sport\'s status text and clock apart, in that sport\'s own notation', () => {
		expect(resolveStatus(makeGame({ league: 'nhl', sportType: 'hockey', period: 3, clockSeconds: 80 }), false, t)).toEqual({ text: 'P3', clock: '1:20' });
		expect(resolveStatus(makeGame({ league: 'nhl', sportType: 'hockey', period: 4, clockSeconds: 200 }), false, t)).toEqual({ text: 'OT', clock: '3:20' });
		expect(resolveStatus(makeGame({ league: 'nfl', sportType: 'football', period: 4, clockSeconds: 95 }), false, t)).toEqual({ text: 'Q4', clock: '1:35' });
		expect(resolveStatus(makeGame({ league: 'epl', sportType: 'soccer', period: 2, clockSeconds: 62 * 60 }), false, t)).toEqual({ text: '2H', clock: '62\'' });
		expect(resolveStatus(makeGame({ league: 'epl', sportType: 'soccer', period: 2, clockSeconds: 95 * 60 }), false, t)).toEqual({ text: '2H', clock: '95\'' });
		expect(resolveStatus(makeGame({ league: 'epl', sportType: 'soccer', period: 3, clockSeconds: 98 * 60 }), false, t)).toEqual({ text: 'ET1', clock: '98\'' });
		expect(resolveStatus(makeGame(), false, t)).toEqual({ text: 'Q3', clock: '6:40' });
		expect(resolveStatus(makeGame({ period: 5 }), false, t)).toEqual({ text: 'OT', clock: '6:40' });
		const baseball = resolveStatus(makeGame({ league: 'mlb', sportType: 'baseball', period: 7 }), true, t);
		expect(baseball.text).toBe('Inn 7');
		expect(baseball.clock).toBeUndefined();
	});

	test('says halftime or which quarter ended in place of a frozen clock, and intermission for hockey', () => {
		const halftime = resolveStatus(makeGame({ intermission: true, period: 2 }), false, t);
		expect(halftime.text).toBe('Halftime');
		expect(halftime.clock).toBeUndefined();
		const thirdQuarter = resolveStatus(makeGame({ intermission: true, period: 3 }), false, t);
		expect(thirdQuarter.text).toBe('End of Q3');
		expect(thirdQuarter.clock).toBeUndefined();
		const firstQuarter = resolveStatus(makeGame({ league: 'nfl', sportType: 'football', intermission: true, period: 1 }), false, t);
		expect(firstQuarter.text).toBe('End of Q1');
		expect(firstQuarter.clock).toBeUndefined();
		const hockey = resolveStatus(makeGame({ league: 'nhl', sportType: 'hockey', period: 2, clockSeconds: 0, intermission: true }), false, t);
		expect(hockey).toEqual({ text: 'Intermission' });
		expect(resolveStatus(makeGame({ league: 'nhl', sportType: 'hockey', intermission: true, period: 1 }), false, t).text).toBe('Intermission');
	});

	test('a delay outranks the clock and keeps ESPN\'s description, with a shared label when there is none', () => {
		const described = resolveStatus(makeGame({ delayed: true, delayDescription: 'Rain Delay', intermission: true }), false, t);
		expect(described.text).toBe('Rain Delay');
		expect(described.clock).toBeUndefined();
		const plain = resolveStatus(makeGame({ delayed: true }), false, t);
		expect(plain.text).toBe('Delay');
		expect(plain.clock).toBeUndefined();
	});

	test('reads Final once the game is over and nothing before tip-off', () => {
		const final = resolveStatus(makeGame({ status: 'post' }), false, t);
		expect(final.text).toBe('Final');
		expect(final.clock).toBeUndefined();
		expect(resolveStatus(makeGame({ status: 'post', finalPeriodSuffix: 'OT' }), false, t).text).toBe('Final/OT');
		expect(resolveStatus(makeGame({ status: 'pre' }), false, t).text).toBe('');
	});
});

describe('bonusKind', () => {
	test('reads DOUBLE as the bonus everywhere but men\'s college basketball, and is nothing for a team that is not in it', () => {
		expect(bonusKind({ bonus: 'double' }, 'nba')).toBe('bonus');
		expect(bonusKind({ bonus: 'double' }, 'ncaaw')).toBe('bonus');
		expect(bonusKind({ bonus: 'double' }, 'ncaab')).toBe('double');
		expect(bonusKind({ bonus: 'bonus' }, 'ncaab')).toBe('bonus');
		expect(bonusKind({ foulsToGive: 2, timeoutsLeft: 3 }, 'nba')).toBeUndefined();
	});
});

describe('red card lines', () => {
	const soccer = makeGame({
		league: 'mls',
		sportType: 'soccer',
		homeTeam: { id: '183', name: 'Atlanta United FC', abbreviation: 'ATL', score: 1 },
		awayTeam: { id: '20232', name: 'Inter Miami CF', abbreviation: 'MIA', score: 1 },
	});

	test('prints the minute a match clock would', () => {
		expect(formatMatchMinute({ teamId: '183', minute: 1580 / 60 }, t)).toBe('27\'');
		expect(formatMatchMinute({ teamId: '183', minute: 1620 / 60 }, t)).toBe('27\'');
		expect(formatMatchMinute({ teamId: '183', minute: 0 }, t)).toBe('1\'');
		expect(formatMatchMinute({ teamId: '183', minute: 90, addedMinutes: 6 }, t)).toBe('90+6\'');
	});

	test('names the player and the team, and leaves out whatever our sources did not send', () => {
		expect(describeRedCard({ teamId: '20232', minute: 90, addedMinutes: 6, player: 'Santiago Morales' }, soccer, t)).toBe('90+6\' Santiago Morales, Inter Miami CF');
		expect(describeRedCard({ teamId: '183', minute: 64.5 }, soccer, t)).toBe('65\' Atlanta United FC');
		expect(describeRedCard({ teamId: '999', minute: 64.5, player: 'Somebody' }, soccer, t)).toBe('65\' Somebody');
	});
});
describe('describeScorers', () => {
	test('puts each scorer on one line with every minute they scored in', () => {
		expect(describeScorers([
			{ teamId: '368', minute: 55.6, player: 'Barry' },
			{ teamId: '368', minute: 60.4, player: 'Barry' },
			{ teamId: '368', minute: 80.2, player: 'Dewsbury-Hall' },
		], t)).toEqual(['Barry 56\', 61\'', 'Dewsbury-Hall 81\'']);
	});

	test('marks penalties and own goals, and keeps two players who share a surname apart', () => {
		expect(describeScorers([
			{ teamId: '331', minute: 3.2, player: 'Silva', ownGoal: true },
			{ teamId: '331', minute: 23.1, player: 'Kane', penalty: true },
			{ teamId: '331', minute: 66.5, player: 'Kane' },
			{ teamId: '331', minute: 90, addedMinutes: 3, player: 'Silva' },
		], t)).toEqual(['Silva 4\' (OG)', 'Kane 24\' (P), 67\'', 'Silva 90+3\'']);
		expect(describeScorers([{ teamId: '1', minute: 12 }], t)).toEqual(['12\'']);
	});
});
