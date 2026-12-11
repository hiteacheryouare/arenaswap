import { computeWinProbVarianceScore, type WinProbabilityReading } from 'powerscore';
import { createWinProbabilityTracker, scoreboardWinProbabilityLeagues, summaryStillNeeded } from '../src/scoreboardWinProbability';
import type { Game, LeagueId } from '../src/types';

const liveGame = (over: Partial<Game> = {}): Game => ({
	id: 'g1',
	league: 'nfl' as LeagueId,
	sportType: 'football',
	status: 'in',
	homeTeam: { id: 'h', name: 'Home', abbreviation: 'HOM', score: 7 },
	awayTeam: { id: 'a', name: 'Away', abbreviation: 'AWY', score: 3 },
	period: 2,
	clockSeconds: 400,
	homeWinProbability: 0.6,
	lastPlayId: 'play-1',
	...over,
});

const roundTrip = <T>(value: T): unknown => JSON.parse(JSON.stringify(value));

const probabilitiesOf = (line: WinProbabilityReading[] | undefined) => line?.map(reading => reading.homeWinProbability);

const readingsAt = (probabilities: number[], until = 0.5): WinProbabilityReading[] => (
	probabilities.map((homeWinProbability, i) => ({ homeWinProbability, progress: (until * (i + 1)) / probabilities.length }))
);

describe('building the line from our own polls', () => {
	test('keeps one reading per play, however many polls land on it', () => {
		const tracker = createWinProbabilityTracker();
		tracker.record([liveGame()]);
		tracker.record([liveGame()]);
		tracker.record([liveGame({ homeWinProbability: 0.65, lastPlayId: 'play-2' })]);
		tracker.record([liveGame({ homeWinProbability: 0.65, lastPlayId: 'play-2' })]);
		tracker.record([liveGame({ homeWinProbability: 0.65, lastPlayId: 'play-3' })]);

		expect(probabilitiesOf(tracker.historyOf('g1'))).toEqual([0.6, 0.65, 0.65]);

		const flat = createWinProbabilityTracker();
		['p1', 'p2', 'p3', 'p4', 'p5'].forEach(lastPlayId => flat.record([liveGame({ homeWinProbability: 0.999, lastPlayId })]));
		expect(flat.historyOf('g1')).toHaveLength(5);

		const noPlayId = createWinProbabilityTracker();
		[0.5, 0.5, 0.55, 0.55, 0.5].forEach(homeWinProbability => noPlayId.record([liveGame({ homeWinProbability, lastPlayId: undefined })]));
		expect(probabilitiesOf(noPlayId.historyOf('g1'))).toEqual([0.5, 0.55, 0.5]);
	});

	test('stamps each reading with how far into the game its play came', () => {
		const tracker = createWinProbabilityTracker();
		tracker.record([liveGame({ period: 2, clockSeconds: 450 })]);
		tracker.record([liveGame({ period: 5, clockSeconds: 300, lastPlayId: 'ot-1' })]);
		const [secondQuarter, overtime] = tracker.historyOf('g1')!;
		expect(secondQuarter!.progress).toBeCloseTo(1.5 / 4);
		expect(overtime!.progress).toBeCloseTo(1 + 300 / 3600);
	});

	test('keeps each game on its own line and forgets one that is no longer live', () => {
		const tracker = createWinProbabilityTracker();
		tracker.record([liveGame(), liveGame({ id: 'g2', homeWinProbability: 0.2, lastPlayId: 'x-1' })]);
		expect(probabilitiesOf(tracker.historyOf('g1'))).toEqual([0.6]);
		expect(probabilitiesOf(tracker.historyOf('g2'))).toEqual([0.2]);
		tracker.retainOnly(new Set(['g2']));
		expect(tracker.historyOf('g1')).toBeUndefined();
		expect(probabilitiesOf(tracker.historyOf('g2'))).toEqual([0.2]);
	});

	test('only live games in a league whose scoreboard we trust are read', () => {
		const tracker = createWinProbabilityTracker();
		tracker.record([
			liveGame({ id: 'mlb', league: 'mlb' as LeagueId, sportType: 'baseball' }),
			liveGame({ id: 'nba', league: 'nba' as LeagueId, sportType: 'basketball' }),
			liveGame({ id: 'final', status: 'post' }),
			liveGame({ id: 'bare', homeWinProbability: undefined }),
		]);
		['mlb', 'nba', 'final', 'bare'].forEach(id => expect(tracker.historyOf(id)).toBeUndefined());
	});

	test('a fourth quarter that swings back and forth earns the volatility bonus', () => {
		const tracker = createWinProbabilityTracker();
		for (let i = 0; i < 24; i++) {
			tracker.record([liveGame({ period: 4, clockSeconds: 880 - i * 30, homeWinProbability: i % 2 === 0 ? 0.35 : 0.65, lastPlayId: `p${i}` })]);
		}
		expect(computeWinProbVarianceScore(tracker.historyOf('g1')!)).toBeGreaterThan(0);
	});

	test('a game that runs long keeps its most recent plays', () => {
		const tracker = createWinProbabilityTracker();
		for (let i = 0; i < 700; i++) tracker.record([liveGame({ homeWinProbability: i / 1000, lastPlayId: `p${i}` })]);
		const line = tracker.historyOf('g1')!;
		expect(line).toHaveLength(600);
		expect(line[line.length - 1]!.homeWinProbability).toBe(0.699);
	});
});

describe('picking up a game after its first play', () => {
	const fullLine = readingsAt(Array.from({ length: 20 }, (_, i) => 0.5 + (i % 3) / 100));

	test('the summary\'s longer line replaces what the tracker has seen, and polls carry on from it', () => {
		const tracker = createWinProbabilityTracker();
		tracker.record([liveGame({ homeWinProbability: 0.7, lastPlayId: 'p20' })]);
		tracker.adopt('g1', fullLine);
		expect(tracker.historyOf('g1')).toEqual(fullLine);

		tracker.record([liveGame({ homeWinProbability: 0.7, lastPlayId: 'p20' })]);
		tracker.record([liveGame({ homeWinProbability: 0.72, lastPlayId: 'p21' })]);
		expect(probabilitiesOf(tracker.historyOf('g1'))).toEqual([...probabilitiesOf(fullLine)!, 0.72]);
	});

	test('a summary line is adopted only when it adds something, and still respects the cap', () => {
		const unseen = createWinProbabilityTracker();
		unseen.adopt('g1', fullLine);
		expect(unseen.historyOf('g1')).toBeUndefined();

		const shorter = createWinProbabilityTracker();
		fullLine.forEach(({ homeWinProbability }, i) => shorter.record([liveGame({ homeWinProbability, lastPlayId: `p${i}` })]));
		shorter.adopt('g1', readingsAt([0.1, 0.2]));
		expect(probabilitiesOf(shorter.historyOf('g1'))).toEqual(probabilitiesOf(fullLine));

		const long = createWinProbabilityTracker();
		long.record([liveGame()]);
		long.adopt('g1', readingsAt(Array.from({ length: 800 }, (_, i) => i / 1000)));
		expect(long.historyOf('g1')).toHaveLength(600);
		expect(long.historyOf('g1')![599]!.homeWinProbability).toBe(0.799);
	});
});

// Quirk: MV3 ends the worker whenever it idles.
describe('a worker restart in the middle of a game', () => {
	test('the line comes back and carries on without counting the last play twice', () => {
		const before = createWinProbabilityTracker();
		['p1', 'p2', 'p3'].forEach((lastPlayId, i) => before.record([liveGame({ homeWinProbability: 0.5 + i / 10, lastPlayId })]));

		const after = createWinProbabilityTracker();
		after.hydrate(roundTrip(before.serialize()));
		expect(after.historyOf('g1')).toEqual(before.historyOf('g1'));

		after.record([liveGame({ homeWinProbability: 0.7, lastPlayId: 'p3' })]);
		after.record([liveGame({ homeWinProbability: 0.8, lastPlayId: 'p4' })]);
		after.record([liveGame({ homeWinProbability: 0.8, lastPlayId: 'p4' })]);
		expect(probabilitiesOf(after.historyOf('g1'))).toEqual([0.5, 0.6, 0.7, 0.8]);
	});

	test('whatever is not a reading, or predates game time on readings, is dropped on the way back in', () => {
		const tracker = createWinProbabilityTracker();
		const good = { homeWinProbability: 0.4, progress: 0.2 };
		tracker.hydrate({ g1: [good, null, 'x', { homeWinProbability: Number.NaN, progress: 0.3 }, { homeWinProbability: 0.6 }], g2: 'nope', g3: [] });
		expect(tracker.historyOf('g1')).toEqual([good]);
		expect(tracker.historyOf('g2')).toBeUndefined();
		expect(tracker.historyOf('g3')).toBeUndefined();

		tracker.hydrate(undefined);
		expect(tracker.historyOf('g1')).toBeUndefined();

		tracker.hydrate({ g1: [0.4, 0.5, 0.6] });
		expect(tracker.historyOf('g1')).toBeUndefined();
	});
});

describe('when the summary is still worth fetching', () => {
	const settled = { hasScoreboardReadings: true, hasSummaryLine: true, hasRosteredPlayer: false };
	const football = { league: 'nfl' as LeagueId, sportType: 'football' as const };

	test('the summary is fetched until everything it adds is in hand', () => {
		expect(summaryStillNeeded(football, settled)).toBe(false);
		expect(summaryStillNeeded(football, { ...settled, hasScoreboardReadings: false })).toBe(true);
		expect(summaryStillNeeded(football, { ...settled, hasSummaryLine: false })).toBe(true);
		expect(summaryStillNeeded(football, { ...settled, hasRosteredPlayer: true })).toBe(true);
		expect(summaryStillNeeded({ league: 'nhl' as LeagueId, sportType: 'hockey' }, settled)).toBe(true);
		expect(scoreboardWinProbabilityLeagues.has('nhl' as LeagueId)).toBe(false);
		expect(summaryStillNeeded({ league: 'nba' as LeagueId, sportType: 'basketball' }, settled)).toBe(true);
	});
});
