import type { Game } from '@arenaswap/core/types';
import { createSinceYouLeft } from '../utils/sinceYouLeft';

const nhl = (id: string, home: number, away: number, status: Game['status'] = 'in'): Game => ({
	id,
	league: 'nhl',
	sportType: 'hockey',
	status,
	homeTeam: { id: `${id}-h`, name: 'Home', abbreviation: 'HOM', score: home },
	awayTeam: { id: `${id}-a`, name: 'Away', abbreviation: 'AWY', score: away },
});

const summary = (gameId: string, ...scores: [number, number][]) => ({
	plays: scores.map(([home, away], index) => ({
		scoringPlay: true, homeScore: home, awayScore: away, team: { id: `${gameId}-${index % 2 ? 'a' : 'h'}` }, period: { number: 2 }, clock: { displayValue: '5:00' },
	})),
});

const tracker = (fetchSummary: (game: Game) => Promise<unknown> = () => Promise.resolve(undefined)) => {
	const saved: unknown[] = [];
	const since = createSinceYouLeft({ fetchSummary, save: stored => { saved.push(structuredClone(stored)); return Promise.resolve(); }, now: () => 5_000, waitMs: 50 });
	return { since, saved };
};

describe('remembering where you left a game', () => {
	test('uses the summary the worker already has, with no request of its own', async () => {
		const fetchSummary = jest.fn();
		const { since } = tracker(fetchSummary);
		await since.leave([nhl('g', 1, 0)]);
		since.ingestSummary(nhl('g', 2, 1), summary('g', [1, 0], [1, 1], [2, 1]));
		const catchUp = await since.arrive(nhl('g', 2, 1));
		expect(catchUp?.plays.map(play => `${play.homeScore}-${play.awayScore}`)).toEqual(['1-1', '2-1']);
		expect(fetchSummary).not.toHaveBeenCalled();
	});

	test('fetches a fresh summary when the one it has is behind the score', async () => {
		const fetchSummary = jest.fn().mockResolvedValue(summary('g', [1, 0], [2, 0]));
		const { since } = tracker(fetchSummary);
		await since.leave([nhl('g', 1, 0)]);
		since.ingestSummary(nhl('g', 1, 0), summary('g', [1, 0]));
		expect((await since.arrive(nhl('g', 2, 0)))?.plays).toHaveLength(1);
		expect(fetchSummary).toHaveBeenCalledTimes(1);
	});

	test('falls back to the score change rather than hold up the notification for a slow summary', async () => {
		const { since } = tracker(() => new Promise(() => {}));
		await since.leave([nhl('g', 1, 0)]);
		expect(await since.arrive(nhl('g', 3, 0))).toMatchObject({ from: { home: 1, away: 0 }, to: { home: 3, away: 0 }, plays: [] });
	});

	test('forgets a game once you are back on it, and replaces the list on the next switch', async () => {
		const { since } = tracker();
		await since.leave([nhl('g', 1, 0)]);
		expect(await since.arrive(nhl('g', 2, 0))).not.toBeNull();
		expect(await since.arrive(nhl('g', 3, 0))).toBeNull();
		expect(since.current()).toBeNull();
	});

	test('counts a Multiview box as watching, so a boxed game has nothing to catch up on', async () => {
		const { since } = tracker();
		await since.leave([nhl('boxed', 0, 0), nhl('other', 0, 0)]);
		await since.watch(['boxed']);
		expect(await since.arrive(nhl('boxed', 1, 0))).toBeNull();
	});

	test('only remembers live games, and drops what ended or left the slate', async () => {
		const { since } = tracker();
		await since.leave([nhl('final', 3, 2, 'post'), nhl('live', 1, 1)]);
		since.retainOnly(new Set());
		expect(await since.arrive(nhl('live', 2, 1))).toBeNull();
	});

	test('picks up where it was after the worker restarts', async () => {
		const first = tracker();
		await first.since.leave([nhl('g', 1, 0)]);
		const { since } = tracker();
		since.restore(first.saved.at(-1));
		expect(await since.arrive(nhl('g', 2, 0))).toMatchObject({ from: { home: 1, away: 0 } });
		since.restore({ left: 'garbage', catchUp: { gameId: 3 } });
		expect(since.current()).toBeNull();
	});

	test('clears the detail list once it has been seen, but only for its own game', async () => {
		const { since } = tracker();
		await since.leave([nhl('g', 1, 0)]);
		await since.arrive(nhl('g', 2, 0));
		await since.seen('other');
		expect(since.current()?.gameId).toBe('g');
		await since.seen('g');
		expect(since.current()).toBeNull();
	});
});
