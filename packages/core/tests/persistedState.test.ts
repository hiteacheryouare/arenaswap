import { BackgroundStateSchema } from '../src/backgroundSchema';
import {
	isPowerScoreSnapshotLike,
	isScoreSnapshotLike,
	normalizeGameBoosts,
	normalizePowerScoreHistory,
	normalizeScoreHistory,
	normalizeScores,
} from '../src/typeGuards';
import type { BackgroundState, PowerScoreSnapshot, ScoreSnapshot } from '../src/types';

/* Quirk: MV3 ends the background worker about thirty seconds after the last event. */

const reload = <T>(value: T): unknown => JSON.parse(JSON.stringify(value));

const snapshotAsShipped = (over: Partial<PowerScoreSnapshot> = {}): PowerScoreSnapshot => ({
	gameId: 'game-1',
	timestamp: 1_764_000_000_000,
	total: 78,
	closeness: 22,
	lateGame: 18,
	momentum: 14,
	leadChanges: 9,
	comeback: 5,
	signalsSubtotal: 68,
	favoriteBonus: 10,
	favoriteTeamCount: 1,
	gameBoost: 0,
	scoringOpportunityBoost: 0,
	postseasonBoost: 0,
	reason: 'best game available',
	...over,
});

const scoreSnapshot = (over: Partial<ScoreSnapshot> = {}): ScoreSnapshot => ({
	gameId: 'game-1',
	timestamp: 1_764_000_000_000,
	homeScore: 88,
	awayScore: 85,
	...over,
});

describe('a worker restart with everything intact', () => {
	test('the whole state comes back the way it went in', () => {
		const written: BackgroundState = {
			games: [],
			scores: [],
			leagueLogos: { nba: 'https://a.espncdn.com/nba.png' },
			scoreHistory: { 'game-1': [scoreSnapshot()] },
			powerScoreHistory: { 'game-1': [snapshotAsShipped()] },
			gameBoosts: { 'game-1': 12 },
			onStandbyStream: true,
			standbyStreamTabId: 41,
			slateShedLeagues: ['nba', 'nhl'],
			leagueLastGoodAt: { nba: 1_760_000_000_000, nhl: 1_760_000_060_000 },
			stuckSince: { 'game-1': 1_760_000_000_000 },
			heldSwitch: { gameId: 'game-1', sport: 'basketball' },
			missingTabs: [{ url: 'https://standby.example/' }, { url: 'https://stream.example/1', gameId: 'game-1' }],
			hiddenResults: { gameIds: ['game-2'], teamKeys: ['nba:7'] },
			catchUp: {
				gameId: 'game-1',
				from: { home: 80, away: 81 },
				to: { home: 88, away: 85 },
				plays: [{ teamId: 'bos', homeScore: 84, awayScore: 81, kind: 'runs', points: 3, period: 7, topOfInning: false, swing: true }],
				more: 2,
			},
		};

		expect(BackgroundStateSchema.parse(reload(written))).toEqual(written);
	});

	test('snapshots as the worker writes them today survive the trip', () => {
		expect(isPowerScoreSnapshotLike(reload(snapshotAsShipped()))).toBe(true);
		expect(isScoreSnapshotLike(reload(scoreSnapshot()))).toBe(true);
	});

	test('tab id zero is a real tab, not an absent one', () => {
		const parsed = BackgroundStateSchema.parse(reload({ standbyStreamTabId: 0 }));

		expect(parsed.standbyStreamTabId).toBe(0);
	});
});

describe('an upgrade, reading what an older release wrote', () => {
	test('older and newer snapshots both load', () => {
		const old = {
			gameId: 'game-1', timestamp: 1_764_000_000_000, total: 55,
			closeness: 20, lateGame: 15, momentum: 10, leadChanges: 5, comeback: 5,
			signalsSubtotal: 55, favoriteBonus: 0, favoriteTeamCount: 0,
			reason: 'best game available',
		};

		expect(isPowerScoreSnapshotLike(reload(old))).toBe(true);

		const future = { ...snapshotAsShipped(), somethingNobodyHasWrittenYet: 'x' };

		expect(isPowerScoreSnapshotLike(reload(future))).toBe(true);
	});

	test('a malformed snapshot costs its own point, not the game\'s chart', () => {
		const { favoriteTeamCount: _dropped, ...withoutRequiredField } = snapshotAsShipped();

		expect(isPowerScoreSnapshotLike(reload(withoutRequiredField))).toBe(false);
		expect(normalizePowerScoreHistory(reload({ 'game-1': [withoutRequiredField] }))).toEqual({ 'game-1': [] });

		const history = { 'game-1': [snapshotAsShipped(), { gameId: 'game-1' }, snapshotAsShipped({ total: 80 })] };

		expect(normalizePowerScoreHistory(reload(history))['game-1']).toHaveLength(2);
	});
});

describe('values that do not survive JSON', () => {
	test('a NaN timestamp becomes null in storage and an Infinity score does not come back, so both snapshots are dropped', () => {
		const written = { 'game-1': [scoreSnapshot({ timestamp: Number.NaN })] };

		expect(reload(written)).toEqual({ 'game-1': [{ ...scoreSnapshot(), timestamp: null }] });
		expect(normalizeScoreHistory(reload(written))).toEqual({ 'game-1': [] });
		expect(normalizeScoreHistory(reload({ g: [scoreSnapshot({ homeScore: Number.POSITIVE_INFINITY })] })))
			.toEqual({ g: [] });
	});
});

describe('storage that came back corrupt', () => {
	test.each([
		['a history map that is an array', []],
		['a history map that is null', null],
	])('%s reads as no history rather than crashing the hydrate', (_label, value) => {
		expect(normalizeScoreHistory(value)).toEqual({});
		expect(normalizePowerScoreHistory(value)).toEqual({});
	});

	test('a game whose snapshots are not an array is skipped, and its neighbours are kept', () => {
		const corrupt = { 'game-1': 'not an array', 'game-2': [scoreSnapshot({ gameId: 'game-2' })] };

		expect(Object.keys(normalizeScoreHistory(corrupt))).toEqual(['game-2']);
	});
});

describe('the per-game boost the user set by hand', () => {
	test('keeps a real boost and drops the noise around it, reads a primitive as no boosts, and keys an array by index', () => {
		const stored = { kept: 15, zero: 0, negative: -5, stringy: '10', nullish: null, nan: Number.NaN };

		expect(normalizeGameBoosts(stored)).toEqual({ kept: 15 });
		expect(normalizeGameBoosts('15')).toEqual({});
		expect(normalizeGameBoosts(null)).toEqual({});
		expect(normalizeGameBoosts(7)).toEqual({});
		expect(normalizeGameBoosts([15, 20])).toEqual({ '0': 15, '1': 20 });
	});
});

describe('the scores the popup draws from', () => {
	test('a score missing everything but its id is filled in, entries with no game id are dropped, and a non-list reads as no scores', () => {
		const [score] = normalizeScores([{ gameId: 'game-1' }]);

		expect(score).toMatchObject({ gameId: 'game-1', total: 0, closeness: 0 });
		expect(normalizeScores([{ total: 90 }, { gameId: 'game-1' }, null, 'nope'])).toHaveLength(1);
		expect(normalizeScores({ 'game-1': { total: 90 } })).toEqual([]);
	});
});

describe('the league fields the popup receives', () => {
	test('league fields cross the message to the popup, and entries that are not leagues and times are dropped', () => {
		expect(BackgroundStateSchema.parse(reload({ slateShedLeagues: ['nba', 'ncaaf'] })).slateShedLeagues)
			.toEqual(['nba', 'ncaaf']);
		expect(BackgroundStateSchema.parse({ slateShedLeagues: ['nba', 7, null, { id: 'nhl' }] }).slateShedLeagues)
			.toEqual(['nba']);
		expect(BackgroundStateSchema.parse(reload({ leagueLastGoodAt: { nba: 1_760_000_000_000 } })).leagueLastGoodAt)
			.toEqual({ nba: 1_760_000_000_000 });
		expect(BackgroundStateSchema.parse({ leagueLastGoodAt: { nba: 5, quidditch: 6, nhl: '7', nfl: Number.NaN } }).leagueLastGoodAt)
			.toEqual({ nba: 5 });
		expect(BackgroundStateSchema.parse({ leagueLastGoodAt: [1, 2] }).leagueLastGoodAt).toEqual({});
	});
});
