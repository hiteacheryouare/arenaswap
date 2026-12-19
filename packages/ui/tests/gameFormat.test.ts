import { leagueConfigs, leagueConfigMap } from '@arenaswap/core/constants';
import type { LeagueId, SportType } from '@arenaswap/core/types';
import { formatBreak, formatPeriod, isHalftime } from '../src/components/gameFormat';
import { translateFrom } from '../src/components/defaultStrings';

const periodLabels: Record<LeagueId, string[]> = {
	nba: ['Q1', 'Q2', 'Q3', 'Q4', 'OT', '2OT', '3OT'],
	wnba: ['Q1', 'Q2', 'Q3', 'Q4', 'OT', '2OT', '3OT'],
	ncaab: ['1H', '2H', 'OT', '2OT', '3OT'],
	nhl: ['P1', 'P2', 'P3', 'OT', 'SO', 'SO'],
	ncaamh: ['P1', 'P2', 'P3', 'OT', 'SO', 'SO'],
	mlb: ['Inn 1', 'Inn 2', 'Inn 3', 'Inn 4', 'Inn 5', 'Inn 6', 'Inn 7', 'Inn 8', 'Inn 9', 'Inn 10', 'Inn 11', 'Inn 12'],
	nfl: ['Q1', 'Q2', 'Q3', 'Q4', 'OT', '2OT', '3OT'],
	ncaaf: ['Q1', 'Q2', 'Q3', 'Q4', 'OT', '2OT', '3OT'],
	mls: ['1H', '2H', 'ET1', 'ET2', 'PENS'],
	ncaaw: ['Q1', 'Q2', 'Q3', 'Q4', 'OT', '2OT', '3OT'],
	epl: ['1H', '2H', 'ET1', 'ET2', 'PENS'],
	fifawc: ['1H', '2H', 'ET1', 'ET2', 'PENS'],
	cbase: ['Inn 1', 'Inn 2', 'Inn 3', 'Inn 4', 'Inn 5', 'Inn 6', 'Inn 7', 'Inn 8', 'Inn 9', 'Inn 10', 'Inn 11', 'Inn 12'],
	csoft: ['Inn 1', 'Inn 2', 'Inn 3', 'Inn 4', 'Inn 5', 'Inn 6', 'Inn 7', 'Inn 8', 'Inn 9', 'Inn 10'],
	olybb: ['Inn 1', 'Inn 2', 'Inn 3', 'Inn 4', 'Inn 5', 'Inn 6', 'Inn 7', 'Inn 8', 'Inn 9', 'Inn 10', 'Inn 11', 'Inn 12'],
	wbbc: ['Inn 1', 'Inn 2', 'Inn 3', 'Inn 4', 'Inn 5', 'Inn 6', 'Inn 7', 'Inn 8', 'Inn 9', 'Inn 10', 'Inn 11', 'Inn 12'],
	ufl: ['Q1', 'Q2', 'Q3', 'Q4', 'OT', '2OT', '3OT'],
	olymih: ['P1', 'P2', 'P3', 'OT', 'SO', 'SO'],
	olywih: ['P1', 'P2', 'P3', 'OT', 'SO', 'SO'],
	olybkm: ['Q1', 'Q2', 'Q3', 'Q4', 'OT', '2OT', '3OT'],
	olybkw: ['Q1', 'Q2', 'Q3', 'Q4', 'OT', '2OT', '3OT'],
	olysocm: ['1H', '2H', 'ET1', 'ET2', 'PENS'],
	olysocw: ['1H', '2H', 'ET1', 'ET2', 'PENS'],
	laliga: ['1H', '2H', 'ET1', 'ET2', 'PENS'],
	bundesliga: ['1H', '2H', 'ET1', 'ET2', 'PENS'],
	seriea: ['1H', '2H', 'ET1', 'ET2', 'PENS'],
	ligamx: ['1H', '2H', 'ET1', 'ET2', 'PENS'],
	ucl: ['1H', '2H', 'ET1', 'ET2', 'PENS'],
	uel: ['1H', '2H', 'ET1', 'ET2', 'PENS'],
	nwsl: ['1H', '2H', 'ET1', 'ET2', 'PENS'],
	fifawwc: ['1H', '2H', 'ET1', 'ET2', 'PENS'],
};

const halftimePeriod: Record<LeagueId, number | null> = {
	nba: 2,
	wnba: 2,
	ncaab: 1,
	nhl: null,
	ncaamh: null,
	mlb: null,
	nfl: 2,
	ncaaf: 2,
	mls: 1,
	ncaaw: 2,
	epl: 1,
	fifawc: 1,
	cbase: null,
	csoft: null,
	olybb: null,
	wbbc: null,
	ufl: 2,
	olymih: null,
	olywih: null,
	olybkm: 2,
	olybkw: 2,
	olysocm: 1,
	olysocw: 1,
	laliga: 1,
	bundesliga: 1,
	seriea: 1,
	ligamx: 1,
	ucl: 1,
	uel: 1,
	nwsl: 1,
	fifawwc: 1,
};

const sourceFor = (league: LeagueId, period: number) => ({
	league,
	period,
	sportType: leagueConfigMap[league]!.sportType as SportType,
});

describe('the tables cover exactly the leagues ArenaSwap ships', () => {
	test('every shipped league has a row running from period 1 through three past regulation, so a new one cannot land unlabelled', () => {
		const shipped = leagueConfigs.map(config => config.id).toSorted();
		expect(Object.keys(periodLabels).toSorted()).toEqual(shipped);
		expect(Object.keys(halftimePeriod).toSorted()).toEqual(shipped);
		for (const config of leagueConfigs) {
			expect({ league: config.id, labels: periodLabels[config.id]!.length }).toEqual({ league: config.id, labels: config.regularPeriods + 3 });
		}
	});
});

describe('formatPeriod', () => {
	test('labels every shipped league the way the table says', () => {
		const wrong = leagueConfigs.flatMap(({ id }) => {
			const expected = periodLabels[id]!;
			const actual = expected.map((_, index) => formatPeriod(sourceFor(id, index + 1)));
			return JSON.stringify(actual) === JSON.stringify(expected) ? [] : [{ league: id, expected, actual }];
		});
		expect(wrong).toEqual([]);
	});

	test('finds only the break, and the break is a regulation period', () => {
		const wrong = leagueConfigs.flatMap(({ id, regularPeriods }) => {
			const expected = halftimePeriod[id];
			const problems: string[] = [];
			for (let period = 1; period <= regularPeriods + 3; period++) {
				if (isHalftime(sourceFor(id, period)) !== (period === expected)) problems.push(`${id} period ${period}`);
			}
			if (expected !== null && /^(OT|ET|PENS)/.test(periodLabels[id]![expected! - 1]!)) problems.push(`${id} breaks in overtime`);
			return problems;
		});
		expect(wrong).toEqual([]);
	});

	test('numbers hockey playoff overtime, ends Olympic playoff games in a shootout unless it is a medal game, and reads PENS for every soccer period after extra time', () => {
		for (const league of ['nhl', 'ncaamh'] as LeagueId[]) {
			const labels = [4, 5, 6, 7].map(period => formatPeriod({ league, period, sportType: 'hockey', isPostseason: true }));
			expect(labels).toEqual(['OT', '2OT', '3OT', '4OT']);
		}
		const olympic = (postseasonLabel: string, period = 5, league: LeagueId = 'olymih') => formatPeriod({ league, period, sportType: 'hockey', isPostseason: true, postseasonLabel });
		expect(formatPeriod({ league: 'olymih', period: 5, sportType: 'hockey', isPostseason: true })).toBe('SO');
		expect(olympic('Gold Medal Game')).toBe('2OT');
		expect(olympic('Bronze Medal Game')).toBe('2OT');
		expect(olympic('Semifinal')).toBe('SO');
		expect(olympic('Gold Medal Game', 6, 'olywih')).toBe('3OT');
		expect(formatPeriod({ league: 'ucl', period: 5, sportType: 'soccer' })).toBe('PENS');
		expect(formatPeriod({ league: 'ucl', period: 6, sportType: 'soccer' })).toBe('PENS');
	});

	test('falls back to a bare period for a league it has never seen, and reads an absent period as period 1 for the label but not for the halftime check', () => {
		expect(formatPeriod({ league: 'not-a-league' as LeagueId, period: 2, sportType: 'basketball' })).toBe('P2');
		expect(isHalftime({ league: 'not-a-league' as LeagueId, period: 1, sportType: 'basketball' })).toBe(false);
		expect(formatPeriod({ league: 'nba', sportType: 'basketball' })).toBe('Q1');
		expect(formatPeriod({ league: 'epl', sportType: 'soccer' })).toBe('1H');
		expect(formatPeriod({ league: 'mlb', sportType: 'baseball' })).toBe('Inn 1');
		expect(isHalftime({ league: 'epl', sportType: 'soccer' })).toBe(false);
		expect(isHalftime({ league: 'epl', sportType: 'soccer', period: 1 })).toBe(true);
	});
});

describe('formatBreak names the break the way a broadcast would', () => {
	test('the midpoint is halftime in every sport that has one, any other break says which period ended, and hockey just says intermission', () => {
		expect(formatBreak({ league: 'nba', sportType: 'basketball', period: 2 })).toBe('Halftime');
		expect(formatBreak({ league: 'nfl', sportType: 'football', period: 2 })).toBe('Halftime');
		expect(formatBreak({ league: 'ncaab', sportType: 'basketball', period: 1 })).toBe('Halftime');
		expect(formatBreak({ league: 'epl', sportType: 'soccer', period: 1 })).toBe('Halftime');
		expect(formatBreak({ league: 'nba', sportType: 'basketball', period: 3 })).toBe('End of Q3');
		expect(formatBreak({ league: 'nfl', sportType: 'football', period: 1 })).toBe('End of Q1');
		expect(formatBreak({ league: 'nhl', sportType: 'hockey', period: 1 })).toBe('Intermission');
		expect(formatBreak({ league: 'nhl', sportType: 'hockey', period: 2 })).toBe('Intermission');
	});
});

describe('formatPeriod translates', () => {
	const german = translateFrom(key => ({
		'gameCard.periodQuarter': 'Q{count}',
		'gameCard.periodFirstHalf': '1. HZ',
		'gameCard.periodSecondHalf': '2. HZ',
		'gameCard.period': '{count}. Drittel',
		'gameCard.periodInning': '{count}. Inning',
		'gameCard.periodOvertime': 'OT',
		'gameCard.periodOvertimeNumbered': '{count}OT',
		'gameCard.periodExtraTimeFirst': 'V1',
		'gameCard.periodExtraTimeSecond': 'V2',
		'gameCard.periodShootout': 'I.E.',
	} as Record<string, string>)[key]);
	const label = (league: LeagueId, period: number) => formatPeriod({ league, period, sportType: leagueConfigMap[league]!.sportType }, german);

	test('reads the table rows through the translator', () => {
		const rows: [LeagueId, number, string][] = [
			['nba', 2, 'Q2'],
			['nba', 6, '2OT'],
			['epl', 2, '2. HZ'],
			['epl', 3, 'V1'],
			['epl', 5, 'I.E.'],
			['nhl', 2, '2. Drittel'],
			['nhl', 4, 'OT'],
			['mlb', 7, '7. Inning'],
		];
		expect(rows.map(([league, period]) => label(league, period))).toEqual(rows.map(([, , expected]) => expected));
	});
});
