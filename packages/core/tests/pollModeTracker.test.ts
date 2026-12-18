import { createPollModeTracker } from '../src/pollModeTracker';
import { pollDormantThresholdPolls } from '../src/constants';

describe('createPollModeTracker', () => {
	const empties = (tracker: ReturnType<typeof createPollModeTracker>, leagueId: 'nba' | 'nhl', count: number) => {
		for (let i = 0; i < count; i++) {
			tracker.recordPollResult(leagueId, false);
		}
	};

	test('a league goes dormant after the threshold of consecutive empty polls, not before', () => {
		const tracker = createPollModeTracker();
		expect(tracker.getMode('nba')).toBe('eager');
		expect(tracker.getMode('nhl')).toBe('eager');
		empties(tracker, 'nba', 1);
		expect(tracker.getMode('nba')).toBe('eager');
		empties(tracker, 'nba', 1);
		expect(tracker.getMode('nba')).toBe('dormant');
		empties(tracker, 'nba', 1);
		expect(tracker.getMode('nba')).toBe('dormant');

		const afterLive = createPollModeTracker();
		afterLive.recordPollResult('nba', true);
		empties(afterLive, 'nba', 2);
		expect(afterLive.getMode('nba')).toBe('dormant');

		const atThreshold = createPollModeTracker();
		empties(atThreshold, 'nba', pollDormantThresholdPolls);
		expect(atThreshold.getMode('nba')).toBe('dormant');

		const belowThreshold = createPollModeTracker();
		empties(belowThreshold, 'nba', pollDormantThresholdPolls - 1);
		expect(belowThreshold.getMode('nba')).toBe('eager');
	});

	test('a live result wakes a dormant league and it needs fresh empties to sleep again', () => {
		const tracker = createPollModeTracker();
		empties(tracker, 'nba', 2);
		expect(tracker.getMode('nba')).toBe('dormant');
		tracker.recordPollResult('nba', true);
		expect(tracker.getMode('nba')).toBe('eager');
		empties(tracker, 'nba', 1);
		expect(tracker.getMode('nba')).toBe('eager');
		empties(tracker, 'nba', 2);
		expect(tracker.getMode('nba')).toBe('dormant');

		const untracked = createPollModeTracker();
		expect(() => untracked.recordPollResult('nhl', true)).not.toThrow();
		expect(untracked.getMode('nhl')).toBe('eager');
	});

	test('leagues are isolated from each other', () => {
		const tracker = createPollModeTracker();
		empties(tracker, 'nba', 2);
		expect(tracker.getMode('nba')).toBe('dormant');
		expect(tracker.getMode('nhl')).toBe('eager');

		const waking = createPollModeTracker();
		empties(waking, 'nhl', 2);
		empties(waking, 'nba', 2);
		waking.recordPollResult('nba', true);
		expect(waking.getMode('nba')).toBe('eager');
		expect(waking.getMode('nhl')).toBe('dormant');

		const alternating = createPollModeTracker();
		empties(alternating, 'nba', 1);
		empties(alternating, 'nhl', 1);
		empties(alternating, 'nba', 1);
		expect(alternating.getMode('nba')).toBe('dormant');
		expect(alternating.getMode('nhl')).toBe('eager');
	});

	test('reset(leagueId) returns that league to eager, leaves the others, and needs fresh empties to sleep again', () => {
		const tracker = createPollModeTracker();
		empties(tracker, 'nba', 2);
		empties(tracker, 'nhl', 2);
		tracker.reset('nba');
		expect(tracker.getMode('nba')).toBe('eager');
		expect(tracker.getMode('nhl')).toBe('dormant');
		empties(tracker, 'nba', 1);
		expect(tracker.getMode('nba')).toBe('eager');
		empties(tracker, 'nba', 1);
		expect(tracker.getMode('nba')).toBe('dormant');
		expect(() => createPollModeTracker().reset('nba')).not.toThrow();
	});

	test('reset() with no arg clears all leagues', () => {
		const tracker = createPollModeTracker();
		tracker.recordPollResult('nba', false);
		tracker.recordPollResult('nba', false);
		tracker.recordPollResult('nhl', false);
		tracker.recordPollResult('nhl', false);
		tracker.reset();
		expect(tracker.getMode('nba')).toBe('eager');
		expect(tracker.getMode('nhl')).toBe('eager');
	});
});

describe('createPollModeTracker hebetudinous mode', () => {
	const now = Date.UTC(2026, 8, 11, 12, 0, 0);
	const minutes = (n: number) => now + n * 60_000;
	const hours = (n: number) => now + n * 60 * 60_000;
	const days = (n: number) => now + n * 24 * 60 * 60_000;

	const quiet = (tracker: ReturnType<typeof createPollModeTracker>, nextStartMs?: number | null) => {
		tracker.recordPollResult('mlb', false, nextStartMs, now);
		tracker.recordPollResult('mlb', false, nextStartMs, now);
	};

	const quietWithLookahead = (nextStartMs: number | null) => {
		const tracker = createPollModeTracker();
		quiet(tracker);
		tracker.recordLookahead('mlb', nextStartMs, now);
		return tracker;
	};

	test('a league stays on the dormant beat when nobody asked or a kickoff is within a day', () => {
		const unasked = createPollModeTracker();
		quiet(unasked);
		expect(unasked.getMode('mlb', now)).toBe('dormant');
		for (const start of [minutes(45), hours(5), hours(19), days(1)]) {
			expect(quietWithLookahead(start).getMode('mlb', now)).toBe('dormant');
		}
	});

	test('a league falls asleep when nothing is near', () => {
		for (const start of [null, days(9), days(1) + 1]) {
			expect(quietWithLookahead(start).getMode('mlb', now)).toBe('hebetudinous');
		}
	});

	test('a sleeping league wakes as its kickoff comes inside the horizon', () => {
		const tracker = quietWithLookahead(days(3));
		expect(tracker.getMode('mlb', now)).toBe('hebetudinous');
		expect(tracker.getMode('mlb', days(2))).toBe('dormant');
	});

	test('a live game beats a schedule saying there is nothing on', () => {
		const tracker = quietWithLookahead(null);
		expect(tracker.getMode('mlb', now)).toBe('hebetudinous');
		tracker.recordPollResult('mlb', true, undefined, now);
		expect(tracker.getMode('mlb', now)).toBe('eager');

		const polling = createPollModeTracker();
		polling.recordLookahead('mlb', null, now);
		expect(polling.getMode('mlb', now)).toBe('eager');
	});

	test('the lookahead is spent only when it is worth a request', () => {
		const eager = createPollModeTracker();
		eager.recordPollResult('mlb', false, undefined, now);
		expect(eager.needsLookahead('mlb', now)).toBe(false);

		const unknown = createPollModeTracker();
		quiet(unknown);
		expect(unknown.needsLookahead('mlb', now)).toBe(true);

		const known = quietWithLookahead(null);
		expect(known.needsLookahead('mlb', now)).toBe(false);
		expect(known.needsLookahead('mlb', hours(5))).toBe(false);
		expect(known.needsLookahead('mlb', hours(6))).toBe(true);

		const named = quietWithLookahead(minutes(30));
		expect(named.needsLookahead('mlb', minutes(29))).toBe(false);
		expect(named.needsLookahead('mlb', minutes(31))).toBe(true);
	});

	test('what a poll says about the schedule: a found kickoff counts, no kickoff does not erase, a nearer one replaces', () => {
		const found = createPollModeTracker();
		quiet(found, hours(6));
		expect(found.needsLookahead('mlb', now)).toBe(false);
		expect(found.getMode('mlb', now)).toBe('dormant');

		const established = quietWithLookahead(hours(6));
		established.recordPollResult('mlb', false, null, now);
		expect(established.getNextStartMs('mlb', now)).toBe(hours(6));
		expect(established.needsLookahead('mlb', now)).toBe(false);

		const sleeper = quietWithLookahead(days(9));
		expect(sleeper.getMode('mlb', now)).toBe('hebetudinous');
		sleeper.recordPollResult('mlb', false, minutes(20), now);
		expect(sleeper.getMode('mlb', now)).toBe('dormant');
	});

	test('the schedule reports nothing before anyone asked, null after an empty answer, and nothing once it ages out', () => {
		expect(createPollModeTracker().getNextStartMs('mlb', now)).toBeUndefined();
		const tracker = createPollModeTracker();
		tracker.recordLookahead('mlb', null, now);
		expect(tracker.getNextStartMs('mlb', now)).toBeNull();
		expect(tracker.getNextStartMs('mlb', hours(6))).toBeUndefined();
	});

	test('reset returns a sleeping league to eager but keeps its schedule', () => {
		const tracker = quietWithLookahead(null);
		tracker.reset();
		expect(tracker.getMode('mlb', now)).toBe('eager');
		expect(tracker.needsLookahead('mlb', now)).toBe(false);
		expect(tracker.getNextStartMs('mlb', now)).toBeNull();

		const again = quietWithLookahead(null);
		again.reset('mlb');
		quiet(again);
		expect(again.getMode('mlb', now)).toBe('hebetudinous');
	});

	test('one league asleep says nothing about another', () => {
		const tracker = quietWithLookahead(null);
		tracker.recordPollResult('nba', false, undefined, now);
		tracker.recordPollResult('nba', false, undefined, now);
		expect(tracker.getMode('mlb', now)).toBe('hebetudinous');
		expect(tracker.getMode('nba', now)).toBe('dormant');
	});
});
