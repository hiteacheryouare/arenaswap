import type { Game } from '@arenaswap/core/types';
import { favoriteScoreFlashColors, maxBurstsPerPoll, scoringBursts, scorelineOf } from '../utils/favoriteScoreFlash';

const game = (over: Partial<Game> = {}): Game => ({
	id: 'g',
	league: 'nfl',
	sportType: 'football',
	status: 'in',
	period: 2,
	clockSeconds: 400,
	homeTeam: { id: '21', name: 'Philadelphia Eagles', abbreviation: 'PHI', score: 14, color: '004C54', alternateColor: 'A5ACAF' },
	awayTeam: { id: '6', name: 'Dallas Cowboys', abbreviation: 'DAL', score: 10, color: '#003594' },
	...over,
});

const eaglesFan = new Set(['nfl:21']);

describe('favoriteScoreFlashColors', () => {
	test('flashes only when a followed side gains points', () => {
		const before = scorelineOf(game());
		expect(favoriteScoreFlashColors(null, game(), eaglesFan)).toBe(null);

		const homeScored = game({ homeTeam: { ...game().homeTeam, score: 21 } });
		expect(favoriteScoreFlashColors(before, homeScored, eaglesFan)).toEqual(['#004C54', '#A5ACAF']);

		const awayScored = game({ awayTeam: { ...game().awayTeam, score: 17 } });
		expect(favoriteScoreFlashColors(before, awayScored, new Set(['nfl:6']))).toEqual(['#003594']);
		expect(favoriteScoreFlashColors(before, awayScored, eaglesFan)).toBe(null);

		expect(favoriteScoreFlashColors(before, game({ clockSeconds: 380 }), eaglesFan)).toBe(null);

		const correction = game({ homeTeam: { ...game().homeTeam, score: 7 } });
		expect(favoriteScoreFlashColors(before, correction, eaglesFan)).toBe(null);

		expect(favoriteScoreFlashColors(before, homeScored, new Set(['nba:21']))).toBe(null);
	});

	test('reads team colours, with or without the leading hash and white when unusable', () => {
		const before = scorelineOf(game());
		const bare = game({ homeTeam: { id: '21', name: 'E', abbreviation: 'E', score: 21, color: '004C54' } });
		expect(favoriteScoreFlashColors(before, bare, eaglesFan)).toEqual(['#004C54']);

		const colourless = game({ homeTeam: { id: '21', name: 'E', abbreviation: 'E', score: 21, color: 'not-a-colour' } });
		expect(favoriteScoreFlashColors(before, colourless, eaglesFan)).toEqual(['#ffffff']);
	});
});

describe('scoringBursts', () => {
	const baseball = (home: number, away: number) => game({
		league: 'mlb',
		sportType: 'baseball',
		homeTeam: { id: '22', name: 'Philadelphia Phillies', abbreviation: 'PHI', score: home, color: 'E81828' },
		awayTeam: { id: '21', name: 'New York Mets', abbreviation: 'NYM', score: away, color: '#002D72', alternateColor: '#FF5910' },
	});

	test('fires per run for either team, never on the first pass or a correction', () => {
		expect(scoringBursts(null, baseball(1, 0))).toEqual([]);
		expect(scoringBursts(scorelineOf(baseball(0, 0)), baseball(0, 1))).toEqual([{ colors: ['#002D72', '#FF5910'], count: 1 }]);
		expect(scoringBursts(scorelineOf(baseball(2, 0)), baseball(5, 0))).toEqual([{ colors: ['#E81828'], count: 3 }]);
		expect(scoringBursts(scorelineOf(baseball(3, 0)), baseball(2, 0))).toEqual([]);
	});

	test('caps a poll that catches up on a whole inning', () => {
		expect(scoringBursts(scorelineOf(baseball(0, 0)), baseball(9, 0))[0]?.count).toBe(maxBurstsPerPoll);
	});
});
