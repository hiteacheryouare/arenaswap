import type { Game } from '@arenaswap/core/types';
import { planCard } from '../src/components/cardPlan';

const extras = ['staleNote', 'timeouts', 'networks', 'odds', 'weather', 'venue'] as const;

const nfl: Game = {
	id: 'g', league: 'nfl', sportType: 'football', status: 'in', period: 1, clockSeconds: 500,
	awayTeam: { id: 'a', name: 'Cowboys', abbreviation: 'DAL', score: 3, timeouts: 3 },
	homeTeam: { id: 'h', name: 'Eagles', abbreviation: 'PHI', score: 7, timeouts: 3 },
	venueName: 'Lincoln Financial Field', broadcasts: ['NBC'], odds: { details: 'PHI -3.5' },
};
const withoutTimeouts = (game: Game): Game => ({
	...game,
	awayTeam: { ...game.awayTeam, timeouts: undefined },
	homeTeam: { ...game.homeTeam, timeouts: undefined },
});
const late: Game = { ...nfl, period: 4 };

const shown = (game: Game, context: Parameters<typeof planCard>[1] = {}) => {
	const plan = planCard(game, context);
	return extras.filter(plan.shows);
};

describe('planCard', () => {
	test('keeps a card with two extras as it is, and gives three the roomy layout with everything still showing', () => {
		const quiet = planCard(withoutTimeouts(nfl), {});
		expect(quiet.isRoomy).toBe(false);
		expect(quiet.starRow).toBe('under');

		const busy = planCard(nfl, {});
		expect(busy.isRoomy).toBe(true);
		expect(busy.starRow).toBe('name');
		expect(shown(nfl)).toEqual(['timeouts', 'networks', 'venue']);
	});

	test('leaves timeouts out early, then trades the venue for them in the final period and overtime', () => {
		expect(shown(nfl, { bettingEnabled: true })).toEqual(['networks', 'odds', 'venue']);
		expect(shown(late, { bettingEnabled: true })).toEqual(['timeouts', 'networks', 'odds']);
		expect(shown({ ...late, period: 5 }, { bettingEnabled: true })).toEqual(['timeouts', 'networks', 'odds']);
	});

	test('drops the network before the venue once a tab is assigned', () => {
		expect(shown(late, { bettingEnabled: true, tabAssigned: true })).toEqual(['timeouts', 'odds', 'venue']);
	});

	test('always shows the stale note, which borrows a spot but never changes the layout', () => {
		expect(shown(late, { bettingEnabled: true, isStale: true })).toEqual(['staleNote', 'timeouts', 'networks']);

		const baseball: Game = { ...withoutTimeouts(nfl), league: 'mlb', sportType: 'baseball' };
		expect(planCard(baseball, { isStale: true }).isRoomy).toBe(false);
		expect(shown(baseball, { isStale: true })).toEqual(['staleNote', 'networks', 'venue']);
	});

	test('counts weather and odds on an upcoming game, but not the network it does not show', () => {
		const upcoming: Game = { ...withoutTimeouts(nfl), status: 'pre', period: 0, weather: { temperatureF: 41, conditionLabel: 'Clear', conditionCode: 1 } };
		expect(planCard(upcoming, { showsWeather: true }).isRoomy).toBe(false);
		expect(planCard(upcoming, { showsWeather: true, bettingEnabled: true }).isRoomy).toBe(true);
	});

	test('moves the star to the timeouts when a name is too wide to share its row, and back under it without timeouts', () => {
		const wide: Game = { ...late, league: 'ncaaf', awayTeam: { ...late.awayTeam, abbreviation: 'STONEHILL', rank: 16 } };
		expect(planCard(wide, {}).starRow).toBe('timeouts');
		expect(planCard(withoutTimeouts(wide), { bettingEnabled: true }).starRow).toBe('under');
	});
});
