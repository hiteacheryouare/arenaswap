import type { EChartsOption } from 'echarts';
import { scoreMaxTotal } from '@arenaswap/core/constants';
import type { Game, PowerScoreSnapshot, ScoreSnapshot } from '@arenaswap/core/types';
import {
	buildComponentContributionOption,
	buildLeadTrackerOption,
	buildPowerScoreOption,
	buildTeamScoreOption,
	buildWinProbabilityOption,
	contributionSignalIds,
} from '../src/components/gameDetailChartOptions';
import { signalPresentation } from '../src/components/scoringModeMeta';
import { signalColors } from '../src/components/signalColors';

interface seriesLike {
	type?: string;
	name?: string;
	stack?: string;
	data?: number[];
	showSymbol?: boolean;
	symbolSize?: number;
	lineStyle?: { color?: string; width?: number };
	itemStyle?: { color?: string };
}

const seriesOf = (option: EChartsOption): seriesLike[] => (option.series ?? []) as seriesLike[];
const labelsOf = (option: EChartsOption): string[] => (
	(option.xAxis as { data?: string[] } | undefined)?.data ?? []
);
const yAxisOf = (option: EChartsOption) => option.yAxis as { max?: number; min?: number; scale?: boolean } | undefined;
const byName = (option: EChartsOption, name: string): seriesLike => (
	seriesOf(option).find(entry => entry.name === name)!
);

const game: Game = {
	id: '401766123',
	league: 'nba',
	sportType: 'basketball',
	status: 'in',
	period: 4,
	clockSeconds: 138,
	homeTeam: { id: '5', name: 'Cleveland Cavaliers', abbreviation: 'CLE', score: 112, color: '#860038', alternateColor: '#FDBB30' },
	awayTeam: { id: '2', name: 'Boston Celtics', abbreviation: 'BOS', score: 110, color: '#007A33', alternateColor: '#BA9653' },
};

const minute = 60_000;
const firstPoll = Date.UTC(2025, 4, 13, 23, 12, 0);

const powerPoint = (index: number, overrides: Partial<PowerScoreSnapshot> = {}): PowerScoreSnapshot => ({
	gameId: game.id,
	timestamp: firstPoll + index * minute,
	total: 60 + index,
	closeness: 20,
	lateGame: 15,
	momentum: 10,
	leadChanges: 8,
	comeback: 5,
	signalsSubtotal: 58,
	favoriteBonus: 0,
	favoriteTeamCount: 0,
	reason: 'close late game',
	...overrides,
});

const scorePoint = (index: number, awayScore: number, homeScore: number): ScoreSnapshot => ({
	gameId: game.id,
	timestamp: firstPoll + index * minute,
	awayScore,
	homeScore,
});

const srgbChannel = (value: number): number => {
	const scaled = value / 255;
	return scaled <= 0.04045 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
};

const contrastOnChart = (hex: string): number => {
	const [red, green, blue] = [1, 3, 5].map(at => Number.parseInt(hex.slice(at, at + 2), 16));
	const luminance = 0.2126 * srgbChannel(red!) + 0.7152 * srgbChannel(green!) + 0.0722 * srgbChannel(blue!);
	return (luminance + 0.05) / (0.0055 + 0.05);
};

describe('chart motion', () => {
	const history = [0, 1, 2].map(index => powerPoint(index));

	afterEach(() => {
		delete (globalThis as { matchMedia?: unknown }).matchMedia;
	});

	test('draws without animating when the reader asks for reduced motion', () => {
		expect(buildPowerScoreOption(history).animation).toBe(true);
		(globalThis as { matchMedia?: unknown }).matchMedia = (query: string) => ({ matches: query.includes('reduce') });
		expect(buildPowerScoreOption(history).animation).toBe(false);
		expect(buildWinProbabilityOption([0.4, 0.5], game).animation).toBe(false);
	});
});

describe('every chart draws a single reading as a point', () => {
	// Quirk: A single-point line has no segment to stroke, so with symbols off it renders an empty chart.
	test('shows a symbol for a lone reading and drops it once there is a line to see', () => {
		const history = [0, 1, 2, 3, 4].map(index => powerPoint(index));
		const lone = seriesOf(buildPowerScoreOption([powerPoint(0)]))[0]!;
		expect(lone.showSymbol).toBe(true);
		expect(lone.symbolSize).toBeGreaterThanOrEqual(4);
		const line = seriesOf(buildPowerScoreOption(history))[0]!;
		expect(line.showSymbol).toBe(false);
		expect(line.symbolSize).toBe(0);

		for (const series of seriesOf(buildTeamScoreOption([scorePoint(0, 2, 0)], game))) {
			expect(series.showSymbol).toBe(true);
			expect(series.symbolSize).toBeGreaterThanOrEqual(4);
		}

		const loneProbability = buildWinProbabilityOption([0.62], game);
		const twoProbabilities = buildWinProbabilityOption([0.62, 0.58], game);
		for (const name of ['CLE', 'BOS']) {
			expect(byName(loneProbability, name).showSymbol).toBe(true);
			expect(byName(loneProbability, name).symbolSize).toBeGreaterThanOrEqual(4);
			expect(byName(twoProbabilities, name).showSymbol).toBe(false);
		}

		const [away] = seriesOf(buildLeadTrackerOption([scorePoint(0, 3, 1)], game));
		expect(away!.showSymbol).toBe(true);
	});
});

describe('buildPowerScoreOption', () => {
	const history = [0, 1, 2, 3, 4].map(index => powerPoint(index));

	test('plots the running total, one label per reading', () => {
		const option = buildPowerScoreOption(history);
		expect(seriesOf(option)[0]!.data).toEqual([60, 61, 62, 63, 64]);
		expect(labelsOf(option)).toHaveLength(history.length);
	});

	test('keeps the axis tall enough to hold the total, with headroom, and its baseline pinned for the area fill', () => {
		expect(yAxisOf(buildPowerScoreOption(history))!.max).toBeGreaterThan(scoreMaxTotal);
		const boosted = [...history, powerPoint(5, { total: scoreMaxTotal + 40 })];
		expect(yAxisOf(buildPowerScoreOption(boosted))!.max).toBe(scoreMaxTotal + 40);
		expect(yAxisOf(buildPowerScoreOption(history))!.scale).toBeUndefined();
	});

	test('draws an empty chart rather than throwing on a game with no readings yet', () => {
		const option = buildPowerScoreOption([]);
		expect(seriesOf(option)[0]!.data).toEqual([]);
		expect(yAxisOf(option)!.max).toBe(scoreMaxTotal + 15);
	});
});

describe('buildTeamScoreOption', () => {
	const history = [
		scorePoint(0, 98, 96),
		scorePoint(1, 104, 103),
		scorePoint(2, 108, 109),
		scorePoint(3, 110, 112),
	];

	test('names each line after its team, carries its score, labels one point per reading and lets the axis follow the window', () => {
		const option = buildTeamScoreOption(history, game);
		expect(byName(option, 'BOS').data).toEqual([98, 104, 108, 110]);
		expect(byName(option, 'CLE').data).toEqual([96, 103, 109, 112]);
		expect(labelsOf(option)).toHaveLength(history.length);
		for (const line of seriesOf(option)) expect(line.data).toHaveLength(history.length);
		expect(yAxisOf(option)!.scale).toBe(true);
	});
});

const drift = (count: number): number[] => (
	Array.from({ length: count }, (_, index) => 0.5 + (index / count) * 0.4)
);

describe('team colours', () => {
	const history = [scorePoint(0, 98, 96), scorePoint(1, 104, 103)];

	test('tell the teams apart, read against the dark chart and agree across the score, win probability and lead charts', () => {
		const score = buildTeamScoreOption(history, game);
		const probability = buildWinProbabilityOption(drift(20), game);
		const lead = buildLeadTrackerOption(history, game);
		for (const [name, side] of [['BOS', 'away'], ['CLE', 'home']] as const) {
			const color = byName(score, name).lineStyle!.color!;
			expect({ side, probability: byName(probability, name).lineStyle!.color }).toEqual({ side, probability: color });
			expect({ side, lead: byName(lead, name).lineStyle!.color }).toEqual({ side, lead: color });
			expect({ side, contrast: contrastOnChart(color) >= 3 }).toEqual({ side, contrast: true });
		}
		expect(byName(score, 'BOS').lineStyle!.color).not.toBe(byName(score, 'CLE').lineStyle!.color);
		expect(byName(probability, 'BOS').lineStyle!.color).not.toBe(byName(probability, 'CLE').lineStyle!.color);

		for (const line of seriesOf(score)) expect(line.itemStyle!.color).toBe(line.lineStyle!.color);

		const navyDerby: Game = {
			...game,
			awayTeam: { ...game.awayTeam, abbreviation: 'NYY', color: '#0C2340', alternateColor: '#FFFFFF' },
			homeTeam: { ...game.homeTeam, abbreviation: 'DET', color: '#0C2340', alternateColor: '#FA4616' },
		};
		const derby = buildTeamScoreOption(history, navyDerby);
		expect(byName(derby, 'NYY').lineStyle!.color).not.toBe(byName(derby, 'DET').lineStyle!.color);
	});
});

describe('buildWinProbabilityOption', () => {
	test('reads the axis as whole percentage points from 0 to 100', () => {
		const axis = (buildWinProbabilityOption(drift(20), game) as { yAxis?: { min?: number; max?: number; axisLabel?: { formatter?: (v: number) => string } } }).yAxis!;
		expect(axis.min).toBe(0);
		expect(axis.max).toBe(100);
		expect(axis.axisLabel!.formatter!(0)).toBe('0%');
		expect(axis.axisLabel!.formatter!(75)).toBe('75%');
	});

	test('keeps the two lines adding up to a whole game and holds a runaway at the rails', () => {
		const option = buildWinProbabilityOption(drift(200), game);
		const home = byName(option, 'CLE').data!;
		const away = byName(option, 'BOS').data!;
		expect(home).toHaveLength(away.length);
		for (let index = 0; index < home.length; index++) {
			expect(home[index]! + away[index]!).toBe(100);
		}
		const runaway = buildWinProbabilityOption([0, 0.5, 1], game);
		expect(byName(runaway, 'CLE').data).toEqual([0, 50, 100]);
		expect(byName(runaway, 'BOS').data).toEqual([100, 50, 0]);
	});

	test('thins a long game to something a popup can draw, keeping the opening and final reading, and leaves a short game alone', () => {
		const long = drift(1_000);
		const home = byName(buildWinProbabilityOption(long, game), 'CLE').data!;
		expect(home[0]).toBe(Math.round(long[0]! * 100));
		expect(home.at(-1)).toBe(Math.round(long.at(-1)! * 100));
		expect(byName(buildWinProbabilityOption(drift(5_000), game), 'CLE').data!.length).toBeLessThanOrEqual(82);
		expect(byName(buildWinProbabilityOption(drift(40), game), 'CLE').data).toHaveLength(40);
		const option = buildWinProbabilityOption(drift(300), game);
		expect(labelsOf(option)).toHaveLength(byName(option, 'CLE').data!.length);
	});

	// Quirk: The feed publishes no win probability for most leagues, and for none of them before the first
	// snap.
	test('draws nothing at all when there is no probability to draw', () => {
		expect(buildWinProbabilityOption([], game)).toEqual({});
	});

	test('lists the away team first and names both teams in the tooltip, each beside its own line colour', () => {
		const option = buildWinProbabilityOption(drift(20), game);
		expect(seriesOf(option).map(series => series.name)).toEqual([game.awayTeam.abbreviation, game.homeTeam.abbreviation]);
		const tooltip = (option as { tooltip?: { formatter?: (params: unknown) => string } }).tooltip!;
		const rendered = tooltip.formatter!([
			{ value: 62, seriesName: 'CLE', color: '#ab0047' },
			{ value: 38, seriesName: 'BOS', color: '#00a544' },
		]);
		expect(rendered).toContain('CLE: 62%');
		expect(rendered).toContain('BOS: 38%');
		expect(rendered).toContain('color:#ab0047');
		expect(rendered).toContain('color:#00a544');
	});
});

describe('chart time labels', () => {
	test('format in the locale they are handed', () => {
		const history = [powerPoint(0)];
		const expected = new Date(history[0]!.timestamp).toLocaleTimeString('de', { hour: 'numeric', minute: '2-digit' });
		expect(labelsOf(buildPowerScoreOption(history, undefined, 'de'))).toEqual([expected]);
		expect(labelsOf(buildComponentContributionOption(history, undefined, undefined, 'de'))).toEqual([expected]);
	});
});

describe('buildComponentContributionOption', () => {
	const history = [powerPoint(0, {
		closeness: 21,
		lateGame: 17,
		momentum: 13,
		leadChanges: 9,
		comeback: 4,
	})];

	test('names each signal in the language it is given', () => {
		const labels: Record<string, string> = { closeness: 'Ausgeglichenheit', lateGame: 'Spätphase', momentum: 'Momentum', leadChanges: 'Führungswechsel', comeback: 'Aufholjagd' };
		const option = buildComponentContributionOption(history, undefined, id => labels[id]!);
		expect(byName(option, 'Ausgeglichenheit').data).toEqual([21]);
		expect(byName(option, 'Aufholjagd').data).toEqual([4]);
	});

	test('stacks five signals into one column, each under its own name reading its own field, in its own colour', () => {
		const option = buildComponentContributionOption(history);
		const bars = seriesOf(option);
		expect(bars).toHaveLength(5);
		expect(new Set(bars.map(bar => bar.stack))).toEqual(new Set(['signals']));
		expect(new Set(bars.map(bar => bar.type))).toEqual(new Set(['bar']));
		expect(byName(option, 'Closeness').data).toEqual([21]);
		expect(byName(option, 'Late-game').data).toEqual([17]);
		expect(byName(option, 'Momentum').data).toEqual([13]);
		expect(byName(option, 'Lead changes').data).toEqual([9]);
		expect(byName(option, 'Comeback').data).toEqual([4]);
		expect(byName(option, 'Momentum').itemStyle!.color).toBe(signalColors.momentum);
		const colors = bars.map(bar => bar.itemStyle!.color);
		expect(new Set(colors).size).toBe(colors.length);
	});

	test('labels one column per reading, and draws an empty stack on none', () => {
		const option = buildComponentContributionOption([powerPoint(0), powerPoint(1), powerPoint(2)]);
		expect(labelsOf(option)).toHaveLength(3);
		for (const bar of seriesOf(option)) expect(bar.data).toHaveLength(3);
		for (const bar of seriesOf(buildComponentContributionOption([]))) expect(bar.data).toEqual([]);
	});
});

describe('buildComponentContributionOption across modes', () => {
	const blowout = (index: number) => powerPoint(index, {
		modeId: 'blowouts',
		signals: { blowoutMargin: 41, sustained: 22, timing: 9, pileOn: 6 },
	});

	test('draws a Blowouts game in its own four signals, each in its own tone, and a Fantasy game from its own signals', () => {
		const option = buildComponentContributionOption([blowout(0), blowout(1)]);
		const bars = seriesOf(option);
		expect(bars.map(bar => bar.name)).toEqual(['Margin', 'Lead held', 'Early rout', 'Piling on']);
		expect(byName(option, 'Margin').data).toEqual([41, 41]);
		expect(byName(option, 'Piling on').itemStyle!.color).toBe(signalPresentation.pileOn.color);
		expect(new Set(bars.map(bar => bar.itemStyle!.color)).size).toBe(4);
		expect(new Set(bars.map(bar => bar.stack))).toEqual(new Set(['signals']));

		const fantasy = buildComponentContributionOption([powerPoint(0, { modeId: 'fantasy', signals: { situation: 38, production: 20, exposure: 10 } })]);
		expect(seriesOf(fantasy).map(bar => [bar.name, bar.data])).toEqual([
			['In the action', [38]],
			['Fantasy points', [20]],
			['Your players', [10]],
		]);
	});

	test('keys only the current mode, drops Blowouts after switching back to Classic and falls back to Classic\'s five before any reading', () => {
		const switched = [powerPoint(0), powerPoint(1, { modeId: 'classic', signals: { closeness: 30, lateGame: 0, momentum: 0, leadChanges: 0, comeback: 0 } }), blowout(2)];
		expect(contributionSignalIds(switched)).toEqual(['blowoutMargin', 'sustained', 'timing', 'pileOn']);
		const switchedOption = buildComponentContributionOption(switched);
		expect(seriesOf(switchedOption).map(bar => bar.name)).toEqual(['Margin', 'Lead held', 'Early rout', 'Piling on']);
		expect(byName(switchedOption, 'Margin').data).toEqual([0, 0, 41]);

		const back = [powerPoint(0), blowout(1), blowout(2), powerPoint(3), powerPoint(4)];
		expect(contributionSignalIds(back)).toEqual(['closeness', 'lateGame', 'momentum', 'leadChanges', 'comeback']);
		const backOption = buildComponentContributionOption(back);
		expect(seriesOf(backOption).map(bar => bar.name)).toEqual(['Closeness', 'Late-game', 'Momentum', 'Lead changes', 'Comeback']);
		expect(byName(backOption, 'Closeness').data).toEqual([20, 0, 0, 20, 20]);

		expect(contributionSignalIds([])).toEqual(['closeness', 'lateGame', 'momentum', 'leadChanges', 'comeback']);
	});
});

describe('buildLeadTrackerOption', () => {
	const scores = [scorePoint(0, 10, 4), scorePoint(1, 12, 12), scorePoint(2, 14, 30)];

	test('splits the signed margin into each team\'s side of zero', () => {
		const option = buildLeadTrackerOption(scores, game);
		const [away, home] = seriesOf(option) as (seriesLike & { areaStyle?: { color?: string } })[];
		expect(away!.name).toBe('BOS');
		expect(away!.data).toEqual([6, 0, 0]);
		expect(home!.name).toBe('CLE');
		expect(home!.data).toEqual([0, 0, -16]);
		expect(away!.areaStyle!.color).toBe(away!.lineStyle!.color);
		expect(home!.areaStyle!.color).toBe(home!.lineStyle!.color);
		expect(away!.lineStyle!.color).not.toBe(home!.lineStyle!.color);
	});

	test('labels the axis in margins, not signs, and says who leads and by how much at each reading', () => {
		const formatter = (buildLeadTrackerOption(scores, game).yAxis as { axisLabel: { formatter: (value: number) => string } }).axisLabel.formatter;
		expect(formatter(-10)).toBe('10');
		expect(formatter(10)).toBe('10');
		const tooltip = (buildLeadTrackerOption(scores, game).tooltip as { formatter: (params: unknown) => string }).formatter;
		const at = (index: number) => tooltip([{ axisValueLabel: 't', dataIndex: index, marker: '', seriesName: '', value: 0 }]);
		expect(at(0)).toContain('BOS by 6');
		expect(at(1)).toContain('Tied');
		expect(at(2)).toContain('CLE by 16');
	});
});
