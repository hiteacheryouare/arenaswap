import type { Game, Team } from '@arenaswap/core/types';
import { matchesGameQuery, type GameSearchLabels } from '../utils/gameSearch';

const team = (name: string, abbreviation: string, extra: Partial<Team> = {}): Team => (
	{ id: abbreviation, name, abbreviation, score: 0, ...extra }
);

const game = (extra: Partial<Game> = {}): Game => ({
	id: 'g',
	league: 'nba',
	sportType: 'basketball',
	status: 'pre',
	period: 0,
	clockSeconds: 0,
	awayTeam: team('Boston Celtics', 'BOS', { nickname: 'Celtics', shortName: 'Celtics' }),
	homeTeam: team('Philadelphia 76ers', 'PHI', { nickname: '76ers', shortName: '76ers' }),
	...extra,
});

describe('matchesGameQuery', () => {
	test('finds either team by name, city, nickname or abbreviation, in any case, and everything on a blank query', () => {
		expect(matchesGameQuery(game(), '')).toBe(true);
		expect(matchesGameQuery(game(), '   ')).toBe(true);
		expect(matchesGameQuery(game(), 'celtics')).toBe(true);
		expect(matchesGameQuery(game(), 'PHILADELPHIA')).toBe(true);
		expect(matchesGameQuery(game(), 'phi')).toBe(true);
		expect(matchesGameQuery(game(), 'knicks')).toBe(false);
	});

	test('folds accents out of both sides', () => {
		const match = game({
			league: 'laliga',
			sportType: 'soccer',
			homeTeam: team('Atlético Madrid', 'ATM'),
			awayTeam: team('Real Madrid', 'RMA'),
		});
		expect(matchesGameQuery(match, 'atletico')).toBe(true);
		expect(matchesGameQuery(game({ venueLocation: 'Montréal, QC' }), 'montreal')).toBe(true);
	});

	test('finds a league by its full or short label, and college leagues by "college"', () => {
		expect(matchesGameQuery(game(), 'nba')).toBe(true);
		const cfb = game({ league: 'ncaaf', sportType: 'football' });
		expect(matchesGameQuery(cfb, 'ncaa football')).toBe(true);
		expect(matchesGameQuery(cfb, 'cfb')).toBe(true);
		expect(matchesGameQuery(cfb, 'college football')).toBe(true);
		expect(matchesGameQuery(game(), 'college')).toBe(false);
	});

	test('finds the networks and venue', () => {
		expect(matchesGameQuery(game({ broadcasts: ['TNT', 'truTV'] }), 'tru')).toBe(true);
		expect(matchesGameQuery(game({ broadcasts: ['TNT'] }), 'peacock')).toBe(false);
		expect(matchesGameQuery(game(), 'tnt')).toBe(false);
		const atTheLinc = game({ venueName: 'Lincoln Financial Field', venueLocation: 'Philadelphia, PA' });
		expect(matchesGameQuery(atTheLinc, 'lincoln financial')).toBe(true);
		expect(matchesGameQuery(atTheLinc, 'pa')).toBe(true);
	});

	test('needs every word to land somewhere', () => {
		const onTnt = game({ broadcasts: ['TNT'] });
		expect(matchesGameQuery(onTnt, 'boston tnt')).toBe(true);
		expect(matchesGameQuery(onTnt, 'boston peacock')).toBe(false);
	});
	test.each([
		['st johns', "St. John's Red Storm"],
		['saint marys', "Saint Mary's Gaels"],
		['st marys', "Saint Mary's Gaels"],
		['saint johns', "St. John's Red Storm"],
		['hawaii', "Hawai'i Rainbow Warriors"],
		['hawaii', 'Hawai\u02BBi Rainbow Warriors'],
	])('finds "%s" in %s however the apostrophes, periods and abbreviation are written', (query, school) => {
		expect(matchesGameQuery(game({ homeTeam: team(school, 'HOM') }), query)).toBe(true);
	});
	describe('with the corner labels', () => {
		const labels: GameSearchLabels = { seasonLabel: g => g.postseasonLabel ?? (g.isPreseason ? 'Spring Training' : undefined), postseasonTerms: 'playoffs postseason' };

		test('finds the title in the top corner of the card', () => {
			const worldSeries = game({ league: 'mlb', sportType: 'baseball', isPostseason: true, postseasonLabel: 'World Series - Game 6' });
			expect(matchesGameQuery(worldSeries, 'world series', labels)).toBe(true);
			expect(matchesGameQuery(worldSeries, 'game 6', labels)).toBe(true);
			const bowl = game({ league: 'ncaaf', sportType: 'football', isPostseason: true, postseasonLabel: 'Cheez-It Citrus Bowl' });
			expect(matchesGameQuery(bowl, 'bowl', labels)).toBe(true);
			expect(matchesGameQuery(bowl, 'citrus', labels)).toBe(true);
			expect(matchesGameQuery(game({ isPreseason: true, league: 'mlb' }), 'spring', labels)).toBe(true);
			expect(matchesGameQuery(game(), 'bowl', labels)).toBe(false);
		});

		test('finds every postseason game by "playoffs", even when its label names only the round', () => {
			const semis = game({ isPostseason: true, postseasonLabel: 'East Semifinals - Game 5' });
			expect(matchesGameQuery(semis, 'playoffs', labels)).toBe(true);
			expect(matchesGameQuery(semis, 'playoff', labels)).toBe(true);
			expect(matchesGameQuery(semis, 'celtics postseason', labels)).toBe(true);
			expect(matchesGameQuery(game(), 'playoffs', labels)).toBe(false);
		});

		test('leaves the labels out when none are given', () => {
			expect(matchesGameQuery(game({ isPostseason: true, postseasonLabel: 'NBA Finals' }), 'finals')).toBe(false);
		});
	});
});
