import { leagueConfigs } from '@arenaswap/core/constants';
import type { Game, LeagueId } from '@arenaswap/core/types';
import { buildBar, buildHeatCurve, leverage, liveBarFloorMs, occupancy, resolveRunMinutes } from '../entrypoints/guide/guideHeat';

const at = (iso: string) => new Date(iso).getTime();

const makeGame = (id: string, league: LeagueId, startTime: string, overrides: Partial<Game> = {}): Game => ({
	id,
	league,
	sportType: leagueConfigs.find(c => c.id === league)!.sportType,
	homeTeam: { id: `${id}-h`, name: 'Home', abbreviation: 'HOM', score: 0 },
	awayTeam: { id: `${id}-a`, name: 'Away', abbreviation: 'AWY', score: 0 },
	status: 'pre',
	period: 0,
	clockSeconds: 0,
	startTime,
	...overrides,
} as Game);

const barFor = (game: Game, isFavorite = false, now = at('2026-09-13T12:00:00Z')) => {
	const bar = buildBar(game, isFavorite, now);
	if (!bar) throw new Error('expected a bar');
	return bar;
};

describe('the per-league duration table', () => {
	test('every league has an ordered, positive run length, a longer knockout bar where it has one, and baseball is never given a basketball length', () => {
		const broken: Record<string, string[]> = {};
		for (const config of leagueConfigs) {
			const problems: string[] = [];
			const { p25, bar, p99 } = config.runMinutes;
			if (!(p25 <= bar && bar <= p99)) problems.push('p25 <= bar <= p99');
			if (!(p25 > 0)) problems.push('p25 > 0');
			if (config.knockoutRunMinutes && !(config.knockoutRunMinutes.bar > bar)) problems.push('knockout bar longer');
			if (config.sportType === 'baseball' && !(bar > 120)) problems.push('baseball bar over 120');
			if (problems.length) broken[config.id] = problems;
		}
		expect(broken).toEqual({});
	});

	test('the knockout table is selected by the postseason flag rather than the league alone', () => {
		const group = makeGame('g', 'fifawc', '2026-06-20T16:00:00Z');
		const knockout = makeGame('k', 'fifawc', '2026-07-05T16:00:00Z', { isPostseason: true });
		expect(resolveRunMinutes(group).bar).toBe(124);
		expect(resolveRunMinutes(knockout).bar).toBe(158);
	});
});

describe('occupancy', () => {
	const game = makeGame('nfl-1', 'nfl', '2026-09-13T17:00:00Z');

	test('is flat at 1 up to p25, tapers past it, is zero before the game and past p99, and never increases', () => {
		const bar = barFor(game);
		const p25 = resolveRunMinutes(game).p25;
		expect(occupancy(bar, bar.startMs)).toBe(1);
		expect(occupancy(bar, bar.startMs + (p25 - 1) * 60_000)).toBe(1);
		expect(occupancy(bar, bar.startMs + p25 * 60_000)).toBe(1);
		expect(occupancy(bar, bar.startMs + (p25 + 20) * 60_000)).toBeLessThan(1);
		expect(occupancy(bar, bar.startMs - 60_000)).toBe(0);
		expect(occupancy(bar, bar.startMs + resolveRunMinutes(game).p99 * 60_000)).toBe(0);
		let previous = 1;
		for (let m = 0; m <= 260; m += 5) {
			const value = occupancy(bar, bar.startMs + m * 60_000);
			expect(value).toBeLessThanOrEqual(previous + 1e-9);
			previous = value;
		}
	});
});

describe('leverage dead zones', () => {
	test('hockey reads zero in both intermissions, football at halftime, and baseball has no dead zone', () => {
		const hockey = barFor(makeGame('nhl-1', 'nhl', '2026-09-13T23:00:00Z'));
		const hockeyRun = hockey.endMs - hockey.startMs;
		expect(leverage(hockey, hockey.startMs + hockeyRun * 0.3)).toBe(0);
		expect(leverage(hockey, hockey.startMs + hockeyRun * 0.7)).toBe(0);
		const football = barFor(makeGame('nfl-1', 'nfl', '2026-09-13T17:00:00Z'));
		const footballRun = football.endMs - football.startMs;
		expect(leverage(football, football.startMs + footballRun * 0.48)).toBe(0);
		const baseball = barFor(makeGame('mlb-1', 'mlb', '2026-09-13T17:00:00Z'));
		const baseballRun = baseball.endMs - baseball.startMs;
		for (let f = 0.05; f < 1; f += 0.05) {
			expect(leverage(baseball, baseball.startMs + baseballRun * f)).toBeGreaterThan(0);
		}
	});

	test('every sport peaks at the end rather than the start', () => {
		for (const league of ['nfl', 'nba', 'ncaab', 'mlb', 'csoft', 'nhl', 'epl'] as LeagueId[]) {
			const bar = barFor(makeGame(`${league}-1`, league, '2026-09-13T17:00:00Z'));
			const run = bar.endMs - bar.startMs;
			expect(leverage(bar, bar.endMs)).toBeGreaterThan(leverage(bar, bar.startMs + run * 0.05));
		}
	});
});

describe('a live bar', () => {
	test('never ends behind the now line, however long the game has run', () => {
		const now = at('2026-09-13T23:30:00Z');
		const game = makeGame('nfl-1', 'nfl', '2026-09-13T17:00:00Z', { status: 'in' });
		const bar = barFor(game, false, now);
		expect(bar.endMs).toBeGreaterThanOrEqual(now + liveBarFloorMs);
	});

	test('runs a slow game past its slot by what regulation has left', () => {
		const now = at('2026-09-13T20:00:00Z');
		const game = makeGame('nfl-1', 'nfl', '2026-09-13T17:00:00Z', { status: 'in', period: 3, clockSeconds: 300 });
		const left = 195 * (1 - (2 + 600 / 900) / 4);
		expect(barFor(game, false, now).endMs).toBeCloseTo(now + left * 60_000, -3);
		expect(barFor(game, false, now).endMs).toBeGreaterThan(at('2026-09-13T17:00:00Z') + 195 * 60_000);
	});

	test('pulls a quick game in ahead of its slot', () => {
		const now = at('2026-09-13T19:00:00Z');
		const game = makeGame('mlb-1', 'mlb', '2026-09-13T17:00:00Z', { status: 'in', period: 8, topOfInning: false });
		const estimate = at('2026-09-13T17:00:00Z') + resolveRunMinutes(game).bar * 60_000;
		expect(barFor(game, false, now).endMs).toBeLessThan(estimate);
	});

	test('a scheduled game is not extended, so the floor cannot pull a whole slate forward', () => {
		const now = at('2026-09-13T23:30:00Z');
		const game = makeGame('nfl-1', 'nfl', '2026-09-13T17:00:00Z');
		expect(barFor(game, false, now).endMs).toBe(at('2026-09-13T17:00:00Z') + 195 * 60_000);
	});
});

describe('a final', () => {
	const game = makeGame('nba-1', 'nba', '2026-09-13T17:00:00Z', { status: 'post' });
	const estimate = at('2026-09-13T17:00:00Z') + resolveRunMinutes(game).bar * 60_000;

	test('ends where it actually ended', () => {
		const endedAt = at('2026-09-13T20:10:00Z');
		const bar = buildBar(game, false, Date.now(), endedAt);
		expect(bar?.endMs).toBe(endedAt);
		expect(bar?.endIsActual).toBe(true);
	});

	test('keeps its estimate when the end is unknown or implausible', () => {
		const bar = buildBar(game, false, Date.now());
		expect(bar?.endMs).toBe(estimate);
		expect(bar?.endIsActual).toBeUndefined();
		expect(buildBar(game, false, Date.now(), at('2026-09-13T16:00:00Z'))?.endMs).toBe(estimate);
	});

	test('ignores an end time on a game that is not final', () => {
		const live = makeGame('nba-1', 'nba', '2026-09-13T17:00:00Z', { status: 'in', period: 2, clockSeconds: 300 });
		expect(buildBar(live, false, at('2026-09-13T18:00:00Z'), at('2026-09-13T18:30:00Z'))?.endIsActual).toBeUndefined();
	});

	test('is running right up to a known end and not a moment after', () => {
		const endedAt = at('2026-09-13T19:05:00Z');
		const bar = buildBar(game, false, Date.now(), endedAt)!;
		expect(occupancy(bar, endedAt - 60_000)).toBe(1);
		expect(occupancy(bar, endedAt)).toBe(0);
	});
});

describe('the best-time band', () => {
	const now = at('2026-09-13T12:00:00Z');
	const nflSunday = () => {
		const bars = [];
		for (let i = 0; i < 9; i += 1) {
			bars.push(barFor(makeGame(`early-${i}`, 'nfl', '2026-09-13T17:00:00Z'), false, now));
		}
		for (let i = 0; i < 4; i += 1) {
			bars.push(barFor(makeGame(`late-${i}`, 'nfl', '2026-09-13T20:25:00Z'), false, now));
		}
		return bars;
	};

	const options = { weightFavorites: false, favoriteBonusPoints: 10 };

	test('lands where the most games are on, not where the fewest are finishing', () => {
		const bars = [];
		for (let i = 0; i < 3; i += 1) bars.push(barFor(makeGame(`early-${i}`, 'nfl', '2026-09-13T17:00:00Z'), false, now));
		for (let i = 0; i < 6; i += 1) bars.push(barFor(makeGame(`late-${i}`, 'nfl', '2026-09-13T19:00:00Z'), false, now));
		const { band } = buildHeatCurve(bars, options);
		expect(band!.gameCount).toBe(9);
	});

	test('lets late game break the tie when the same games are on all afternoon', () => {
		const { band } = buildHeatCurve(nflSunday(), options);
		expect(band!.gameCount).toBe(9);
		expect(band!.peakMs).toBeGreaterThan(at('2026-09-13T19:00:00Z'));
		expect(band!.peakMs).toBeLessThan(at('2026-09-13T20:25:00Z'));
	});

	test('is never narrower than half an hour, however sharp the peak', () => {
		const sparse = [
			barFor(makeGame('a', 'nhl', '2026-09-13T23:00:00Z'), false, now),
			barFor(makeGame('b', 'nba', '2026-09-14T01:00:00Z'), false, now),
		];
		const { band } = buildHeatCurve(sparse, options);
		expect(band!.toMs - band!.fromMs).toBeGreaterThanOrEqual(30 * 60_000);
		expect(band!.peakMs).toBeGreaterThanOrEqual(band!.fromMs);
		expect(band!.peakMs).toBeLessThanOrEqual(band!.toMs);
		const single = buildHeatCurve([barFor(makeGame('a', 'nhl', '2026-09-13T23:00:00Z'), false, now)], options).band!;
		expect(single.peakMs).toBeGreaterThanOrEqual(single.fromMs);
		expect(single.peakMs).toBeLessThanOrEqual(single.toMs);
	});

	test('looks only ahead of the moment it is given', () => {
		const tooLate = at('2026-09-13T21:40:00Z');
		const { band } = buildHeatCurve(nflSunday(), { ...options, notBeforeMs: tooLate });
		expect(band).not.toBeNull();
		expect(band!.fromMs).toBeGreaterThanOrEqual(tooLate);
		expect(band!.peakMs).toBeGreaterThanOrEqual(tooLate);
	});

	test('widens forward rather than back across the moment it is given', () => {
		const sparse = [barFor(makeGame('a', 'nhl', '2026-09-13T23:00:00Z'), false, now)];
		const { band: open } = buildHeatCurve(sparse, options);
		const { band } = buildHeatCurve(sparse, { ...options, notBeforeMs: open!.peakMs });
		expect(band!.fromMs).toBe(open!.peakMs);
		expect(band!.toMs - band!.fromMs).toBeGreaterThanOrEqual(30 * 60_000);
	});

	test('has no band once everything on the slate is over or the slate is empty', () => {
		const { band } = buildHeatCurve(nflSunday(), { ...options, notBeforeMs: at('2026-09-14T06:00:00Z') });
		expect(band).toBeNull();
		expect(buildHeatCurve([], options)).toEqual({ points: [], band: null });
	});

	test('favourite weighting moves the band on a sparse slate', () => {
		const bars = [
			barFor(makeGame('a', 'nba', '2026-09-13T23:00:00Z'), false, now),
			barFor(makeGame('b', 'nhl', '2026-09-14T02:00:00Z'), true, now),
		];
		const flat = buildHeatCurve(bars, { weightFavorites: false, favoriteBonusPoints: 10 });
		const weighted = buildHeatCurve(bars, { weightFavorites: true, favoriteBonusPoints: 10 });
		expect(weighted.band!.peakMs).not.toBe(flat.band!.peakMs);
		expect(weighted.band!.favoriteCount).toBe(1);
	});
});
