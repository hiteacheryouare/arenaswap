import type { Game } from '@arenaswap/core/types';
import { lightsScoreEvent, resolveLightsMood, winnerOf } from '../utils/holidayLightsMood';

const team = (id: string, score: number) => ({ id, name: id, abbreviation: id, score });

const game = (away: number, home: number, over: Partial<Game> = {}): Game => ({
	id: 'g',
	league: 'nba',
	sportType: 'basketball',
	status: 'in',
	period: 2,
	clockSeconds: 400,
	awayTeam: team('BOS', away),
	homeTeam: team('LAL', home),
	...over,
});

describe('resolveLightsMood', () => {
	it('twinkles through an ordinary stretch of play', () => {
		expect(resolveLightsMood(game(40, 36), 0, 0)).toBe('resting');
	});

	it('goes to the break wave whenever the clock stops for a while', () => {
		expect(resolveLightsMood(game(40, 36, { intermission: true }), 0, 0)).toBe('break');
		expect(resolveLightsMood(game(40, 36), 0, 15)).toBe('break');
	});

	it('leaves a between-innings status to the commercial detector', () => {
		const inning = game(3, 2, { league: 'mlb', sportType: 'baseball', intermission: true });
		expect(resolveLightsMood(inning, 0, 0)).toBe('resting');
		expect(resolveLightsMood(inning, 0, 15)).toBe('break');
	});

	it('alternates team colours on a tie, but not before anyone has scored', () => {
		expect(resolveLightsMood(game(50, 50), 0, 0)).toBe('tied');
		expect(resolveLightsMood(game(0, 0), 0, 0)).toBe('resting');
	});

	it('quickens only once the late-game signal is past what a fringe margin reaches', () => {
		expect(resolveLightsMood(game(100, 98, { period: 4 }), 22, 0)).toBe('resting');
		expect(resolveLightsMood(game(100, 98, { period: 4 }), 23, 0)).toBe('crunch');
	});

	it('ranks overtime above a tie and crunch time, and a break above overtime', () => {
		expect(resolveLightsMood(game(110, 110, { period: 5 }), 38, 0)).toBe('overtime');
		expect(resolveLightsMood(game(110, 110, { period: 5, intermission: true }), 38, 0)).toBe('break');
	});

	it('holds a delay over everything, then a final over the live moods', () => {
		expect(resolveLightsMood(game(50, 50, { delayed: true, period: 5 }), 38, 15)).toBe('delayed');
		expect(resolveLightsMood(game(112, 115, { status: 'post', period: 5 }), 38, 0)).toBe('final');
	});

	it('stays quiet before tip-off and for a disrupted game', () => {
		expect(resolveLightsMood(game(0, 0, { status: 'pre' }), 0, 0)).toBe('resting');
		expect(resolveLightsMood(game(0, 0, { status: 'post', disruption: 'postponed' }), 0, 0)).toBe('resting');
	});
});

describe('lightsScoreEvent', () => {
	it('has nothing to say on the first look or when nobody scored', () => {
		expect(lightsScoreEvent(null, game(2, 0))).toBe(null);
		expect(lightsScoreEvent({ away: 2, home: 0 }, game(2, 0))).toBe(null);
	});

	it('names the scorer and whether the lead changed hands', () => {
		expect(lightsScoreEvent({ away: 10, home: 8 }, game(12, 8))).toEqual({ scorer: 'away', leadChange: false });
		expect(lightsScoreEvent({ away: 10, home: 11 }, game(13, 11))).toEqual({ scorer: 'away', leadChange: true });
		expect(lightsScoreEvent({ away: 0, home: 0 }, game(0, 1))).toEqual({ scorer: 'home', leadChange: true });
	});

	it('does not call a tying score a lead change', () => {
		expect(lightsScoreEvent({ away: 10, home: 12 }, game(12, 12))).toEqual({ scorer: 'away', leadChange: false });
	});

	it('credits whoever leads when both sides scored between polls', () => {
		expect(lightsScoreEvent({ away: 10, home: 10 }, game(12, 13))).toEqual({ scorer: 'home', leadChange: true });
	});
});

describe('winnerOf', () => {
	it('names the side ahead, and nobody on a draw', () => {
		expect(winnerOf(game(112, 115))).toBe('home');
		expect(winnerOf(game(1, 1))).toBe(null);
	});
});
