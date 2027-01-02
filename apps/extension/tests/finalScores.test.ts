import type { Game, PowerScoreSnapshot } from '@arenaswap/core/types';
import { emptyMatchup, type StandingsGroup } from '@arenaswap/sideline';
import { createFavoriteTeamKey } from '@arenaswap/core/constants';
import { createFinalScores, finalScoreRetentionMs } from '../utils/finalScores';
import { buildFinalComparator, buildLeagueRank } from '../utils/gameOrdering';
import { withoutHiddenResults } from '../utils/hiddenSummary';

const startMs = Date.UTC(2027, 0, 1, 18);
const minute = 60_000;
const final: Game = {
	id: 'g', league: 'nba', sportType: 'basketball', status: 'post', period: 4, clockSeconds: 0, startTime: new Date(startMs).toISOString(),
	homeTeam: { id: 'h', name: 'Home', abbreviation: 'HOM', score: 99 }, awayTeam: { id: 'a', name: 'Away', abbreviation: 'AWY', score: 98 },
};
const samplesFor = (fromMinute: number, toMinute: number) => Array.from({ length: (toMinute - fromMinute) / 2 }, (_, index) => (
	{ timestamp: startMs + (fromMinute + index * 2) * minute, total: 80 } as PowerScoreSnapshot
));
const endMs = startMs + 140 * minute;

const setUp = () => {
	const save = jest.fn().mockResolvedValue(undefined);
	return { save, scores: createFinalScores({ save }) };
};

describe('which final scores are still a secret', () => {
	test('a final is hidden until it is seen, and stays seen after a restart', async () => {
		const { save, scores } = setUp();
		expect(scores.isHidden(final)).toBe(true);
		await scores.markSeen('g', endMs);
		expect(scores.isHidden(final)).toBe(false);

		const restarted = setUp().scores;
		restarted.restore(save.mock.lastCall![0]);
		expect(restarted.isHidden(final)).toBe(false);
	});

	test('only a finished game has a final score to hide', () => {
		const { scores } = setUp();
		expect(scores.isHidden({ ...final, status: 'in' })).toBe(false);
		expect(scores.isHidden({ ...final, disruption: 'postponed' })).toBe(false);
	});

	test('broken storage hides everything rather than crashing', () => {
		const { scores } = setUp();
		for (const stored of [null, 'x', { g: null }, { g: { seen: true } }]) {
			scores.restore(stored);
			expect(scores.isHidden(final)).toBe(true);
		}
	});

	test('old entries are cleared out on the next write', async () => {
		const { save, scores } = setUp();
		await scores.markSeen('old', endMs);
		await scores.markSeen('new', endMs + finalScoreRetentionMs + 1);
		expect(Object.keys(save.mock.lastCall![0])).toEqual(['new']);
	});
});

describe('rating a finished game', () => {
	const ratingFrom = async (samples: PowerScoreSnapshot[], game = final) => {
		const { scores } = setUp();
		await scores.rate(game, samples, endMs);
		return scores.withRating(game).wholeGameScore;
	};

	test('a game followed from start to finish gets a PowerScore', async () => {
		expect(await ratingFrom(samplesFor(0, 140))).toBe(80);
	});

	test('a game we joined late, lost before the end or that was cut short stays unrated', async () => {
		expect(await ratingFrom(samplesFor(60, 140))).toBeUndefined();
		expect(await ratingFrom(samplesFor(0, 120))).toBeUndefined();
		expect(await ratingFrom(samplesFor(0, 140), { ...final, disruption: 'suspended' })).toBeUndefined();
		expect(await ratingFrom([])).toBeUndefined();
	});
});

describe('the order of finished games', () => {
	const rated = (id: string, wholeGameScore: number | undefined, homeId = 'x'): Game => ({ ...final, id, wholeGameScore, homeTeam: { ...final.homeTeam, id: homeId } });
	const favorites = new Set([createFavoriteTeamKey('nba', 'fav')]);
	const order = (bestFirst: boolean) => [rated('unrated', undefined), rated('ours', 40, 'fav'), rated('best', 92)]
		.toSorted(buildFinalComparator(buildLeagueRank(['nba']), favorites, false, bestFirst)).map(game => game.id);

	test('is best first when scores are hidden, with unrated games last', () => {
		expect(order(true)).toEqual(['best', 'ours', 'unrated']);
	});

	test('still opens with favorites otherwise', () => {
		expect(order(false)[0]).toBe('ours');
	});
});

describe('the details of a game a hidden team plays next', () => {
	const row = (teamId: string) => ({ teamId, name: teamId, logo: undefined, values: ['1'], rank: null });
	const standings: StandingsGroup[] = [{ header: 'East', conference: null, columns: [], rows: [row('h'), row('z')] }];
	const summary = { seriesInfo: { events: [] } as never, records: { home: '10-2', away: '3-9' }, standings, matchup: { ...emptyMatchup, form: 'W' } as never, tickets: 'kept' };
	const hidden = new Set([createFavoriteTeamKey('nba', 'h')]);

	test('lose the record, the series, the recent form and the standings', () => {
		expect(withoutHiddenResults(summary, final, hidden)).toEqual({ seriesInfo: null, records: { home: null, away: null }, standings: [], matchup: emptyMatchup, tickets: 'kept' });
	});

	test('a rival in the same table only loses the standings', () => {
		const elsewhere = { ...final, homeTeam: { ...final.homeTeam, id: 'z' } };
		expect(withoutHiddenResults(summary, elsewhere, hidden)).toEqual({ ...summary, standings: [] });
		expect(withoutHiddenResults(summary, final, new Set())).toBe(summary);
	});
});
