import { liveScoreFor, scoreTape, type TapeFrame } from '../src';
import { createDefaultUserPreferences } from '../src/constants';
import type { Game } from '../src/types';

const start = Date.UTC(2027, 0, 1, 18);
const minute = 60_000;

const gameAt = (period: number, clockSeconds: number, home: number, away: number): Game => ({
	id: 'g', league: 'nba', sportType: 'basketball', status: 'in', period, clockSeconds,
	homeTeam: { id: 'h', name: 'Home', abbreviation: 'HOM', score: home }, awayTeam: { id: 'a', name: 'Away', abbreviation: 'AWY', score: away },
});

const tape: TapeFrame[] = [
	{ at: start, game: gameAt(1, 720, 0, 0) },
	{ at: start + 5 * minute, game: gameAt(1, 420, 30, 2) },
	{ at: start + 120 * minute, game: gameAt(4, 30, 100, 99) },
	{ at: start + 121 * minute, game: { ...gameAt(4, 0, 100, 101), status: 'post' } },
];

const score = () => scoreTape(tape, input => liveScoreFor(input, createDefaultUserPreferences(), 0));

test('a one-point finish outscores the rout before it', () => {
	const scored = score();
	const totalAt = (at: number) => scored.findLast(frame => frame.at <= at)?.score?.total ?? 0;
	expect(totalAt(start + 120 * minute)).toBeGreaterThan(totalAt(start + 10 * minute) + 20);
});

test('a long gap between plays is still scored as it passes, and the final has no live score', () => {
	const scored = score();
	expect(scored.filter(frame => frame.at > start && frame.at < start + 5 * minute)).toHaveLength(14);
	expect(scored.at(-1)).toEqual({ at: start + 121 * minute, game: tape.at(-1)!.game });
	expect(scored.every((frame, index) => index === 0 || frame.at >= scored[index - 1]!.at)).toBe(true);
});
