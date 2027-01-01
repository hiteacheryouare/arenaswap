import type { Game, LeagueId, SessionRecording } from '@arenaswap/core/types';
import { createSessionRecorder, recordingLimitMs } from '../utils/sessionRecorder';

const game = (overrides: Partial<Game> = {}): Game => ({
	id: 'g1',
	league: 'nba' as LeagueId,
	sportType: 'basketball',
	status: 'in',
	homeTeam: { id: 'h', name: 'Home', abbreviation: 'HOM', score: 50 },
	awayTeam: { id: 'a', name: 'Away', abbreviation: 'AWY', score: 48 },
	period: 4,
	clockSeconds: 120,
	...overrides,
});

const nba = ['nba' as LeagueId];

const setup = () => {
	const lines: Record<string, unknown>[] = [];
	const saved: SessionRecording[] = [];
	const append = jest.fn(async (line: object) => { lines.push(line as Record<string, unknown>); });
	const clear = jest.fn(async () => { lines.length = 0; });
	const recorder = createSessionRecorder({ append, clear, save: async recording => { saved.push(recording); } });
	const poll = async (games: Game[], finals: Game[] = [], enabledLeagues = nba) => {
		recorder.recordPoll({ polledLeague: null, enabledLeagues, games, finals });
		await jest.advanceTimersByTimeAsync(1_000);
	};
	return { recorder, lines, saved, append, poll };
};

beforeEach(() => jest.useFakeTimers({ now: 1_000_000 }));
afterEach(() => jest.useRealTimers());

test('writes a live game in full when it changes, by id when it does not, and once more when it ends', async () => {
	const { recorder, lines, poll } = setup();
	await recorder.start();
	await poll([game()]);
	await poll([game()]);
	await poll([game({ clockSeconds: 90 })]);
	await poll([], [game({ status: 'post' })]);
	await poll([], [game({ status: 'post' })]);

	expect(lines[0]).toMatchObject({ t: 'meta', ts: 1_000_000 });
	expect(lines.slice(1)).toEqual([
		{ t: 'games', ts: 1_000_000, league: 'nba', games: [game()], unchanged: [] },
		{ t: 'games', ts: 1_001_000, league: 'nba', games: [], unchanged: ['g1'] },
		{ t: 'games', ts: 1_002_000, league: 'nba', games: [game({ clockSeconds: 90 })], unchanged: [] },
		{ t: 'games', ts: 1_003_000, league: 'nba', games: [game({ status: 'post' })], unchanged: [] },
	]);
});

test('writes nothing until it is turned on, and nothing after it is turned off', async () => {
	const { recorder, lines, saved, poll } = setup();
	await poll([game()]);
	recorder.recordSummary(game(), { boxscore: {} });
	expect(lines).toEqual([]);

	await recorder.start();
	await recorder.stop();
	await poll([game()]);
	expect(lines).toHaveLength(1);
	expect(saved.at(-1)).toEqual({ startedAt: 1_001_000, stoppedAt: 1_001_000 });
});

test('carries on after the worker restarts, clearing out a game that ended in between', async () => {
	const { recorder, lines, poll } = setup();
	recorder.restore({ startedAt: 900_000, stoppedAt: null });
	await poll([]);
	await poll([]);
	expect(lines).toEqual([{ t: 'games', ts: 1_000_000, league: 'nba', games: [], unchanged: [] }]);
	expect(recorder.current()).toEqual({ startedAt: 900_000, stoppedAt: null });
});

test('records a league that is not turned on, and clears it once its games are gone', async () => {
	const { recorder, lines, poll } = setup();
	await recorder.start();
	await poll([game()], [], []);
	await poll([], [], []);
	await poll([], [], []);
	expect(lines.slice(1)).toEqual([
		{ t: 'games', ts: 1_000_000, league: 'nba', games: [game()], unchanged: [] },
		{ t: 'games', ts: 1_001_000, league: 'nba', games: [], unchanged: [] },
	]);
});

test('keeps lines in order when an early one is slow to write', async () => {
	const { recorder, lines, append, poll } = setup();
	await recorder.start();
	append.mockImplementationOnce(async line => {
		await new Promise(resolve => setTimeout(resolve, 500));
		lines.push(line as Record<string, unknown>);
	});
	recorder.recordSummary(game(), { boxscore: { teams: [] }, article: 'left out' });
	await poll([game()]);

	expect(lines.map(line => line.t)).toEqual(['meta', 'summary', 'games']);
	expect(JSON.stringify(lines[1])).not.toContain('article');
});

test('stops by itself after a day, and when a line cannot be written', async () => {
	const { recorder, lines, append, poll } = setup();
	await recorder.start();
	jest.setSystemTime(1_000_000 + recordingLimitMs);
	await poll([game()]);
	expect(lines).toHaveLength(1);
	expect(recorder.current()?.stoppedAt).toBe(1_000_000 + recordingLimitMs);

	await recorder.start();
	jest.spyOn(console, 'warn').mockImplementation(() => {});
	append.mockRejectedValueOnce(new Error('disk full'));
	await poll([game()]);
	expect(recorder.current()?.stoppedAt).not.toBeNull();
});
