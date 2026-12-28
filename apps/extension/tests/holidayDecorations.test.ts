import type { Game } from '@arenaswap/core/types';
import {
	accumulationDepth,
	bowlGameOf,
	hasBunting,
	hasFireworks,
	isChristmasGame,
	isDecember,
	isDemoSeason,
	isSnowing,
	isHomeOpenerSeries,
	isThanksgivingWeek,
	noDecorations,
	inningProgress,
	periodProgress,
	resolveDecorationDate,
	resolveDecorations,
	stockingFills,
	thanksgivingDate,
} from '../utils/holidayDecorations';

const allOn = {
	holidayDecorationsEnabled: true,
	holidaySnowEnabled: true,
	holidayLightsEnabled: true,
	holidayLeavesEnabled: true,
	holidayChristmasEnabled: true,
	holidayBuntingEnabled: true,
	holidayFireworksEnabled: true,
	holidayBowlsEnabled: true,
};

const football = (over: Partial<Game> = {}): Game => ({
	id: 'g',
	league: 'nfl',
	sportType: 'football',
	status: 'in',
	period: 1,
	clockSeconds: 900,
	homeTeam: { id: 'h', name: 'Buffalo Bills', abbreviation: 'BUF', score: 0 },
	awayTeam: { id: 'a', name: 'Green Bay Packers', abbreviation: 'GB', score: 0 },
	...over,
});

describe('isSnowing', () => {
	test('matches every wording ESPN uses for snow and nothing else', () => {
		expect(isSnowing(football({ weather: { temperatureF: 24, conditionLabel: 'Snow' } }))).toBe(true);
		expect(isSnowing(football({ weather: { temperatureF: 24, conditionLabel: 'Light Snow' } }))).toBe(true);
		expect(isSnowing(football({ weather: { temperatureF: 24, conditionLabel: 'Snow Showers/Wind' } }))).toBe(true);
		expect(isSnowing(football({ weather: { temperatureF: 28, conditionLabel: 'Flurries' } }))).toBe(true);
		expect(isSnowing(football({ weather: { temperatureF: 30, conditionLabel: 'Sleet' } }))).toBe(true);
		expect(isSnowing(football({ weather: { temperatureF: 27, conditionLabel: 'Mostly cloudy w/ snow' } }))).toBe(true);
		expect(isSnowing(football({ weather: { temperatureF: 29, conditionLabel: 'Partly sunny w/ flurries' } }))).toBe(true);
		expect(isSnowing(football({ weather: { temperatureF: 20, conditionLabel: 'Cold' } }))).toBe(false);
		expect(isSnowing(football({ weather: { temperatureF: 40, conditionLabel: 'Heavy Rain' } }))).toBe(false);
		expect(isSnowing(football())).toBe(false);
	});
});

describe('thanksgiving', () => {
	test('finds the fourth Thursday of November', () => {
		expect(thanksgivingDate(2026).getDate()).toBe(26);
		expect(thanksgivingDate(2027).getDate()).toBe(25);
		expect(thanksgivingDate(2025).getDate()).toBe(27);
	});

	test('covers the Thanksgiving week and stops at the days either side', () => {
		expect(isThanksgivingWeek(new Date(2026, 10, 23, 12))).toBe(true);
		expect(isThanksgivingWeek(new Date(2026, 10, 26, 12))).toBe(true);
		expect(isThanksgivingWeek(new Date(2026, 10, 29, 23))).toBe(true);
		expect(isThanksgivingWeek(new Date(2026, 10, 22, 23))).toBe(false);
		expect(isThanksgivingWeek(new Date(2026, 10, 30, 0))).toBe(false);
		expect(isThanksgivingWeek(new Date(2026, 9, 26, 12))).toBe(false);
	});
});

describe('isDecember', () => {
	test('runs the whole month and no further', () => {
		expect(isDecember(new Date(2026, 11, 1))).toBe(true);
		expect(isDecember(new Date(2026, 11, 31, 23))).toBe(true);
		expect(isDecember(new Date(2026, 10, 30))).toBe(false);
		expect(isDecember(new Date(2027, 0, 1))).toBe(false);
	});
});

describe('periodProgress', () => {
	test('reads a counting-down clock against the league period length', () => {
		expect(periodProgress(football({ period: 1, clockSeconds: 900 }))).toBe(0);
		expect(periodProgress(football({ period: 1, clockSeconds: 450 }))).toBe(0.5);
		expect(periodProgress(football({ period: 4, clockSeconds: 0 }))).toBe(1);
	});

	test('takes the elapsed offset back off a soccer second half', () => {
		const secondHalf = football({ league: 'epl', sportType: 'soccer', period: 2, clockSeconds: 4050 });
		expect(periodProgress(secondHalf)).toBe(0.5);
		const firstHalf = football({ league: 'epl', sportType: 'soccer', period: 1, clockSeconds: 1350 });
		expect(periodProgress(firstHalf)).toBe(0.5);
		const stoppage = football({ league: 'epl', sportType: 'soccer', period: 2, clockSeconds: 5700 });
		expect(periodProgress(stoppage)).toBe(1);
	});
});

const baseball = (over: Partial<Game> = {}): Game => ({
	id: 'b',
	league: 'mlb',
	sportType: 'baseball',
	status: 'in',
	period: 6,
	clockSeconds: 0,
	homeTeam: { id: 'h', name: 'Washington Nationals', abbreviation: 'WSH', score: 2 },
	awayTeam: { id: 'a', name: 'Miami Marlins', abbreviation: 'MIA', score: 1 },
	...over,
});

describe('inningProgress', () => {
	test('reads an inning in sixths, handing over at the midpoint and filling on the last out', () => {
		expect(inningProgress(baseball({ topOfInning: true, bso: { balls: 0, strikes: 0, outs: 0 } }))).toBe(0);
		expect(inningProgress(baseball({ topOfInning: true, bso: { balls: 0, strikes: 0, outs: 1 } }))).toBeCloseTo(1 / 6);
		expect(inningProgress(baseball({ topOfInning: true, bso: { balls: 0, strikes: 0, outs: 2 } }))).toBeCloseTo(2 / 6);
		expect(inningProgress(baseball({ topOfInning: true, bso: { balls: 0, strikes: 0, outs: 3 } }))).toBe(0.5);
		expect(inningProgress(baseball({ topOfInning: false, bso: { balls: 0, strikes: 0, outs: 0 } }))).toBe(0.5);
		expect(inningProgress(baseball({ topOfInning: false, bso: { balls: 0, strikes: 0, outs: 2 } }))).toBeCloseTo(5 / 6);
		expect(inningProgress(baseball({ topOfInning: false, bso: { balls: 0, strikes: 0, outs: 3 } }))).toBe(1);
		expect(inningProgress(baseball())).toBe(0);
	});

	test('routes the clockless leagues here through periodProgress', () => {
		const sixthWithTwoDown = baseball({ topOfInning: false, bso: { balls: 1, strikes: 2, outs: 1 } });
		expect(periodProgress(sixthWithTwoDown)).toBeCloseTo(4 / 6);
		expect(accumulationDepth(sixthWithTwoDown)).toBeCloseTo(0.444, 3);
	});
});

describe('accumulationDepth', () => {
	test('accumulates depth period by period, resets each period and caps in overtime', () => {
		expect(accumulationDepth(football({ status: 'pre', period: 0, clockSeconds: 0 }))).toBe(0);
		expect(accumulationDepth(football({ status: 'post', period: 4, clockSeconds: 0 }))).toBe(1);
		const endOf = (period: number) => accumulationDepth(football({ period, clockSeconds: 0 }));
		expect(endOf(1)).toBe(0.25);
		expect(endOf(2)).toBe(0.5);
		expect(endOf(3)).toBe(0.75);
		expect(endOf(4)).toBe(1);
		expect(accumulationDepth(football({ period: 4, clockSeconds: 900 }))).toBe(0);
		expect(accumulationDepth(football({ period: 5, clockSeconds: 0 }))).toBe(1);
	});
});

describe('resolveDecorations', () => {
	const december = new Date(2026, 11, 14, 13);
	const thanksgivingWeek = new Date(2026, 10, 26, 13);
	const august = new Date(2026, 7, 14, 13);
	const snowy = football({ period: 4, clockSeconds: 0, weather: { temperatureF: 24, conditionLabel: 'Snow' } });

	test('the parent switch turns off all three', () => {
		expect(resolveDecorations(snowy, december, { ...allOn, holidayDecorationsEnabled: false }))
			.toEqual(noDecorations);
	});

	test('lights hang all December regardless of the weather or the sport', () => {
		expect(resolveDecorations(football(), december, allOn).lights).toBe(true);
		expect(resolveDecorations(football(), august, allOn).lights).toBe(false);
		expect(resolveDecorations(football(), december, { ...allOn, holidayLightsEnabled: false }).lights).toBe(false);
	});

	test('snow falls whenever it is snowing, and depth is only reported while something falls', () => {
		expect(resolveDecorations(snowy, august, allOn).falling).toBe('snow');
		expect(resolveDecorations(football(), august, allOn).falling).toBe(null);
		expect(resolveDecorations(snowy, august, { ...allOn, holidaySnowEnabled: false }).falling).toBe(null);
		expect(resolveDecorations(snowy, december, allOn).depth).toBe(1);
		expect(resolveDecorations(football({ period: 4, clockSeconds: 0 }), december, allOn).depth).toBe(0);
	});

	test('leaves take the Thanksgiving week off snow for football only, and turning them off gives it back', () => {
		expect(resolveDecorations(snowy, thanksgivingWeek, allOn).falling).toBe('leaves');
		expect(resolveDecorations(snowy, december, allOn).falling).toBe('snow');
		const hockey = football({ league: 'nhl', sportType: 'hockey', weather: { temperatureF: 24, conditionLabel: 'Snow' } });
		expect(resolveDecorations(hockey, thanksgivingWeek, allOn).falling).toBe('snow');
		expect(resolveDecorations(snowy, thanksgivingWeek, { ...allOn, holidayLeavesEnabled: false }).falling).toBe('snow');
	});
});

describe('demo season', () => {
	const september = new Date(2026, 8, 3, 13);

	test('leaves the real date alone, and borrows a date the real rules would decorate', () => {
		expect(resolveDecorationDate(september, 'real')).toBe(september);
		expect(isThanksgivingWeek(resolveDecorationDate(september, 'thanksgiving'))).toBe(true);
		expect(isDecember(resolveDecorationDate(september, 'december'))).toBe(true);
		expect(resolveDecorationDate(new Date(2027, 4, 1), 'thanksgiving').getFullYear()).toBe(2027);
		expect(resolveDecorationDate(new Date(2031, 4, 1), 'thanksgiving').getDate()).toBe(thanksgivingDate(2031).getDate());
	});

	test('rejects a stored season it does not recognize', () => {
		expect(isDemoSeason('december')).toBe(true);
		expect(isDemoSeason('halloween')).toBe(false);
		expect(isDemoSeason(undefined)).toBe(false);
	});

	test('borrowed dates decorate the same snowy game: lights in December, leaves at Thanksgiving', () => {
		const snowy = football({ period: 4, clockSeconds: 0, weather: { temperatureF: 26, conditionLabel: 'Snow' } });
		const december = resolveDecorationDate(september, 'december');
		expect(resolveDecorations(snowy, december, allOn)).toEqual({ ...noDecorations, lights: true, falling: 'snow', depth: 1 });
		const thanksgiving = resolveDecorationDate(september, 'thanksgiving');
		expect(resolveDecorations(snowy, thanksgiving, allOn).falling).toBe('leaves');
		expect(resolveDecorations(snowy, thanksgiving, allOn).lights).toBe(false);
	});
});

describe('snow is a weather rule, not a sport rule', () => {
	const snowyWeather = { temperatureF: 27, conditionLabel: 'Snow' };
	const august = new Date(2026, 7, 14, 13);

	test('falls on every sport that reports it and on none without it', () => {
		const sports = [
			{ league: 'nfl' as const, sportType: 'football' as const },
			{ league: 'mls' as const, sportType: 'soccer' as const },
			{ league: 'mlb' as const, sportType: 'baseball' as const },
			{ league: 'nhl' as const, sportType: 'hockey' as const },
		];
		for (const sport of sports) {
			const game = football({ ...sport, weather: snowyWeather });
			expect(resolveDecorations(game, august, allOn).falling).toBe('snow');
		}
		const quietSports = ['football', 'soccer', 'baseball', 'hockey'] as const;
		for (const sportType of quietSports) {
			const game = football({ sportType, weather: { temperatureF: 21, conditionLabel: 'Cloudy' } });
			expect(resolveDecorations(game, august, allOn).falling).toBe(null);
		}
	});
});

const parseThroughFetch = async (event: unknown): Promise<Game> => {
	(globalThis as { fetch: typeof fetch }).fetch = (async () => ({
		ok: true,
		status: 200,
		headers: new Headers(),
		json: async () => ({ events: [event] }),
	})) as unknown as typeof fetch;
	jest.resetModules();
	const { fetchGames: freshFetchGames } = require('@arenaswap/sideline') as typeof import('@arenaswap/sideline');
	const games = await freshFetchGames(['nfl']);
	expect(games).toHaveLength(1);
	return games[0]!;
};

describe('a dome game and the snow decoration, end to end', () => {
	const domeEvent = {
		id: 'dome',
		date: '2026-12-14T18:00:00.000Z',
		weather: { displayValue: 'Snow', temperature: 19, highTemperature: 19, conditionId: '22' },
		competitions: [{
			competitors: [
				{ id: 'h', homeAway: 'home', score: '17', team: { displayName: 'Minnesota Vikings', abbreviation: 'MIN' } },
				{ id: 'a', homeAway: 'away', score: '14', team: { displayName: 'Green Bay Packers', abbreviation: 'GB' } },
			],
			status: { period: 4, displayClock: '5:00', type: { state: 'in', name: 'STATUS_IN_PROGRESS' } },
			venue: { fullName: 'U.S. Bank Stadium', address: { city: 'Minneapolis', state: 'MN' }, indoor: true },
		}],
	};

	const openAirEvent = {
		...domeEvent,
		id: 'open-air',
		competitions: [{
			...domeEvent.competitions[0],
			venue: { fullName: 'Lambeau Field', address: { city: 'Green Bay', state: 'WI' }, indoor: false },
		}],
	};

	const december = new Date(2026, 11, 14, 13);

	test('the roof takes the snow off the screen', async () => {
		const game = await parseThroughFetch(domeEvent);
		expect(game.venueName).toBe('U.S. Bank Stadium');
		expect(game.weather).toBeUndefined();
		expect(isSnowing(game)).toBe(false);
		expect(resolveDecorations(game, december, allOn).falling).toBe(null);
		expect(resolveDecorations(game, december, allOn).depth).toBe(0);
	});

	test('the same reading outdoors still snows', async () => {
		const game = await parseThroughFetch(openAirEvent);
		expect(game.weather).toEqual({ temperatureF: 19, conditionLabel: 'Snow', conditionCode: 22 });
		expect(isSnowing(game)).toBe(true);
		expect(resolveDecorations(game, december, allOn).falling).toBe('snow');
	});
});

const mlbGame = (over: Partial<Game> = {}, homeRecord?: string): Game => football({
	league: 'mlb',
	sportType: 'baseball',
	period: 3,
	clockSeconds: 0,
	homeTeam: { id: 'h', name: 'Philadelphia Phillies', abbreviation: 'PHI', score: 0, homeRecord },
	awayTeam: { id: 'a', name: 'Atlanta Braves', abbreviation: 'ATL', score: 0 },
	...over,
});

describe('Christmas', () => {
	const christmas = new Date(2026, 11, 25, 15);
	const boxingDay = new Date(2026, 11, 26, 10);
	const basketball = (over: Partial<Game> = {}) => football({ league: 'nba', sportType: 'basketball', ...over });
	const soccer = football({ league: 'epl', sportType: 'soccer' });

	test('is decided by day and sport: the 25th, football the day before, soccer on Boxing Day', () => {
		expect(isChristmasGame(basketball(), christmas)).toBe(true);
		expect(isChristmasGame(football(), christmas)).toBe(true);
		expect(isChristmasGame(football({ league: 'nhl', sportType: 'hockey' }), christmas)).toBe(false);
		expect(isChristmasGame(basketball(), boxingDay)).toBe(false);
		const christmasEve = new Date(2026, 11, 24, 15);
		expect(isChristmasGame(football(), christmasEve)).toBe(true);
		expect(isChristmasGame(football({ league: 'ncaaf' }), christmasEve)).toBe(true);
		expect(isChristmasGame(basketball(), christmasEve)).toBe(false);
		expect(isChristmasGame(soccer, boxingDay)).toBe(true);
		expect(isChristmasGame(soccer, christmas)).toBe(false);
	});

	test('follows the game\'s own date before tip-off, during it and after the final', () => {
		const christmasNight = basketball({ startTime: new Date(2026, 11, 25, 22, 30).toISOString() });
		const weekBefore = new Date(2026, 11, 18, 12);
		const afterMidnight = new Date(2026, 11, 26, 0, 40);
		const weekAfter = new Date(2027, 0, 1, 12);
		expect(isChristmasGame({ ...christmasNight, status: 'pre' }, weekBefore)).toBe(true);
		expect(isChristmasGame(christmasNight, afterMidnight)).toBe(true);
		expect(isChristmasGame({ ...christmasNight, status: 'post' }, weekAfter)).toBe(true);
		const dayAfter = basketball({ status: 'pre', startTime: new Date(2026, 11, 26, 19).toISOString() });
		expect(isChristmasGame(dayAfter, weekBefore)).toBe(false);
	});

	test('has its own switch, apart from the December lights', () => {
		const lightsOff = resolveDecorations(basketball(), christmas, { ...allOn, holidayLightsEnabled: false });
		expect(lightsOff.christmas).toBe(true);
		expect(lightsOff.lights).toBe(false);
		expect(resolveDecorations(basketball(), christmas, { ...allOn, holidayChristmasEnabled: false }).christmas).toBe(false);
	});
});

describe('stockings', () => {
	const withScore = (home: number, away: number, over: Partial<Game> = {}) => {
		const game = football(over);
		return { ...game, homeTeam: { ...game.homeTeam, score: home }, awayTeam: { ...game.awayTeam, score: away } };
	};

	test('fill the leader to the top and the other in proportion, and stay empty before anyone scores', () => {
		expect(stockingFills(withScore(24, 12))).toEqual({ home: { treats: 3, coal: false }, away: { treats: 2, coal: false } });
		expect(stockingFills(withScore(3, 21)).home.treats).toBe(1);
		expect(stockingFills(withScore(0, 0))).toEqual({ home: { treats: 0, coal: false }, away: { treats: 0, coal: false } });
	});

	test('give the loser coal at the final', () => {
		expect(stockingFills(withScore(110, 104, { status: 'post' })).away).toEqual({ treats: 0, coal: true });
		expect(stockingFills(withScore(110, 104, { status: 'in' })).away.coal).toBe(false);
		const draw = stockingFills(withScore(1, 1, { league: 'epl', sportType: 'soccer', status: 'post' }));
		expect(draw.home.coal || draw.away.coal).toBe(false);
	});

	test('still give coal to the side that lost the shootout', () => {
		const game = withScore(1, 1, { league: 'epl', sportType: 'soccer', status: 'post' });
		const shootout = { ...game, homeTeam: { ...game.homeTeam, shootoutScore: 4 }, awayTeam: { ...game.awayTeam, shootoutScore: 3 } };
		expect(stockingFills(shootout).away.coal).toBe(true);
		expect(stockingFills(shootout).home.coal).toBe(false);
	});
});

describe('bunting', () => {
	test('hangs for the home opener series, counting a final in its own record and skipping spring training', () => {
		expect(isHomeOpenerSeries(mlbGame({ status: 'pre' }, '0-0'))).toBe(true);
		expect(isHomeOpenerSeries(mlbGame({}, '2-0'))).toBe(true);
		expect(isHomeOpenerSeries(mlbGame({}, '2-1'))).toBe(false);
		expect(isHomeOpenerSeries(mlbGame({ status: 'post' }, '2-1'))).toBe(true);
		expect(isHomeOpenerSeries(mlbGame({ status: 'post' }, '3-1'))).toBe(false);
		expect(isHomeOpenerSeries(mlbGame({ isPreseason: true }, '0-0'))).toBe(false);
		expect(isHomeOpenerSeries(mlbGame())).toBe(false);
		expect(hasBunting(mlbGame({ isPreseason: true, isPostseason: true }))).toBe(false);
	});

	test('hangs on every postseason game', () => {
		expect(hasBunting(mlbGame({ isPostseason: true }, '45-36'))).toBe(true);
		expect(hasBunting(mlbGame({}, '45-36'))).toBe(false);
		expect(hasBunting(football({ isPostseason: true }))).toBe(false);
	});

	test('has its own switch', () => {
		const opener = mlbGame({}, '0-0');
		expect(resolveDecorations(opener, new Date(2026, 3, 2), allOn).bunting).toBe(true);
		expect(resolveDecorations(opener, new Date(2026, 3, 2), { ...allOn, holidayBuntingEnabled: false }).bunting).toBe(false);
	});
});

describe('fireworks', () => {
	const julyFourth = new Date(2026, 6, 4, 19);
	const canadaDay = new Date(2026, 6, 1, 19);
	const blueJays = mlbGame({ homeTeam: { id: 'h', name: 'Toronto Blue Jays', abbreviation: 'TOR', score: 0 } });

	test('are armed for MLB and MLS on the Fourth of July, Blue Jays on Canada Day, and have their own switch', () => {
		expect(hasFireworks(mlbGame(), julyFourth)).toBe(true);
		expect(hasFireworks(football({ league: 'mls', sportType: 'soccer' }), julyFourth)).toBe(true);
		expect(hasFireworks(football(), julyFourth)).toBe(false);
		expect(hasFireworks(mlbGame(), new Date(2026, 6, 5, 19))).toBe(false);
		expect(hasFireworks(blueJays, canadaDay)).toBe(true);
		expect(hasFireworks(mlbGame(), canadaDay)).toBe(false);
		expect(resolveDecorations(mlbGame(), julyFourth, { ...allOn, holidayFireworksEnabled: false }).fireworks).toBe(false);
	});

	test('can be borrowed in demo mode', () => {
		expect(hasFireworks(mlbGame(), resolveDecorationDate(new Date(2026, 0, 9), 'julyFourth'))).toBe(true);
		expect(isChristmasGame(football(), resolveDecorationDate(new Date(2026, 0, 9), 'christmas'))).toBe(true);
		expect(isChristmasGame(football({ league: 'epl', sportType: 'soccer' }), resolveDecorationDate(new Date(2026, 0, 9), 'boxingDay'))).toBe(true);
	});
});

describe('bowl games', () => {
	const newYearsDay = new Date(2027, 0, 1, 17);
	const bowl = (postseasonLabel: string, over: Partial<Game> = {}) => football({ league: 'ncaaf', isPostseason: true, postseasonLabel, ...over });

	test('are read from the round name whoever the sponsor is', () => {
		expect(bowlGameOf(bowl('Quarterfinal · Rose Bowl Game Pres. by Prudential'))).toBe('rose');
		expect(bowlGameOf(bowl('Quarterfinal · Chick-fil-A Peach Bowl'))).toBe('peach');
		expect(bowlGameOf(bowl('Quarterfinal · Goodyear Cotton Bowl Classic'))).toBe('cotton');
		expect(bowlGameOf(bowl('Quarterfinal · Vrbo Fiesta Bowl'))).toBe('fiesta');
		expect(bowlGameOf(bowl('Semifinal · Capital One Orange Bowl'))).toBe('orange');
		expect(bowlGameOf(bowl('Semifinal · Allstate Sugar Bowl'))).toBe('sugar');
	});

	test('leave every other game alone', () => {
		expect(bowlGameOf(bowl('Pop-Tarts Bowl'))).toBeNull();
		expect(bowlGameOf(bowl('National Championship'))).toBeNull();
		expect(bowlGameOf(bowl('Rose Bowl', { isPostseason: false }))).toBeNull();
		expect(bowlGameOf(bowl('Super Bowl LXI', { league: 'nfl' }))).toBeNull();
		expect(bowlGameOf(football({ league: 'ncaaf', isPostseason: true }))).toBeNull();
	});

	test('drop their own thing, ahead of any snow, and pile it up as the game goes on', () => {
		const falling = (label: string) => resolveDecorations(bowl(label, { weather: { temperatureF: 24, conditionLabel: 'Snow' } }), newYearsDay, allOn).falling;
		expect(['Rose Bowl', 'Peach Bowl', 'Cotton Bowl', 'Orange Bowl'].map(falling)).toEqual(['roses', 'peaches', 'cotton', 'oranges']);
		expect(resolveDecorations(bowl('Rose Bowl', { status: 'post' }), newYearsDay, allOn).depth).toBe(1);
	});

	test('hang papel picado in place of the December lights, and beads at the Sugar Bowl', () => {
		const fiesta = resolveDecorations(bowl('Fiesta Bowl'), new Date(2026, 11, 30, 19), allOn);
		expect(fiesta).toMatchObject({ papelPicado: true, lights: false, beads: false, falling: null });
		expect(resolveDecorations(bowl('Sugar Bowl'), newYearsDay, allOn)).toMatchObject({ papelPicado: false, beads: true, falling: null });
	});

	test('have their own switch, which gives the lights back', () => {
		const off = resolveDecorations(bowl('Fiesta Bowl'), new Date(2026, 11, 30, 19), { ...allOn, holidayBowlsEnabled: false });
		expect(off).toMatchObject({ papelPicado: false, lights: true });
		expect(resolveDecorations(bowl('Rose Bowl'), newYearsDay, { ...allOn, holidayBowlsEnabled: false }).falling).toBeNull();
	});
});
