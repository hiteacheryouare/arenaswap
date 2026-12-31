import { normalizeUserPreferences, streamDelaySliderSteps } from '../src/preferences';
import { createStreamDelay, historyUpTo, streamDelayHorizonMs } from '../src/streamDelay';
import type { Game, LiveScore } from '../src/types';

const kickoff = Date.UTC(2026, 11, 28, 1, 0);
const second = 1000;

const game = (over: Partial<Game> = {}, home = 0, away = 0): Game => ({
	id: 'kc-buf',
	league: 'nfl',
	sportType: 'football',
	status: 'in',
	period: 4,
	clockSeconds: 120,
	startTime: new Date(kickoff).toISOString(),
	homeTeam: { id: 'buf', name: 'Bills', abbreviation: 'BUF', score: home },
	awayTeam: { id: 'kc', name: 'Chiefs', abbreviation: 'KC', score: away },
	...over,
});

const liveScore = (gameId: string, total: number, reason: string): LiveScore => ({
	gameId,
	total,
	closeness: 0,
	lateGame: 0,
	momentum: 0,
	leadChanges: 0,
	comeback: 0,
	signalsSubtotal: total,
	favoriteBonus: 0,
	favoriteTeamCount: 0,
	reason,
});

describe('a stream that runs 30 seconds behind', () => {
	const delay = 30 * second;

	test('shows the game as it stood 30 seconds ago, clock and PowerScore included', () => {
		const stream = createStreamDelay();
		const before = game({ clockSeconds: 150 }, 21, 21);
		const after = game({ clockSeconds: 118 }, 21, 24);
		stream.record([before], [liveScore(before.id, 61, 'close')], kickoff);
		stream.record([after], [liveScore(after.id, 88, 'leadChange')], kickoff + (20 * second));

		const shown = stream.slateAt([after], kickoff + (40 * second) - delay);
		expect(shown.games[0]).toBe(before);
		expect(shown.scores).toEqual([expect.objectContaining({ total: 61, reason: 'close' })]);

		const caughtUp = stream.slateAt([after], kickoff + (50 * second) - delay);
		expect(caughtUp.games[0]).toBe(after);
		expect(caughtUp.scores[0]?.total).toBe(88);
	});

	test('keeps a game live on screen until the final whistle reaches the stream', () => {
		const stream = createStreamDelay();
		const live = game({}, 24, 27);
		const final = game({ status: 'post', period: 4, clockSeconds: 0 }, 24, 27);
		stream.record([live], [liveScore(live.id, 90, 'late')], kickoff);
		stream.record([final], [], kickoff + (10 * second));

		const shown = stream.slateAt([final], kickoff + (25 * second) - delay);
		expect(shown.games[0]?.status).toBe('in');
		expect(shown.scores).toHaveLength(1);

		const ended = stream.slateAt([final], kickoff + (45 * second) - delay);
		expect(ended.games[0]?.status).toBe('post');
		expect(ended.scores).toEqual([]);
	});

	test('holds on to a final the slate has already dropped until it reaches the stream', () => {
		const stream = createStreamDelay();
		const live = game({}, 24, 27);
		const final = game({ status: 'post', clockSeconds: 0 }, 24, 30);
		const endedAt = kickoff + (10 * second);
		stream.record([live], [liveScore(live.id, 90, 'late')], kickoff);
		stream.record([], [], endedAt, [final]);
		stream.record([], [], endedAt + (15 * second), [{ ...final }]);

		const before = endedAt + (29 * second) - delay;
		expect(stream.slateAt(stream.finalsYetToAir([], before), before)).toEqual({ games: [live], scores: [expect.objectContaining({ total: 90 })] });
		expect(stream.finalsYetToAir([final], before)).toEqual([]);
		expect(stream.finalsYetToAir([], endedAt + (30 * second) - delay)).toEqual([]);

		stream.record([], [], endedAt + streamDelayHorizonMs + second, [{ ...final }]);
		expect(stream.frameFor(final.id, endedAt)).toBeUndefined();
	});

	test('never brings back a game that was over before it was first seen', () => {
		const stream = createStreamDelay();
		stream.record([], [], kickoff, [game({ status: 'post' })]);
		expect(stream.finalsYetToAir([], kickoff - delay)).toEqual([]);
	});

	test('holds a game at pregame until kickoff reaches the stream', () => {
		const stream = createStreamDelay();
		const pregame = game({ status: 'pre', period: 0 });
		const started = game({ period: 1, clockSeconds: 900 });
		stream.record([pregame], [], kickoff - (60 * second));
		stream.record([started], [liveScore(started.id, 20, 'start')], kickoff);

		const shown = stream.slateAt([started], kickoff + (5 * second) - delay);
		expect(shown.games[0]?.status).toBe('pre');
		expect(shown.scores).toEqual([]);
	});

	test('falls back to the oldest frame it has for a game it has only just seen', () => {
		const stream = createStreamDelay();
		const first = game({}, 7, 3);
		stream.record([first], [liveScore(first.id, 40, 'early')], kickoff);
		expect(stream.slateAt([first], kickoff - delay).games[0]).toBe(first);
	});

	test('shows a game it has never recorded as it is', () => {
		const stream = createStreamDelay();
		const unseen = game({ id: 'new' });
		expect(stream.slateAt([unseen], kickoff).games[0]).toBe(unseen);
		expect(stream.frameFor('new', kickoff)).toBeUndefined();
	});

	test('trims history charts back to the moment on screen', () => {
		const history = new Map([['kc-buf', [
			{ timestamp: kickoff, homeScore: 21, awayScore: 21 },
			{ timestamp: kickoff + (20 * second), homeScore: 21, awayScore: 24 },
		]]]);
		expect(historyUpTo(history, kickoff + (40 * second) - delay)['kc-buf']).toHaveLength(1);
		expect(historyUpTo(history, kickoff + (60 * second) - delay)['kc-buf']).toHaveLength(2);
		expect(historyUpTo(history, kickoff - delay)['kc-buf']).toHaveLength(1);
	});
});

describe('frames over a long game', () => {
	test('keep only what the longest delay can reach', () => {
		const stream = createStreamDelay();
		const pollMs = 10 * second;
		const polls = 60;
		for (let poll = 0; poll < polls; poll++) {
			const at = kickoff + (poll * pollMs);
			const current = game({ clockSeconds: 900 - poll }, poll, 0);
			stream.record([current], [liveScore(current.id, poll, 'tick')], at);
		}
		const lastPollAt = kickoff + ((polls - 1) * pollMs);
		const maxReach = stream.slateAt([], lastPollAt);
		expect(maxReach.games).toEqual([]);

		const atLongestDelay = stream.frameFor('kc-buf', lastPollAt - streamDelayHorizonMs);
		expect(atLongestDelay?.game.homeTeam.score).toBe(polls - 1 - (streamDelayHorizonMs / pollMs));

		const beyondHorizon = stream.frameFor('kc-buf', kickoff);
		expect(beyondHorizon).toBe(atLongestDelay);
	});

	test('forget a game once it leaves the slate', () => {
		const stream = createStreamDelay();
		const first = game();
		stream.record([first], [liveScore(first.id, 10, 'x')], kickoff);
		stream.record([], [], kickoff + second);
		expect(stream.frameFor(first.id, kickoff + second)).toBeUndefined();
	});

	test('skip a poll that changed nothing about an upcoming game', () => {
		const stream = createStreamDelay();
		const upcoming = game({ id: 'later', status: 'pre' });
		stream.record([upcoming], [], kickoff);
		stream.record([upcoming], [], kickoff + (200 * second));
		expect(stream.frameFor('later', kickoff)?.at).toBe(kickoff);
	});
});

describe('the stream delay setting', () => {
	test('keeps every value saved on the old slider', () => {
		for (const saved of [0, 15, 30, 45, 60, 90, 120, 180]) {
			expect(normalizeUserPreferences({ switchDelaySeconds: saved }).switchDelaySeconds).toBe(saved);
		}
	});

	test('lands a stream 20 seconds behind on 20, not 15', () => {
		expect(streamDelaySliderSteps).toContain(20);
		expect(normalizeUserPreferences({ switchDelaySeconds: 21 }).switchDelaySeconds).toBe(20);
	});

	test('leaves Switch cooldown on its own steps', () => {
		expect(normalizeUserPreferences({ cooldownSeconds: 20 }).cooldownSeconds).toBe(15);
	});
});
