import { buildLeadTrackerOption, buildPowerScoreOption, buildTeamScoreOption, buildWinProbabilityOption } from '@arenaswap/ui/src/components/gameDetailChartOptions';
import type { Game, PowerScoreSnapshot, ScoreSnapshot } from '@arenaswap/core/types';

const makeGame = (homeAbbr = 'HOM', awayAbbr = 'AWY', homeColor = '#FF0000', awayColor = '#0000FF'): Game => ({
	id: 'test-game',
	league: 'nba',
	sportType: 'basketball',
	homeTeam: { id: 'h', name: 'Home', abbreviation: homeAbbr, score: 50, color: homeColor },
	awayTeam: { id: 'a', name: 'Away', abbreviation: awayAbbr, score: 45, color: awayColor },
	period: 3,
	clockSeconds: 300,
	status: 'in',
});

describe('buildWinProbabilityOption', () => {
	test('returns an empty object when passed an empty array', () => {
		expect(buildWinProbabilityOption([], makeGame())).toEqual({});
	});

	test('home and away are complementary rounded integers on a 0–100 axis', () => {
		const option = buildWinProbabilityOption([0.3, 0.5, 0.7, 0.25, 0.9], makeGame('BOS', 'LAL'));
		const series = option.series as Array<{ name: string; data: number[] }>;
		expect(Array.isArray(option.series)).toBe(true);
		expect(series).toHaveLength(2);
		const yAxis = option.yAxis as { min: number; max: number };
		expect(yAxis.min).toBe(0);
		expect(yAxis.max).toBe(100);
		const names = series.map(entry => entry.name);
		expect(names).toContain('BOS');
		expect(names).toContain('LAL');
		const homeSeries = series.find(entry => entry.name === 'BOS')!;
		const awaySeries = series.find(entry => entry.name === 'LAL')!;

		for (let i = 0; i < homeSeries.data.length; i++) {
			expect(homeSeries.data[i]! + awaySeries.data[i]!).toBe(100);
		}

		const rounded = buildWinProbabilityOption([0.333, 0.667], makeGame('BOS', 'LAL'));
		const roundedHome = (rounded.series as Array<{ name: string; data: number[] }>).find(entry => entry.name === 'BOS')!;
		expect(roundedHome.data[0]).toBe(33);
		expect(roundedHome.data[1]).toBe(67);
	});

	test('tooltip formatter lists the teams and escapes a series name before it reaches the HTML', () => {
		const option = buildWinProbabilityOption([0.6], makeGame('PHI', 'NYM'));
		const tooltip = option.tooltip as { formatter?: (params: unknown) => string };
		expect(typeof tooltip.formatter).toBe('function');

		const listed = tooltip.formatter!([
			{ value: 60, seriesName: 'PHI', color: '#FF0000' },
			{ value: 40, seriesName: 'NYM', color: '#0000FF' },
		]);
		expect(listed).toContain('PHI');
		expect(listed).toContain('NYM');
		expect(listed).toContain('%');
		expect(listed).toContain('●');

		const result = tooltip.formatter!([{ value: 60, seriesName: '<b>A&M</b>', color: '#FF0000' }]);
		expect(result).toContain('&lt;b&gt;A&amp;M&lt;/b&gt;');
		expect(result).not.toContain('<b>');
	});

	test.each([200, 20_000])('draws a readable line from a %i-point win probability history', length => {
		const line = Array.from({ length }, (_, i) => i / length);
		const option = buildWinProbabilityOption(line, makeGame());
		const [away, home] = option.series as Array<{ data: number[] }>;

		expect(home!.data.length).toBeLessThanOrEqual(161);
		expect(home!.data.length).toBeGreaterThanOrEqual(Math.min(80, length));
		expect(away!.data).toHaveLength(home!.data.length);

		expect(home!.data[0]).toBe(0);
		expect(home!.data.at(-1)).toBe(Math.round((length - 1) / length * 100));
	});

	test('single-point input returns a valid two-series option without crashing', () => {
		const option = buildWinProbabilityOption([0.75], makeGame());
		const series = option.series as Array<{ data: number[] }>;
		expect(series).toHaveLength(2);
		expect(series[0]!.data).toHaveLength(1);
		expect(series[1]!.data).toHaveLength(1);
		expect(series[0]!.data[0]! + series[1]!.data[0]!).toBe(100);
	});
});

describe('buildTeamScoreOption', () => {
	const history: ScoreSnapshot[] = [62, 74, 85, 96].map((homeScore, index) => ({
		gameId: 'test-game',
		timestamp: 1_767_225_600_000 + index * 60_000,
		homeScore,
		awayScore: homeScore + 15 - index * 5,
	}));

	test('scales the team score axis to its data but not the PowerScore axis, because its series carries an area fill', () => {
		const teamAxis = buildTeamScoreOption(history, makeGame()).yAxis as { scale?: boolean };
		expect(teamAxis.scale).toBe(true);

		const snapshot = {
			gameId: 'test-game',
			timestamp: 1_767_225_600_000,
			total: 62,
			closeness: 30,
			lateGame: 10,
			momentum: 12,
			leadChanges: 6,
			comeback: 4,
			signalsSubtotal: 62,
			favoriteBonus: 0,
			favoriteTeamCount: 0,
		} as PowerScoreSnapshot;
		const powerScoreAxis = buildPowerScoreOption([snapshot]).yAxis as { scale?: boolean };
		expect(powerScoreAxis.scale).toBeUndefined();
	});
});

describe('buildLeadTrackerOption', () => {
	test('tooltip formatter escapes the leader\'s abbreviation before it reaches the HTML', () => {
		const history: ScoreSnapshot[] = [{ gameId: 'test-game', timestamp: 1_767_225_600_000, homeScore: 40, awayScore: 45 }];
		const option = buildLeadTrackerOption(history, makeGame('HOM', '<b>'));
		const tooltip = option.tooltip as { formatter?: (params: unknown) => string };
		const result = tooltip.formatter!([{ dataIndex: 0, axisValueLabel: '9:00 AM' }]);
		expect(result).toContain('&lt;b&gt;');
		expect(result).not.toContain('<b>');
	});
});
