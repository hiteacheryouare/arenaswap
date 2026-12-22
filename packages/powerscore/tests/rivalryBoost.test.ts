import { boostPoints, createSignalInput, rivalryBoostShare, scoreGame } from '../src';
import type { Game, LeagueId, RivalryMatchup, ScoreOptions, SportType } from '../src';

const ironBowl: RivalryMatchup = { id: 'ncaaf:iron-bowl', name: 'Iron Bowl' };

const live = (league: LeagueId, sportType: SportType, home: number, away: number, overrides: Partial<Game> = {}): Game => ({
	id: `${league}-rivalry`,
	league,
	sportType,
	status: 'in',
	period: 2,
	clockSeconds: 300,
	homeTeam: { abbreviation: 'ALA', score: home },
	awayTeam: { abbreviation: 'AUB', score: away },
	...overrides,
});

const rivalryRow = (game: Game, options: ScoreOptions = {}) => (
	scoreGame(game, {}, { rivalry: ironBowl, rivalryBoostPoints: 8, ...options }).boosts.find(boost => boost.id === 'rivalryBoost')
);

const pointsAt = (league: LeagueId, sportType: SportType, margin: number, overrides: Partial<Game> = {}) => (
	rivalryRow(live(league, sportType, 20 + margin, 20, overrides))?.points
);

describe('the rivalry boost pays while the game is close', () => {
	test.each([
		['nba', 'basketball', [[0, 8], [5, 8], [6, 7], [10, 5], [14, 2], [17, 1], [18, 0], [30, 0]]],
		['ncaaf', 'football', [[0, 8], [8, 8], [9, 7], [11, 4], [13, 1], [14, 0]]],
		['nhl', 'hockey', [[0, 8], [1, 8], [2, 4], [3, 0]]],
		['epl', 'soccer', [[1, 8], [2, 4], [3, 0]]],
		['mlb', 'baseball', [[1, 8], [2, 6], [3, 4], [4, 2], [5, 0]]],
	] as const)('%s fades from one score down to 0 at a rout', (league, sportType, steps) => {
		for (const [margin, points] of steps) expect([margin, pointsAt(league, sportType, margin)]).toEqual([margin, points]);
	});

	test('a UFL rivalry counts one score as 9, the same as Upset Watch', () => {
		expect(pointsAt('ufl', 'football', 9)).toBe(8);
		expect(pointsAt('ufl', 'football', 10)).toBe(6);
	});

	test('overtime and extra innings count as tied', () => {
		expect(pointsAt('nba', 'basketball', 9, { period: 5 })).toBe(8);
		expect(pointsAt('ncaaf', 'football', 8, { period: 6 })).toBe(8);
		expect(pointsAt('mlb', 'baseball', 3, { period: 10 })).toBe(8);
	});

	test('the share is exported for callers that replay the fade', () => {
		const game = live('nba', 'basketball', 70, 60);
		const score = scoreGame(game, {}, { rivalry: ironBowl, rivalryBoostPoints: 13 });
		expect(boostPoints(score, 'rivalryBoost')).toBe(Math.round(13 * rivalryBoostShare(createSignalInput(game, {}))));
	});

	test('the boost goes straight onto the total', () => {
		const game = live('nhl', 'hockey', 2, 2);
		expect(scoreGame(game, {}, { rivalry: ironBowl, rivalryBoostPoints: 8 }).total).toBe(scoreGame(game).total + 8);
	});
});

describe('the rivalry row', () => {
	test('there is no row without the setting, and no points either', () => {
		const game = live('nhl', 'hockey', 1, 1);
		const score = scoreGame(game, {}, { rivalry: ironBowl });
		expect(score.boosts.some(boost => boost.id === 'rivalryBoost')).toBe(false);
		expect(score.total).toBe(scoreGame(game).total);
	});

	test('there is no row when the game is not a rivalry', () => {
		const score = scoreGame(live('nhl', 'hockey', 1, 1), {}, { rivalryBoostPoints: 8 });
		expect(score.boosts.some(boost => boost.id === 'rivalryBoost')).toBe(false);
	});

	test('a setting of 0 keeps the row at 0, still naming the rivalry', () => {
		const row = rivalryRow(live('nhl', 'hockey', 1, 1), { rivalryBoostPoints: 0 });
		expect(row?.points).toBe(0);
		expect(row?.details?.[0]).toEqual({ key: 'rivalry', params: { id: 'ncaaf:iron-bowl', name: 'Iron Bowl' } });
	});

	test('a close game reads as the rivalry, the side the fan roots for and a close game', () => {
		const row = rivalryRow(live('ncaaf', 'football', 21, 14), { rivalry: { ...ironBowl, side: 'home' } });
		expect(row?.details).toEqual([
			{ key: 'rivalry', params: { id: 'ncaaf:iron-bowl', name: 'Iron Bowl' } },
			{ key: 'rivalrySide', params: { side: 'home', team: 'ALA' } },
			{ key: 'rivalryClose' },
		]);
	});

	test('past one score the row gives the margin, not a close game', () => {
		const row = rivalryRow(live('ncaaf', 'football', 31, 14), { rivalry: { id: 'favoriteVsRival' } });
		expect(row?.details).toEqual([
			{ key: 'rivalry', params: { id: 'favoriteVsRival' } },
			{ key: 'rivalryMargin', params: { margin: 17 } },
		]);
	});

	test('a game in overtime by more than one score pays in full and still gives the margin', () => {
		const row = rivalryRow(live('nba', 'basketball', 110, 101, { period: 5 }));
		expect(row?.points).toBe(8);
		expect(row?.details?.at(-1)).toEqual({ key: 'rivalryMargin', params: { margin: 9 } });
	});

	test('a frozen game gets a 0 row', () => {
		const score = scoreGame(live('nhl', 'hockey', 1, 1, { intermission: true }), {}, { rivalry: ironBowl, rivalryBoostPoints: 8 });
		expect(score.frozen).toBe(true);
		expect(boostPoints(score, 'rivalryBoost')).toBe(0);
		expect(score.boosts.map(boost => boost.id)).toContain('rivalryBoost');
	});

	test('the row sits after the favorite boost', () => {
		const score = scoreGame(live('nhl', 'hockey', 1, 1), {}, { favoriteTeamCount: 1, favoriteBoostPoints: 12, rivalry: ironBowl, rivalryBoostPoints: 8 });
		expect(score.boosts.map(boost => boost.id).slice(0, 2)).toEqual(['favoriteBoost', 'rivalryBoost']);
	});
});

describe('a rivalry the fan\'s favorite plays in', () => {
	const tied = live('nhl', 'hockey', 1, 1);
	const extra = (options: ScoreOptions) => {
		const score = scoreGame(tied, {}, { rivalry: ironBowl, ...options });
		return { favorite: boostPoints(score, 'favoriteBoost'), rivalry: boostPoints(score, 'rivalryBoost'), added: score.total - scoreGame(tied).total };
	};

	test('adds the bigger boost and half the smaller: 16 at the defaults', () => {
		expect(extra({ favoriteTeamCount: 1, favoriteBoostPoints: 12, rivalryBoostPoints: 8 })).toEqual({ favorite: 12, rivalry: 4, added: 16 });
	});

	test('when the rivalry boost is the bigger one, the favorite is the half', () => {
		expect(extra({ favoriteTeamCount: 1, favoriteBoostPoints: 4, rivalryBoostPoints: 10 })).toEqual({ favorite: 4, rivalry: 8, added: 12 });
	});

	test('the half shrinks with the fade', () => {
		const score = scoreGame(live('nhl', 'hockey', 3, 1), {}, { favoriteTeamCount: 1, favoriteBoostPoints: 12, rivalry: ironBowl, rivalryBoostPoints: 8 });
		expect(boostPoints(score, 'rivalryBoost')).toBe(2);
	});

	test('a favorite boost of 0 leaves the rivalry boost whole', () => {
		expect(extra({ favoriteTeamCount: 1, favoriteBoostPoints: 0, rivalryBoostPoints: 8 })).toEqual({ favorite: 0, rivalry: 8, added: 8 });
	});

	test('a rivalry boost of 0 leaves the favorite boost whole', () => {
		expect(extra({ favoriteTeamCount: 1, favoriteBoostPoints: 12, rivalryBoostPoints: 0 })).toEqual({ favorite: 12, rivalry: 0, added: 12 });
	});
});

describe('every mode pays it', () => {
	const tied = live('nfl', 'football', 17, 17, { period: 4 });

	test.each(['classic', 'blowouts', 'fantasy'] as const)('%s', mode => {
		const without = scoreGame(tied, {}, { mode });
		const withRivalry = scoreGame(tied, {}, { mode, rivalry: ironBowl, rivalryBoostPoints: 8 });
		expect(boostPoints(withRivalry, 'rivalryBoost')).toBe(8);
		expect(withRivalry.total).toBeGreaterThan(without.total);
	});

	test('Blowouts adds it before ranking against the hated team', () => {
		const options: ScoreOptions = { mode: 'blowouts', rivalSides: ['away'] };
		const score = scoreGame(tied, {}, { ...options, rivalry: ironBowl, rivalryBoostPoints: 8 });
		expect(score.rivalry?.before).toBe(scoreGame(tied, {}, options).rivalry!.before + 8);
	});
});
