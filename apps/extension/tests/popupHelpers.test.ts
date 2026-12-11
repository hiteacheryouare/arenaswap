import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { formatTabLabel } from '../entrypoints/popup/popupHelpers';
import { fetchState, normalizeBackgroundState } from '../utils/backgroundState';
import { groupByLeague, resolveSelectedDayIndex } from '../utils/gameGroups';
import { buildFinalComparator, buildLeagueRank, buildLiveComparator, buildUpcomingComparator, isInUpcomingWindow } from '../utils/gameOrdering';
import { insertLeagueAtDefaultPosition, leagueOrder, leaguesBySportType, moveLeague } from '../utils/leagueOrder';
import { getRandomStartsSoonMessage, startsSoonMessageCounts } from '../utils/loadingMessages';
import { createFavoriteTeamKey, isFavoriteTeamGame, leagueConfigs } from '@arenaswap/core/constants';
import type { Game, LeagueId, SportType } from '@arenaswap/core/types';

const mockSendMessage = (returnValue: unknown) => {
	const fn = jest.fn().mockResolvedValueOnce(returnValue);
	(globalThis as unknown as { browser: { runtime: { sendMessage: typeof fn } } }).browser = {
		runtime: { sendMessage: fn },
	};
	return fn;
};

const makeGame = (overrides: Partial<Game> & { id: string }): Game => ({
	league: 'nba',
	sportType: 'basketball',
	homeTeam: { id: 'h', name: 'Home', abbreviation: 'HOM', score: 0 },
	awayTeam: { id: 'a', name: 'Away', abbreviation: 'AWY', score: 0 },
	period: 1,
	clockSeconds: 600,
	status: 'in',
	...overrides,
});

describe('leaguesBySportType', () => {

	test('includes every configured league in exactly one sport bucket with no duplicates', () => {
		const allIds = leagueConfigs.map(c => c.id).toSorted();
		const bucketedIds = (Object.values(leaguesBySportType) as (typeof leagueConfigs)[])
			.flatMap(configs => configs.map(c => c.id))
			.toSorted();
		expect(bucketedIds).toEqual(allIds);
	});
});

const localesDir = join(__dirname, '../locales');
const readStartsSoon = (file: string) => (
	JSON.parse(readFileSync(join(localesDir, file), 'utf8')) as { startsSoon: Record<string, Record<string, string>> }
).startsSoon;
const startsSoonLinesFor = (sportType: SportType): string[] => {
	const total = startsSoonMessageCounts.any + startsSoonMessageCounts[sportType];
	return Array.from({ length: total }, (_, index) => {
		jest.spyOn(Math, 'random').mockReturnValue((index + 0.5) / total);
		return getRandomStartsSoonMessage(sportType);
	});
};

describe('getRandomStartsSoonMessage', () => {
	afterEach(() => jest.restoreAllMocks());

	const groups = readStartsSoon('en.json');

	test('each group count matches the lines in the locale file', () => {
		const counts = Object.fromEntries(Object.entries(groups).map(([group, lines]) => [group, Object.keys(lines).length]));
		expect(counts).toEqual(startsSoonMessageCounts);
	});

	const sportTypes = Object.keys(startsSoonMessageCounts).filter(group => group !== 'any') as SportType[];

	test('every sport\'s game draws from the shared lines and its own sport\'s, and nothing else', () => {
		for (const sportType of sportTypes) {
			expect(startsSoonLinesFor(sportType)).toEqual([...Object.values(groups.any!), ...Object.values(groups[sportType]!)]);
		}
	});
});

describe('isFavoriteTeamGame', () => {
	test('returns true if either team is favorited', () => {
		const game = makeGame({
			id: 'g1',
			homeTeam: { id: 'home-1', name: 'Home', abbreviation: 'HOM', score: 0 },
			awayTeam: { id: 'away-1', name: 'Away', abbreviation: 'AWY', score: 0 },
		});
		const favoriteHome = new Set([createFavoriteTeamKey('nba', 'home-1')]);
		const favoriteAway = new Set([createFavoriteTeamKey('nba', 'away-1')]);
		const noFavorites = new Set<string>();

		expect(isFavoriteTeamGame(game, favoriteHome)).toBe(true);
		expect(isFavoriteTeamGame(game, favoriteAway)).toBe(true);
		expect(isFavoriteTeamGame(game, noFavorites)).toBe(false);
	});
});

describe('buildLiveComparator', () => {
	const favoriteHome = (id: string, league: LeagueId = 'nba') => makeGame({
		id,
		league,
		homeTeam: { id: 'home-1', name: 'Home', abbreviation: 'HOM', score: 0 },
	});

	test('pins favorited games above non-favorited within the same league', () => {
		const fav = makeGame({
			id: 'fav',
			homeTeam: { id: 'home-1', name: 'Home', abbreviation: 'HOM', score: 0 },
			awayTeam: { id: 'away-x', name: 'Away', abbreviation: 'AWY', score: 0 },
		});
		const plain = makeGame({
			id: 'plain',
			homeTeam: { id: 'home-2', name: 'Home', abbreviation: 'HOM', score: 0 },
			awayTeam: { id: 'away-y', name: 'Away', abbreviation: 'AWY', score: 0 },
		});
		const favorites = new Set([createFavoriteTeamKey('nba', 'home-1')]);
		const scores = new Map<string, number>([
			['fav', 10],
			['plain', 50],
		]);

		for (const grouped of [true, false]) {
			const sorted = [plain, fav].toSorted(buildLiveComparator(leagueOrder, favorites, scores, grouped));
			expect(sorted.map(g => g.id)).toEqual(['fav', 'plain']);
		}
	});

	test('grouped, honours the user league order ahead of favorites and PowerScore', () => {
		const nbaFav = makeGame({
			id: 'nba-fav',
			homeTeam: { id: 'home-1', name: 'Home', abbreviation: 'HOM', score: 0 },
			awayTeam: { id: 'away-1', name: 'Away', abbreviation: 'AWY', score: 0 },
		});
		const nfl = makeGame({ id: 'nfl-1', league: 'nfl', sportType: 'football' });
		const favorites = new Set([createFavoriteTeamKey('nba', 'home-1')]);
		const scores = new Map<string, number>([['nba-fav', 99], ['nfl-1', 1]]);

		const defaultSorted = [nfl, nbaFav].toSorted(buildLiveComparator(leagueOrder, favorites, scores, true));
		expect(defaultSorted.map(g => g.id)).toEqual(['nba-fav', 'nfl-1']);

		const customRank = buildLeagueRank(['nfl', 'nba']);
		const customSorted = [nbaFav, nfl].toSorted(buildLiveComparator(customRank, favorites, scores, true));
		expect(customSorted.map(g => g.id)).toEqual(['nfl-1', 'nba-fav']);
		const high = makeGame({ id: 'high' });
		const low = makeGame({ id: 'low' });
		const sameLeagueScores = new Map<string, number>([
			['high', 80],
			['low', 20],
		]);
		const comparator = buildLiveComparator(leagueOrder, new Set(), sameLeagueScores, true);
		const sameLeagueSorted = [low, high].toSorted(comparator);
		expect(sameLeagueSorted.map(g => g.id)).toEqual(['high', 'low']);
	});

	test('mixed, ranks every league on PowerScore alone, with favorites pinned first', () => {
		const games = [
			makeGame({ id: 'nba-dull' }),
			makeGame({ id: 'nfl-thriller', league: 'nfl', sportType: 'football' }),
			makeGame({ id: 'nhl-middling', league: 'nhl', sportType: 'hockey' }),
		];
		const scores = new Map([['nba-dull', 12], ['nfl-thriller', 88], ['nhl-middling', 50]]);
		const sorted = games.toSorted(buildLiveComparator(buildLeagueRank(['nba', 'nfl', 'nhl']), new Set(), scores, false));
		expect(sorted.map(g => g.id)).toEqual(['nfl-thriller', 'nhl-middling', 'nba-dull']);
		const thriller = makeGame({ id: 'nba-thriller' });
		const blowout = favoriteHome('mlb-blowout', 'mlb');
		const favorites = new Set([createFavoriteTeamKey('mlb', 'home-1')]);
		const pinnedScores = new Map([['nba-thriller', 95], ['mlb-blowout', 3]]);
		const pinned = [thriller, blowout].toSorted(buildLiveComparator(buildLeagueRank(['nba', 'mlb']), favorites, pinnedScores, false));
		expect(pinned.map(g => g.id)).toEqual(['mlb-blowout', 'nba-thriller']);
	});

	test('mixed, breaks a PowerScore tie on start time, then league order, then id', () => {
		const games = [
			makeGame({ id: 'nfl-late', league: 'nfl', sportType: 'football', startTime: '2026-09-06T21:00:00.000Z' }),
			makeGame({ id: 'nfl-early', league: 'nfl', sportType: 'football', startTime: '2026-09-06T19:00:00.000Z' }),
			makeGame({ id: 'nba-b', startTime: '2026-09-06T21:00:00.000Z' }),
			makeGame({ id: 'nba-a', startTime: '2026-09-06T21:00:00.000Z' }),
		];
		const sorted = games.toSorted(buildLiveComparator(buildLeagueRank(['nba', 'nfl']), new Set(), new Map(), false));
		expect(sorted.map(g => g.id)).toEqual(['nfl-early', 'nba-a', 'nba-b', 'nfl-late']);
	});
});

describe('buildLeagueRank', () => {
	test('ranks enabled leagues by custom order, then the rest in canonical order, with a rank for every league', () => {
		const rank = buildLeagueRank(['nhl', 'mlb', 'nba']);
		expect(rank.nhl).toBe(0);
		expect(rank.mlb).toBe(1);
		expect(rank.nba).toBe(2);

		const enabled: LeagueId[] = ['nhl', 'mlb'];
		const partial = buildLeagueRank(enabled);
		expect(partial.nfl).toBeGreaterThanOrEqual(enabled.length);
		expect(partial.nhl).toBeLessThan(partial.nfl);
		expect(partial.mlb).toBeLessThan(partial.nfl);

		const withMls = buildLeagueRank(['mls']);
		expect(withMls.nba).toBeLessThan(withMls.nfl);

		const everyLeague = buildLeagueRank([]);
		for (const config of leagueConfigs) {
			expect(typeof everyLeague[config.id]).toBe('number');
		}
	});
});

describe('insertLeagueAtDefaultPosition', () => {
	test('inserts a re-enabled league at its canonical slot: middle, end, front, and by a custom order', () => {
		expect(insertLeagueAtDefaultPosition(['nba', 'mls'], 'nhl')).toEqual(['nba', 'nhl', 'mls']);
		const result = insertLeagueAtDefaultPosition(['nba', 'nhl'], 'mls');
		expect(result[result.length - 1]).toBe('mls');
		expect(insertLeagueAtDefaultPosition(['nhl', 'mls'], 'nba')).toEqual(['nba', 'nhl', 'mls']);
		expect(insertLeagueAtDefaultPosition(['mls', 'nba'], 'nhl')).toEqual(['mls', 'nba', 'nhl']);
	});

	test('returns the original array untouched when the league is already present', () => {
		const order: LeagueId[] = ['nba', 'nhl'];
		expect(insertLeagueAtDefaultPosition(order, 'nba')).toBe(order);
	});
});

describe('moveLeague', () => {
	test('moves a league up and down, clamping at both ends', () => {
		expect(moveLeague(['nba', 'nhl', 'mlb'], 1, 0)).toEqual(['nhl', 'nba', 'mlb']);
		expect(moveLeague(['nba', 'nhl', 'mlb'], 0, 2)).toEqual(['nhl', 'mlb', 'nba']);
		expect(moveLeague(['nba', 'nhl'], 0, 9)).toEqual(['nhl', 'nba']);
		expect(moveLeague(['nba', 'nhl'], 1, -3)).toEqual(['nhl', 'nba']);
	});

	test('returns the original array for a no-op or out-of-range source', () => {
		const order: LeagueId[] = ['nba', 'nhl'];
		expect(moveLeague(order, 1, 1)).toBe(order);
		expect(moveLeague(order, 5, 0)).toBe(order);
		expect(moveLeague(order, -1, 0)).toBe(order);
	});
});

describe('buildUpcomingComparator', () => {
	test('still buckets by day before applying the custom league order', () => {
		const today = new Date();
		const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
		const nbaTomorrow = makeGame({ id: 'nba-tmr', status: 'pre', startTime: tomorrow.toISOString() });
		const nflToday = makeGame({ id: 'nfl-today', league: 'nfl', sportType: 'football', status: 'pre', startTime: today.toISOString() });

		for (const grouped of [true, false]) {
			const comparator = buildUpcomingComparator(buildLeagueRank(['nba', 'nfl']), new Set(), grouped);
			expect([nbaTomorrow, nflToday].toSorted(comparator).map(g => g.id)).toEqual(['nfl-today', 'nba-tmr']);
		}
	});

	const pre = (id: string, startTime: string, league: LeagueId = 'nba', homeId = 'h') => makeGame({
		id, league, status: 'pre', startTime,
		homeTeam: { id: homeId, name: 'Home', abbreviation: 'HOM', score: 0 },
	});
	const day = [
		pre('nfl-1pm', '2026-09-06T13:00:00', 'nfl'),
		pre('nba-7pm', '2026-09-06T19:00:00'),
		pre('nba-noon', '2026-09-06T12:00:00'),
		pre('nfl-fav-8pm', '2026-09-06T20:00:00', 'nfl', 'fav'),
	];
	const favorites = new Set([createFavoriteTeamKey('nfl', 'fav')]);
	const rank = buildLeagueRank(['nba', 'nfl']);

	test('mixed, puts favorites first and then everything else by start time', () => {
		expect(day.toSorted(buildUpcomingComparator(rank, favorites, false)).map(g => g.id))
			.toEqual(['nfl-fav-8pm', 'nba-noon', 'nfl-1pm', 'nba-7pm']);
	});

	test('grouped, orders by start time inside each league', () => {
		expect(day.toSorted(buildUpcomingComparator(rank, favorites, true)).map(g => g.id))
			.toEqual(['nba-noon', 'nba-7pm', 'nfl-fav-8pm', 'nfl-1pm']);
	});
});

describe('groupByLeague', () => {
	test('groups consecutive same-league games into one bucket, and returns nothing for no games', () => {
		const games: Game[] = [
			makeGame({ id: 'nba-1' }),
			makeGame({ id: 'nba-2' }),
			makeGame({ id: 'nfl-1', league: 'nfl', sportType: 'football' }),
			makeGame({ id: 'nba-3' }),
		];
		const groups = groupByLeague(games);
		expect(groups.map(g => g.league)).toEqual(['nba', 'nfl', 'nba']);
		expect(groups[0]!.games.map(g => g.id)).toEqual(['nba-1', 'nba-2']);
		expect(groups[2]!.games.map(g => g.id)).toEqual(['nba-3']);
		expect(groupByLeague([])).toEqual([]);
	});
});

describe('formatTabLabel', () => {
	test('falls back to a Tab #<id> label when the tab has no title', () => {
		expect(formatTabLabel({ id: 42 }, [{ id: 42 }])).toBe('Tab #42');
	});

	test('keeps a unique title whole, with or without a URL', () => {
		const title = 'A very long tab title that exceeds the truncation limit by quite a lot';
		expect(formatTabLabel({ id: 1, title }, [{ id: 1, title }])).toBe(title);
		const aboutBlank = formatTabLabel(
			{ id: 1, title: 'Unique', url: 'about:blank' },
			[{ id: 1, title: 'Unique' }, { id: 2, title: 'Different' }],
		);
		expect(aboutBlank).toBe('Unique');
	});

	test('disambiguates duplicate titles with the URL pathname, truncating a long one', () => {
		const title = 'GitHub';
		const result = formatTabLabel(
			{ id: 1, title, url: 'https://github.com/anthropics/claude-code' },
			[{ id: 1, title }, { id: 2, title }],
		);
		expect(result).toBe('GitHub (/anthropics/claude-code)');

		const longPath = '/very/deep/nested/path/that/keeps/going/and/going';
		const truncated = formatTabLabel(
			{ id: 1, title: 'Docs', url: `https://example.com${longPath}` },
			[{ id: 1, title: 'Docs' }, { id: 2, title: 'Docs' }],
		);
		expect(truncated.endsWith('…)')).toBe(true);
		expect(truncated.startsWith('Docs (')).toBe(true);
	});

	test('cuts a duplicate title by code points, never through an emoji', () => {
		const title = `${'a'.repeat(24)}🏀 and then some more words`;
		const result = formatTabLabel({ id: 1, title, url: 'https://example.com/x' }, [{ id: 1, title }, { id: 2, title }]);
		expect(result.startsWith(`${'a'.repeat(24)}🏀…`)).toBe(true);
		expect(result.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '')).not.toMatch(/[\uD800-\uDFFF]/);
	});

	test('falls back to the tab id when a duplicate-title tab has an invalid URL', () => {
		const title = 'Inbox';
		const result = formatTabLabel(
			{ id: 7, title, url: 'not a real url' },
			[{ id: 7, title }, { id: 8, title }],
		);
		expect(result).toBe('Inbox (#7)');
	});
});

describe('normalizeBackgroundState', () => {

	test('drops malformed score snapshots while keeping valid ones', () => {
		const result = normalizeBackgroundState({
			scoreHistory: {
				g1: [
					{ gameId: 'g1', timestamp: 1, homeScore: 0, awayScore: 0 },
					{ gameId: 'g1', timestamp: 'oops', homeScore: 0, awayScore: 0 },
					null,
				],
			},
		});
		expect(result.scoreHistory.g1).toHaveLength(1);
	});

	test('keeps only positive finite numeric game boosts', () => {
		const result = normalizeBackgroundState({
			gameBoosts: { a: 5, b: 0, c: -1, d: Number.NaN, e: '10' },
		});
		expect(result.gameBoosts).toEqual({ a: 5 });
	});
});

describe('fetchState', () => {
	const liveGameState = {
		games: [makeGame({ id: 'live-1', status: 'in' })],
		scores: [],
		leagueLogos: {},
		scoreHistory: {},
		powerScoreHistory: {},
		gameBoosts: {},
	};

	test('sends GET_STATE and returns the state, with forceRefresh false and true', async () => {
		const send = mockSendMessage(liveGameState);
		const result = await fetchState(false);
		expect(send).toHaveBeenCalledWith({ type: 'GET_STATE', forceRefresh: false });
		expect(result.games).toHaveLength(1);
		expect(result.games[0]!.id).toBe('live-1');
		const refreshSend = mockSendMessage(liveGameState);
		await fetchState(true);
		expect(refreshSend).toHaveBeenCalledWith({ type: 'GET_STATE', forceRefresh: true });
	});
});

describe('isInUpcomingWindow', () => {
	const now = new Date(2026, 9, 30, 0, 30);
	const startingAt = (startTime: Date) => makeGame({ id: 'g', status: 'pre', startTime: startTime.toISOString() });

	it('never offers a day before today, but keeps a game from earlier today that has not started', () => {
		expect(isInUpcomingWindow(startingAt(new Date(2026, 9, 29, 19, 0)), 7, now)).toBe(false);
		expect(isInUpcomingWindow(startingAt(new Date(2026, 9, 30, 0, 5)), 7, now)).toBe(true);
	});

	it('stops at the Up Next range', () => {
		expect(isInUpcomingWindow(startingAt(new Date(2026, 10, 2, 0, 0)), 3, now)).toBe(true);
		expect(isInUpcomingWindow(startingAt(new Date(2026, 10, 2, 1, 0)), 3, now)).toBe(false);
	});

	it('keeps a game with no start time', () => {
		expect(isInUpcomingWindow(makeGame({ id: 'g', status: 'pre' }), 7, now)).toBe(true);
	});
});

describe('resolveSelectedDayIndex', () => {
	const days = [
		{ key: 'Mon Sep 01 2026', dateLabel: 'Today', games: [] },
		{ key: 'Tue Sep 02 2026', dateLabel: 'Tomorrow', games: [] },
		{ key: 'Wed Sep 03 2026', dateLabel: 'Wednesday, Sep 3', games: [] },
	];

	it('opens on the first day, finds the selected key, and falls back when it is gone', () => {
		expect(resolveSelectedDayIndex(days, null)).toBe(0);
		expect(resolveSelectedDayIndex(days, 'Wed Sep 03 2026')).toBe(2);
		expect(resolveSelectedDayIndex(days, 'Sun Aug 31 2026')).toBe(0);
	});

	it('stays in range when there are no upcoming days at all', () => {
		const index = resolveSelectedDayIndex([], 'Wed Sep 03 2026');
		expect(index).toBeGreaterThanOrEqual(0);
		expect(index).toBeLessThanOrEqual(0);
	});
});

describe('a finished game surviving the trip from the background', () => {
	test('keeps its attendance and its start time', () => {
		const game = makeGame({
			id: 'wrapped',
			status: 'post',
			startTime: '2026-09-06T16:10:00.000Z',
			attendance: 42793,
		});
		const state = normalizeBackgroundState({
			games: [game],
			scores: [],
			leagueLogos: {},
			scoreHistory: {},
			powerScoreHistory: {},
			gameBoosts: {},
			onStandbyStream: false,
			standbyStreamTabId: null,
		});
		expect(state.games[0]?.attendance).toBe(42793);
		expect(state.games[0]?.startTime).toBe('2026-09-06T16:10:00.000Z');
		expect(state.games[0]?.status).toBe('post');
	});
});

describe('buildFinalComparator', () => {
	const rank = buildLeagueRank(['nba', 'nfl', 'mlb']);
	const finished = (id: string, startIso: string, league: LeagueId = 'nba'): Game => makeGame({
		id, league, sportType: 'basketball', status: 'post', startTime: startIso,
	});

	test('the most recently wrapped game comes first', () => {
		const games = [
			finished('early', '2026-09-06T16:00:00.000Z'),
			finished('late', '2026-09-06T23:00:00.000Z'),
			finished('middle', '2026-09-06T19:30:00.000Z'),
		];
		expect(games.toSorted(buildFinalComparator(rank, new Set(), false)).map(g => g.id))
			.toEqual(['late', 'middle', 'early']);
	});

	test('a longer sport wrapping later beats an earlier start', () => {
		const football = makeGame({
			id: 'nfl', league: 'nfl', sportType: 'football', status: 'post',
			startTime: '2026-09-06T20:00:00.000Z',
		});
		const basketball = finished('nba', '2026-09-06T20:30:00.000Z');
		expect([basketball, football].toSorted(buildFinalComparator(rank, new Set(), false)).map(g => g.id))
			.toEqual(['nfl', 'nba']);
	});

	test('games wrapping together fall back to league order, then id, with switched-off leagues last', () => {
		const games = [
			finished('c', '2026-09-06T20:00:00.000Z', 'mlb'),
			finished('a', '2026-09-06T20:00:00.000Z', 'nba'),
			finished('b', '2026-09-06T20:00:00.000Z', 'nfl'),
		];
		expect(games.toSorted(buildFinalComparator(rank, new Set(), false)).map(g => g.id)).toEqual(['a', 'b', 'c']);
		const first = finished('aaa', '2026-09-06T20:00:00.000Z');
		const second = finished('bbb', '2026-09-06T20:00:00.000Z');
		expect([second, first].toSorted(buildFinalComparator(rank, new Set(), false)).map(g => g.id)).toEqual(['aaa', 'bbb']);
		expect([first, second].toSorted(buildFinalComparator(rank, new Set(), false)).map(g => g.id)).toEqual(['aaa', 'bbb']);
		const enabled = finished('enabled', '2026-09-06T20:00:00.000Z', 'nba');
		const dropped = finished('dropped', '2026-09-06T20:00:00.000Z', 'nhl');
		expect([dropped, enabled].toSorted(buildFinalComparator(rank, new Set(), false)).map(g => g.id))
			.toEqual(['enabled', 'dropped']);
	});

	test('grouped, keeps each league in one run so its header appears once', () => {
		const games = [
			finished('nba-late', '2026-09-06T23:00:00.000Z', 'nba'),
			finished('nfl-middle', '2026-09-06T21:00:00.000Z', 'nfl'),
			finished('nba-early', '2026-09-06T16:00:00.000Z', 'nba'),
		];
		const sorted = games.toSorted(buildFinalComparator(rank, new Set(), true));
		expect(groupByLeague(sorted).map(g => g.league)).toEqual(['nba', 'nfl']);
		expect(sorted.map(g => g.id)).toEqual(['nba-late', 'nba-early', 'nfl-middle']);
	});
});
