import { pollDormantMaxMs, pollHebetudinousMaxMs, pollIntermissionMs, pollMaxEagerMs, pollMinEagerMs } from '../src/constants';
import { computeEagerIntervalMs, computeHebetudinousIntervalMs, computeLeagueIntervalMs, earliestUpcomingStartMs } from '../src/pollIntervalComputer';
import type { Game, PowerScoreResult } from '../src/types';

const makeGame = (overrides: Partial<Game> = {}): Game => ({
	id: 'g1',
	league: 'nba',
	sportType: 'basketball',
	homeTeam: { id: 'h', name: 'Home', abbreviation: 'HOM', score: 50 },
	awayTeam: { id: 'a', name: 'Away', abbreviation: 'AWY', score: 48 },
	period: 4,
	clockSeconds: 120,
	status: 'in',
	...overrides,
});

const makeScore = (gameId: string, total: number): PowerScoreResult => ({
	gameId,
	total,
	closeness: 0,
	lateGame: 0,
	momentum: 0,
	leadChanges: 0,
	comeback: 0,
	reason: 'test',
});

describe('computeEagerIntervalMs', () => {
	it('scales from the floor to the ceiling, clamped at both ends', () => {
		expect(computeEagerIntervalMs(100)).toBe(pollMinEagerMs);
		expect(computeEagerIntervalMs(0)).toBe(pollMaxEagerMs);
		expect(computeEagerIntervalMs(50)).toBe(
			Math.round(pollMaxEagerMs - 0.5 * (pollMaxEagerMs - pollMinEagerMs))
		);
		expect(computeEagerIntervalMs(-50)).toBe(pollMaxEagerMs);
		expect(computeEagerIntervalMs(150)).toBe(pollMinEagerMs);
	});
});

describe('computeLeagueIntervalMs', () => {
	it('polls at the slow rate when nothing is live, everything is in intermission, or everything is delayed', () => {
		expect(computeLeagueIntervalMs([], [])).toBe(pollMaxEagerMs);
		const intermission = [makeGame({ intermission: true }), makeGame({ id: 'g2', intermission: true })];
		expect(computeLeagueIntervalMs(intermission, [])).toBe(pollIntermissionMs);
		const delayed = [makeGame({ delayed: true }), makeGame({ id: 'g2', delayed: true })];
		expect(computeLeagueIntervalMs(delayed, [])).toBe(pollIntermissionMs);
	});

	it('ignores paused games when others are live', () => {
		const intermissionGame = makeGame({ id: 'g1', intermission: true });
		const activeGame = makeGame({ id: 'g2', intermission: false });
		expect(computeLeagueIntervalMs([intermissionGame, activeGame], [makeScore('g2', 80)])).toBe(computeEagerIntervalMs(80));
		const delayedGame = makeGame({ id: 'g1', delayed: true });
		const liveGame = makeGame({ id: 'g2' });
		expect(computeLeagueIntervalMs([delayedGame, liveGame], [makeScore('g1', 90), makeScore('g2', 40)])).toBe(computeEagerIntervalMs(40));
	});

	it('lets the busiest active game set the pace, reading a missing score as 0', () => {
		expect(computeLeagueIntervalMs([makeGame({ id: 'g1' })], [])).toBe(pollMaxEagerMs);
		const games = [makeGame({ id: 'g1' }), makeGame({ id: 'g2' })];
		const scores = [makeScore('g1', 30), makeScore('g2', 75)];
		expect(computeLeagueIntervalMs(games, scores)).toBe(computeEagerIntervalMs(75));
	});
});

describe('earliestUpcomingStartMs', () => {
	const now = Date.UTC(2026, 8, 11, 12, 0, 0);
	const at = (offsetMinutes: number) => new Date(now + offsetMinutes * 60_000).toISOString();

	test('nothing upcoming reads as nothing scheduled', () => {
		expect(earliestUpcomingStartMs([], now)).toBeNull();
		const slipped = [makeGame({ id: 'slipped', status: 'pre', startTime: at(-5) })];
		expect(earliestUpcomingStartMs(slipped, now)).toBeNull();
	});

	test('picks the earliest of several, whatever order they arrive in', () => {
		const games = [
			makeGame({ id: 'late', status: 'pre', startTime: at(400) }),
			makeGame({ id: 'soon', status: 'pre', startTime: at(90) }),
			makeGame({ id: 'mid', status: 'pre', startTime: at(200) }),
		];
		expect(earliestUpcomingStartMs(games, now)).toBe(now + 90 * 60_000);
	});

	test('ignores games that are already under way or over', () => {
		const games = [
			makeGame({ id: 'live', status: 'in', startTime: at(-40) }),
			makeGame({ id: 'done', status: 'post', startTime: at(-300) }),
			makeGame({ id: 'next', status: 'pre', startTime: at(150) }),
		];
		expect(earliestUpcomingStartMs(games, now)).toBe(now + 150 * 60_000);
	});

	test('a start ESPN sent as nonsense is skipped rather than thrown on', () => {
		const games = [
			makeGame({ id: 'bad', status: 'pre', startTime: 'later today' }),
			makeGame({ id: 'none', status: 'pre', startTime: undefined }),
			makeGame({ id: 'good', status: 'pre', startTime: at(75) }),
		];
		expect(earliestUpcomingStartMs(games, now)).toBe(now + 75 * 60_000);
	});
});

describe('computeHebetudinousIntervalMs', () => {
	const now = Date.UTC(2026, 8, 11, 12, 0, 0);
	const minutes = (n: number) => now + n * 60_000;
	const day = 24 * 60 * 60_000;

	test('nothing scheduled, or a kickoff days out, sleeps for the ceiling', () => {
		expect(computeHebetudinousIntervalMs(null, now)).toBe(pollHebetudinousMaxMs);
		expect(computeHebetudinousIntervalMs(now + 9 * 24 * 60 * 60_000, now)).toBe(pollHebetudinousMaxMs);
	});

	test('wakes as the kickoff comes inside the horizon', () => {
		expect(computeHebetudinousIntervalMs(now + day + 25 * 60_000, now)).toBe(25 * 60_000);
	});

	test('never sleeps for less than the dormant beat', () => {
		expect(computeHebetudinousIntervalMs(now + day + 60_000, now)).toBe(pollDormantMaxMs);
		expect(computeHebetudinousIntervalMs(minutes(90), now)).toBe(pollDormantMaxMs);
		expect(computeHebetudinousIntervalMs(minutes(-30), now)).toBe(pollDormantMaxMs);
	});

	test('is never faster than dormant nor slower than the ceiling, at any distance', () => {
		for (let m = -60; m <= 60 * 24 * 3; m += 7) {
			const interval = computeHebetudinousIntervalMs(minutes(m), now);
			expect(interval).toBeGreaterThanOrEqual(pollDormantMaxMs);
			expect(interval).toBeLessThanOrEqual(pollHebetudinousMaxMs);
		}
	});
});

describe('the floor the eager ramp scales down to', () => {
	it('pays the whole ramp from a different bottom, still scaling with PowerScore', () => {
		expect(computeEagerIntervalMs(100, 12_000)).toBe(12_000);
		expect(computeEagerIntervalMs(0, 12_000)).toBe(pollMaxEagerMs);
		expect(computeEagerIntervalMs(50, 12_000)).toBe(Math.round((pollMaxEagerMs + 12_000) / 2));
		const hot = computeEagerIntervalMs(90, 12_000);
		const middling = computeEagerIntervalMs(50, 12_000);
		const dull = computeEagerIntervalMs(10, 12_000);
		expect(hot).toBeLessThan(middling);
		expect(middling).toBeLessThan(dull);
		expect(hot).toBeGreaterThanOrEqual(12_000);
	});

	it('never returns anything under the floor, even above the ceiling', () => {
		const long = pollMaxEagerMs + 30_000;
		expect(computeEagerIntervalMs(100, long)).toBe(long);
		expect(computeEagerIntervalMs(0, long)).toBe(long);
		expect(computeLeagueIntervalMs([], [], long)).toBe(long);
		expect(computeLeagueIntervalMs([makeGame({ intermission: true })], [], long)).toBe(long);
	});

	it('carries the floor through the league interval', () => {
		const game = makeGame({ id: 'thriller' });
		const scores = [makeScore('thriller', 100)];
		expect(computeLeagueIntervalMs([game], scores, 12_000)).toBe(12_000);
		expect(computeLeagueIntervalMs([game], scores, 6_000)).toBe(6_000);
	});
});
