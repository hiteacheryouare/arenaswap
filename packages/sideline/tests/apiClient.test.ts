import { allLeagueIds, leagueLogoFallbacks, pollMinEagerMs } from '@arenaswap/core';
import { buildCurrentDayKeys } from '../src/dayWindow';

interface MockResponseInit {
	ok?: boolean;
	status?: number;
	cacheControl?: string;
}

const createResponse = (data: unknown, init: MockResponseInit = {}): Response => ({
	ok: init.ok ?? true,
	status: init.status ?? 200,
	headers: new Headers(init.cacheControl ? { 'cache-control': init.cacheControl } : {}),
	json: async () => data,
} as Response);

const fixtureStart = '2099-10-05T00:00:00.000Z';

const makeEvent = (params: {
	id: string;
	state: string;
	statusName?: string;
	shortDetail?: string;
	period: number;
	clock: string;
	homeScore: string;
	awayScore: string;
	date?: string;
	withOdds?: boolean;
	situation?: Record<string, unknown>;
	season?: Record<string, unknown>;
	notes?: Record<string, unknown>[];
	venue?: Record<string, unknown>;
	weather?: Record<string, unknown>;
	attendance?: number;
	homeShootoutScore?: number;
	awayShootoutScore?: number;
	homeExtra?: Record<string, unknown>;
	awayExtra?: Record<string, unknown>;
}): Record<string, unknown> => ({
	id: params.id,
	date: params.date ?? fixtureStart,
	...(params.weather !== undefined && { weather: params.weather }),
	...(params.season !== undefined && { season: params.season }),
	competitions: [
		{
			competitors: [
				{
					id: `home-${params.id}`,
					homeAway: 'home',
					score: params.homeScore,
					...(params.homeShootoutScore !== undefined && { shootoutScore: params.homeShootoutScore }),
					...params.homeExtra,
					team: {
						displayName: 'Home Team',
						abbreviation: 'HOM',
						logo: 'https://cdn.example/home.png',
						color: 'abc',
						alternateColor: '123abc',
					},
				},
				{
					id: `away-${params.id}`,
					homeAway: 'away',
					score: params.awayScore,
					...(params.awayShootoutScore !== undefined && { shootoutScore: params.awayShootoutScore }),
					...params.awayExtra,
					team: {
						displayName: 'Away Team',
						abbreviation: 'AWY',
						logo: 'https://cdn.example/away.png',
						color: 'not-a-color',
						alternateColor: '0f0',
					},
				},
			],
			status: {
				period: params.period,
				displayClock: params.clock,
				type: {
					state: params.state,
					name: params.statusName ?? 'STATUS',
					...(params.shortDetail !== undefined && { shortDetail: params.shortDetail }),
				},
			},
			situation: params.situation,
			...(params.notes !== undefined && { notes: params.notes }),
			venue: params.venue ?? { fullName: 'Arena Name' },
			...(params.attendance !== undefined && { attendance: params.attendance }),
			broadcasts: [{ names: [' ESPN ', 'ESPN'] }],
			geoBroadcasts: [{ media: { shortName: 'ESPN2' } }],
			odds: params.withOdds === false
				? undefined
				: [{
					details: 'HOM -2.5',
					overUnder: '210.5',
					provider: {
						displayName: 'DraftKings',
						logos: [
							{ href: 'https://cdn.example/dark.png', rel: ['dark'] },
							{ href: 'https://cdn.example/light.png', rel: ['light'] },
						],
					},
				}],
		},
	],
});

const getCompetition = (event: Record<string, unknown>): Record<string, unknown> => (
	(event.competitions as Record<string, unknown>[])[0]!
);

const dateOf = (url: unknown): string => new URL(String(url)).searchParams.get('dates') ?? '';
const easternToday = (): string => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date()).replaceAll('-', '');

const emptyDay = () => createResponse({ events: [] });

const datesAsked = (fetchMock: jest.Mock): string[] => [...new Set(fetchMock.mock.calls
	.map(([url]) => dateOf(url))
	.filter(dates => dates !== ''))].toSorted();

const toUrl = (input: RequestInfo | URL): string => {
	if (typeof input === 'string') return input;
	if (input instanceof URL) return input.toString();
	return input.url;
};

const loadApiClient = (): typeof import('../src/apiClient') => {
	jest.resetModules();
	return require('../src/apiClient') as typeof import('../src/apiClient');
};

const loadRequestPool = () => require('../src/requestPool') as typeof import('../src/requestPool');

const loadTeamLogos = () => require('../src/teamLogos') as typeof import('../src/teamLogos');

const isLivePoll = (url: string): boolean => buildCurrentDayKeys().includes(dateOf(url));

const mockSingleEvent = (event: Record<string, unknown>) => {
	const fetchMock = jest.fn().mockResolvedValue(createResponse({ events: [event] }));
	(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
	return loadApiClient();
};

const leaderCategory = (name: string, shortDisplayName: string, player: string, displayValue: string) => ({
	name,
	shortDisplayName,
	abbreviation: shortDisplayName,
	leaders: [{ displayValue, athlete: { displayName: player, shortName: player } }],
});

const withHeadshot = (cat: ReturnType<typeof leaderCategory>, url: string) => ({
	...cat,
	leaders: cat.leaders.map(l => ({ ...l, athlete: { ...l.athlete, headshot: url } })),
});

describe('apiClient', () => {
	beforeEach(() => {
		jest.useFakeTimers({
			now: new Date('2026-05-01T12:00:00.000Z'),
			advanceTimers: true,
			doNotFake: ['hrtime', 'nextTick', 'performance', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'setImmediate', 'clearImmediate', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'],
		});
	});
	afterEach(() => jest.useRealTimers());

	test('returns empty results and avoids fetch when enabled leagues list is empty', async () => {
		const fetchMock = jest.fn();
		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;

		const { fetchGamesWithLeagueLogos, fetchGames } = loadApiClient();
		expect(await fetchGamesWithLeagueLogos([])).toEqual({ games: [], leagueLogos: {}, leagueSchedules: {}, shedLeagues: [] });
		expect(await fetchGames([])).toEqual([]);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	test('fetches and parses teams for requested leagues, including NCAA groups params', async () => {
		const fetchMock = jest.fn().mockImplementation(async (input: RequestInfo | URL) => {
			const url = toUrl(input);
			if (url.includes('/basketball/nba/teams')) {
				return createResponse({
					sports: [{
						leagues: [{
							teams: [{
								team: {
									id: '1610612738',
									displayName: 'Boston Celtics',
									abbreviation: 'BOS',
									logos: [{ href: 'https://cdn.example/celtics.png' }],
								},
							}],
						}],
					}],
				});
			}
			if (url.includes('/basketball/mens-college-basketball/teams')) {
				return createResponse({
					sports: [{
						leagues: [{
							teams: [{
								team: {
									id: '194',
									displayName: 'Duke Blue Devils',
									logos: [{ href: 'https://cdn.example/duke.png' }],
								},
							}, {
								team: {
									id: '',
									displayName: 'Ignore Me',
									abbreviation: 'IGN',
								},
							}],
						}],
					}],
				});
			}
			throw new Error(`Unexpected URL requested: ${url}`);
		});

		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
		loadApiClient();
		const { fetchTeamsForLeagues } = loadTeamLogos();

		const teams = await fetchTeamsForLeagues(['nba', 'ncaab']);

		expect(teams).toEqual([
			{
				leagueId: 'nba',
				id: '1610612738',
				name: 'Boston Celtics',
				abbreviation: 'BOS',
				logo: 'https://cdn.example/celtics.png',
			},
			{
				leagueId: 'ncaab',
				id: '194',
				name: 'Duke Blue Devils',
				abbreviation: 'DUK',
				logo: 'https://cdn.example/duke.png',
			},
		]);

		const requestedUrls = fetchMock.mock.calls.map(([input]) => new URL(toUrl(input as RequestInfo | URL)));
		expect(requestedUrls.map(url => url.pathname)).toEqual([
			'/apis/site/v2/sports/basketball/nba/teams',
			'/apis/site/v2/sports/basketball/mens-college-basketball/teams',
		]);
		expect(requestedUrls.map(url => url.searchParams.get('limit'))).toEqual(['1000', '1000']);
		expect(requestedUrls.map(url => url.searchParams.get('groups'))).toEqual([null, null]);
	});

	test('keeps successful team results when one league request fails', async () => {
		const fetchMock = jest.fn().mockImplementation(async (input: RequestInfo | URL) => {
			const url = toUrl(input);
			if (url.includes('/basketball/nba/teams')) {
				return createResponse({
					sports: [{
						leagues: [{
							teams: [{
								team: {
									id: '1610612747',
									displayName: 'Los Angeles Lakers',
									abbreviation: 'LAL',
								},
							}],
						}],
					}],
				});
			}
			if (url.includes('/football/nfl/teams')) return createResponse({ message: 'temporary outage' }, { ok: false, status: 503 });
			throw new Error(`Unexpected URL requested: ${url}`);
		});

		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
		loadApiClient();
		const { fetchTeamsForLeagues } = loadTeamLogos();

		await expect(fetchTeamsForLeagues(['nba', 'nfl'])).resolves.toEqual([
			{
				leagueId: 'nba',
				id: '1610612747',
				name: 'Los Angeles Lakers',
				abbreviation: 'LAL',
				logo: undefined,
			},
		]);
	});

	test('names the leagues that failed when others still loaded', async () => {
		const fetchMock = jest.fn().mockImplementation(async (url: string) => {
			if (url.includes('/basketball/nba/teams')) {
				return createResponse({ sports: [{ leagues: [{ teams: [{ team: { id: '13', displayName: 'Los Angeles Lakers', abbreviation: 'LAL' } }] }] }] });
			}
			return createResponse({ message: 'temporary outage' }, { ok: false, status: 503 });
		});

		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
		loadApiClient();
		const { fetchTeamsWithFailures } = loadTeamLogos();

		const result = await fetchTeamsWithFailures(['nba', 'nfl']);
		expect(result.teams.map(team => team.name)).toEqual(['Los Angeles Lakers']);
		expect(result.failedLeagues).toEqual(['nfl']);
	});

	test('throws when every team request fails', async () => {
		const fetchMock = jest.fn().mockResolvedValue(emptyDay())
			.mockResolvedValueOnce(createResponse({ message: 'temporary outage' }, { ok: false, status: 503 }))
			.mockRejectedValueOnce(new Error('network down'));

		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
		loadApiClient();
		const { fetchTeamsForLeagues } = loadTeamLogos();

		await expect(fetchTeamsForLeagues(['nba', 'nfl'])).rejects.toThrow('Failed to fetch teams for nba: HTTP 503');
	});

	test('parses live and upcoming games with logos, broadcasts, odds, and colors', async () => {
		const fetchMock = jest.fn().mockResolvedValue(emptyDay())
			.mockResolvedValueOnce(createResponse({
				leagues: [{ logos: [{ href: 'https://cdn.example/nba-logo.png' }] }],
				events: [
					makeEvent({
						id: 'live-1',
						state: 'in_progress',
						statusName: 'HALFTIME',
						period: 2,
						clock: '10:05',
						homeScore: '101',
						awayScore: '99',
					}),
					makeEvent({
						id: 'final-1',
						state: 'post',
						period: 4,
						clock: '0:00',
						homeScore: '120',
						awayScore: '112',
					}),
				],
			}))
			.mockResolvedValueOnce(createResponse({
				events: [
					makeEvent({
						id: 'pre-1',
						state: 'scheduled',
						period: 1,
						clock: '0:00',
						homeScore: '0',
						awayScore: '0',
					}),
				],
			}));

		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
		const { fetchGamesWithLeagueLogos } = loadApiClient();

		const result = await fetchGamesWithLeagueLogos(['nba']);
		expect(result.games.map(game => game.id).toSorted()).toEqual(['live-1', 'pre-1']);
		expect(result.leagueLogos.nba).toBe('https://cdn.example/nba-logo.png');

		const live = result.games.find(game => game.id === 'live-1');
		expect(live).toMatchObject({
			status: 'in',
			intermission: true,
			period: 2,
			clockSeconds: 605,
			venueName: 'Arena Name',
			broadcasts: ['ESPN', 'ESPN2'],
			odds: {
				details: 'HOM -2.5',
				overUnder: 210.5,
				provider: {
					name: 'DraftKings',
					logoUrl: 'https://cdn.example/light.png',
					darkLogoUrl: 'https://cdn.example/dark.png',
				},
			},
		});
		expect(live?.homeTeam.color).toBe('#AABBCC');
		expect(live?.awayTeam.color).toBe('#00FF00');

		const upcoming = result.games.find(game => game.id === 'pre-1');
		expect(upcoming?.status).toBe('pre');
		expect(upcoming?.startTime).toBe(fixtureStart);

		const calledUrls = fetchMock.mock.calls.map(([url]) => String(url));
		expect(calledUrls[0]).toContain('/basketball/nba/scoreboard');
		expect(calledUrls[1]).toContain('dates=');
	});

	test('uses upcomingDays to build the dates query parameter', async () => {
		jest.useFakeTimers().setSystemTime(new Date('2026-09-05T12:00:00.000Z'));
		const fetchMock = jest.fn().mockResolvedValue(createResponse({ events: [] }));
		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
		const { fetchGamesWithLeagueLogos } = loadApiClient();

		await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: true, upcomingDays: 3 });

		expect(datesAsked(fetchMock)).toEqual([
			'20260903', '20260904', '20260905', '20260906', '20260907', '20260908',
		]);
	});

	test('supports includeUpcoming=false with only one scoreboard request', async () => {
		const fetchMock = jest.fn().mockResolvedValue(createResponse({
			events: [
				makeEvent({
					id: 'mlb-live',
					state: 'in',
					period: 7,
					clock: '0:00',
					homeScore: '3',
					awayScore: '2',
				}),
			],
		}));

		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
		const { fetchGamesWithLeagueLogos } = loadApiClient();

		const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
		expect(datesAsked(fetchMock)).toEqual(buildCurrentDayKeys().toSorted());
		expect(fetchMock.mock.calls.every(([url]) => isLivePoll(String(url)))).toBe(true);
		expect(result.games).toHaveLength(1);
		expect(result.leagueLogos.mlb).toBe(leagueLogoFallbacks.mlb);
	});

	test('parses sub-minute clock values sent without a leading "0:" prefix', async () => {
		const fetchMock = jest.fn().mockResolvedValue(createResponse({
			events: [
				makeEvent({ id: 'sub-min-int', state: 'in', period: 4, clock: '45', homeScore: '98', awayScore: '96' }),
				makeEvent({ id: 'sub-min-float', state: 'in', period: 4, clock: '45.3', homeScore: '98', awayScore: '96' }),
				makeEvent({ id: 'sub-min-dec-75', state: 'in', period: 4, clock: '0.75', homeScore: '98', awayScore: '96' }),
				makeEvent({ id: 'sub-min-dec-5', state: 'in', period: 4, clock: '0.5', homeScore: '98', awayScore: '96' }),
			],
		}));
		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
		const { fetchGamesWithLeagueLogos } = loadApiClient();

		const result = await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: false });
		const intGame = result.games.find(g => g.id === 'sub-min-int');
		const floatGame = result.games.find(g => g.id === 'sub-min-float');
		const dec75Game = result.games.find(g => g.id === 'sub-min-dec-75');
		const dec5Game = result.games.find(g => g.id === 'sub-min-dec-5');
		expect(intGame?.clockSeconds).toBe(45);
		expect(floatGame?.clockSeconds).toBe(45);
		expect(dec75Game?.clockSeconds).toBe(1);
		expect(dec5Game?.clockSeconds).toBe(1);
	});

	test('parses soccer prime-notation clock values (e.g. "85\'", "90\'+8\'")', async () => {
		const fetchMock = jest.fn().mockResolvedValue(createResponse({
			events: [
				makeEvent({ id: 'soccer-normal', state: 'in', period: 2, clock: "85'", homeScore: '1', awayScore: '0' }),
				makeEvent({ id: 'soccer-stoppage', state: 'in', period: 2, clock: "90'+8'", homeScore: '1', awayScore: '1' }),
				makeEvent({ id: 'soccer-45', state: 'in', period: 1, clock: "45'", homeScore: '0', awayScore: '0' }),
				makeEvent({ id: 'soccer-zero', state: 'in', period: 1, clock: "0'", homeScore: '0', awayScore: '0' }),
			],
		}));
		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
		const { fetchGamesWithLeagueLogos } = loadApiClient();

		const result = await fetchGamesWithLeagueLogos(['mls'], { includeUpcoming: false });
		const normalGame = result.games.find(g => g.id === 'soccer-normal');
		const stoppageGame = result.games.find(g => g.id === 'soccer-stoppage');
		const halfGame = result.games.find(g => g.id === 'soccer-45');
		const zeroGame = result.games.find(g => g.id === 'soccer-zero');
		expect(normalGame?.clockSeconds).toBe(5100);
		expect(stoppageGame?.clockSeconds).toBe(5880);
		expect(halfGame?.clockSeconds).toBe(2700);
		expect(zeroGame?.clockSeconds).toBe(0);
	});

	test('defensively handles malformed events, clocks, colors, and odds variants', async () => {
		const missingCompetitors = makeEvent({
			id: 'missing-competitors',
			state: 'in',
			period: 1,
			clock: '9:59',
			homeScore: '5',
			awayScore: '4',
		});
		const missingCompetitorsCompetition = getCompetition(missingCompetitors);
		const competitors = missingCompetitorsCompetition.competitors as Record<string, unknown>[];
		missingCompetitorsCompetition.competitors = [competitors[0]];

		const malformedStatus = makeEvent({
			id: 'malformed-status',
			state: 'in',
			period: 2,
			clock: '4:30',
			homeScore: '12',
			awayScore: '10',
		});
		getCompetition(malformedStatus).status = { type: {} };

		const fallbackLive = makeEvent({
			id: 'fallback-live',
			state: 'in_progress',
			period: 4,
			clock: 'not-a-clock',
			homeScore: 'abc',
			awayScore: '7',
		});
		const fallbackCompetition = getCompetition(fallbackLive);
		fallbackCompetition.status = { type: { state: ' in_progress ' }, displayClock: 'not-a-clock' };
		const fallbackCompetitors = fallbackCompetition.competitors as Record<string, unknown>[];
		const fallbackHome = fallbackCompetitors.find(c => c.homeAway === 'home') as Record<string, unknown>;
		const fallbackAway = fallbackCompetitors.find(c => c.homeAway === 'away') as Record<string, unknown>;
		(fallbackHome.team as Record<string, unknown>).color = 'not-a-color';
		(fallbackHome.team as Record<string, unknown>).alternateColor = 'still-not-a-color';
		(fallbackAway.team as Record<string, unknown>).color = '112233';
		(fallbackAway.team as Record<string, unknown>).alternateColor = 'still-not-a-color';
		fallbackCompetition.odds = [{ details: '   ', overUnder: 'NaN' }];

		const oddsVariants = makeEvent({
			id: 'odds-variants',
			state: 'live',
			period: 3,
			clock: '2:11',
			homeScore: '88',
			awayScore: '87',
		});
		getCompetition(oddsVariants).odds = [{
			details: ' AWY +1.5 ',
			overUnder: '205.5',
			provider: {
				name: 'Caesars',
				logos: [{ href: 'https://cdn.example/first-logo.png', rel: ['dark'] }],
			},
		}];

		const fetchMock = jest.fn().mockResolvedValue(createResponse({
			events: [missingCompetitors, malformedStatus, fallbackLive, oddsVariants],
		}));
		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
		const { fetchGamesWithLeagueLogos } = loadApiClient();

		const result = await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: false });
		expect(result.games.map(game => game.id).toSorted()).toEqual(['fallback-live', 'odds-variants']);

		const fallbackGame = result.games.find(game => game.id === 'fallback-live');
		expect(fallbackGame).toMatchObject({
			status: 'in',
			period: 1,
			clockSeconds: 0,
		});
		expect(fallbackGame?.homeTeam.score).toBe(0);
		expect(fallbackGame?.homeTeam.color).toBeUndefined();
		expect(fallbackGame?.awayTeam.color).toBe('#112233');
		expect(fallbackGame?.odds).toBeUndefined();

		const oddsGame = result.games.find(game => game.id === 'odds-variants');
		expect(oddsGame?.odds).toEqual({
			details: 'AWY +1.5',
			overUnder: 205.5,
			provider: {
				name: 'Caesars',
				logoUrl: 'https://cdn.example/first-logo.png',
				darkLogoUrl: 'https://cdn.example/first-logo.png',
			},
		});
	});

	test('filters out post games across every day of the window', async () => {
		const liveDay = [
			makeEvent({
				id: 'today-live', state: 'in', period: 3, clock: '1:15', homeScore: '100', awayScore: '98',
			}),
			makeEvent({
				id: 'today-pre', state: 'scheduled', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
			}),
			makeEvent({
				id: 'today-post', state: 'post', period: 4, clock: '0:00', homeScore: '110', awayScore: '103',
			}),
		];
		const laterDay = [
			makeEvent({
				id: 'upcoming-pre', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
			}),
			makeEvent({
				id: 'upcoming-post', state: 'post', period: 4, clock: '0:00', homeScore: '91', awayScore: '90',
			}),
		];
		const fetchMock = jest.fn(async (url: string) => createResponse({
			events: isLivePoll(url) ? liveDay : laterDay,
		}));

		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
		const { fetchGamesWithLeagueLogos } = loadApiClient();

		const result = await fetchGamesWithLeagueLogos(['nba']);
		expect(result.games.map(game => game.id).toSorted()).toEqual(['today-live', 'today-pre', 'upcoming-pre']);
		expect(result.games.some(game => game.status === 'post')).toBe(false);
	});

	test('each league is asked at its own ESPN path', async () => {
		{
			const fetchMock = jest.fn().mockResolvedValue(createResponse({ events: [makeEvent({
				id: 'ncaab-live',
				state: 'live',
				period: 2,
				clock: '3:20',
				homeScore: '77',
				awayScore: '74',
				withOdds: false,
			})] }));

			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchLeagueLogos } = loadApiClient();

			await fetchLeagueLogos(['ncaab']);

			const calledUrls = fetchMock.mock.calls.map(([url]) => String(url));
			expect(calledUrls.length).toBeGreaterThan(1);
			expect(calledUrls.every(url => url.includes('groups=50'))).toBe(true);
		}

		{
			const fetchMock = jest.fn().mockResolvedValue(createResponse({ events: [makeEvent({
				id: 'ncaaw-live',
				state: 'live',
				period: 3,
				clock: '5:00',
				homeScore: '60',
				awayScore: '58',
				withOdds: false,
			})] }));

			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchLeagueLogos } = loadApiClient();

			await fetchLeagueLogos(['ncaaw']);

			const calledUrls = fetchMock.mock.calls.map(([url]) => String(url));
			expect(calledUrls.length).toBeGreaterThan(1);
			expect(calledUrls.every(url => url.includes('groups=50'))).toBe(true);
			expect(calledUrls[0]).toContain('/basketball/womens-college-basketball/scoreboard');
		}

		{
			const fetchMock = jest.fn().mockResolvedValue(emptyDay())
				.mockResolvedValueOnce(createResponse({
					leagues: [{ logos: [{ href: 'https://cdn.example/epl-logo.png' }] }],
					events: [makeEvent({
						id: 'epl-live',
						state: 'in',
						period: 2,
						clock: '25:00',
						homeScore: '1',
						awayScore: '0',
						withOdds: false,
					})],
				}))
				.mockResolvedValueOnce(createResponse({ events: [] }));

			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['epl']);
			expect(result.leagueLogos.epl).toBe('https://cdn.example/epl-logo.png');
			expect(result.games).toHaveLength(1);
			expect(result.games[0]!.id).toBe('epl-live');
			expect(result.games[0]!.league).toBe('epl');
			expect(result.games[0]!.sportType).toBe('soccer');

			const calledUrls = fetchMock.mock.calls.map(([url]) => String(url));
			expect(calledUrls[0]).toContain('/soccer/eng.1/scoreboard');
			expect(calledUrls[0]).not.toContain('groups=');
		}

		{
			const fetchMock = jest.fn().mockResolvedValue(emptyDay())
				.mockResolvedValueOnce(createResponse({
					leagues: [{ logos: [{ href: 'https://cdn.example/fifawc-logo.png' }] }],
					events: [makeEvent({
						id: 'fifawc-live',
						state: 'in',
						period: 2,
						clock: '40:00',
						homeScore: '1',
						awayScore: '1',
						withOdds: false,
					})],
				}))
				.mockResolvedValueOnce(createResponse({ events: [] }));

			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['fifawc']);
			expect(result.leagueLogos.fifawc).toBe('https://cdn.example/fifawc-logo.png');
			expect(result.games).toHaveLength(1);
			expect(result.games[0]!.id).toBe('fifawc-live');
			expect(result.games[0]!.league).toBe('fifawc');
			expect(result.games[0]!.sportType).toBe('soccer');

			const calledUrls = fetchMock.mock.calls.map(([url]) => String(url));
			expect(calledUrls[0]).toContain('/soccer/fifa.world/scoreboard');
			expect(calledUrls[0]).not.toContain('groups=');
		}
	});

	test('keeps the days that answered when one day of the window fails', async () => {
		jest.useFakeTimers().setSystemTime(new Date('2026-09-15T18:00:00.000Z'));
		try {
			const fetchMock = jest.fn(async (url: string) => {
				if (dateOf(url) === '20260920') return createResponse({}, { ok: false, status: 500 });
				if (isLivePoll(url)) return createResponse({ events: [] });
				return createResponse({
					leagues: [{ logos: [{ href: 'https://cdn.example/nba-upcoming-logo.png' }] }],
					events: [makeEvent({
						id: 'upcoming-only',
						state: 'scheduled',
						period: 1,
						clock: '0:00',
						homeScore: '0',
						awayScore: '0',
					})],
				});
			});

			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['nba']);
			expect(result.games.map(game => game.id)).toEqual(['upcoming-only']);
			expect(result.leagueLogos.nba).toBe('https://cdn.example/nba-upcoming-logo.png');
			expect(result.shedLeagues).toEqual([]);
		} finally {
			jest.useRealTimers();
		}
	});

	test('aggregates fulfilled leagues when another league fails entirely', async () => {
		const fetchMock = jest.fn(async (url: string) => {
			if (url.includes('/basketball/nba/scoreboard') && isLivePoll(url)) {
				return createResponse({
					leagues: [{ logos: [{ href: 'https://cdn.example/nba-logo.png' }] }],
					events: [makeEvent({
						id: 'nba-live',
						state: 'in',
						period: 2,
						clock: '5:00',
						homeScore: '60',
						awayScore: '58',
					})],
				});
			}
			if (url.includes('/basketball/nba/scoreboard') && !isLivePoll(url)) {
				return createResponse({
					events: [makeEvent({
						id: 'nba-pre',
						state: 'pre',
						period: 1,
						clock: '0:00',
						homeScore: '0',
						awayScore: '0',
					})],
				});
			}
			if (url.includes('/football/nfl/scoreboard')) {
				return createResponse({}, { ok: false, status: 500 });
			}
			throw new Error(`Unexpected url: ${url}`);
		});

		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
		const { fetchGamesWithLeagueLogos } = loadApiClient();

		const result = await fetchGamesWithLeagueLogos(['nba', 'nfl']);
		expect(result.games.map(game => game.id).toSorted()).toEqual(['nba-live', 'nba-pre']);
		expect(result.games.every(game => game.league === 'nba')).toBe(true);
		expect(result.leagueLogos).toEqual({ nba: 'https://cdn.example/nba-logo.png' });
	});

	test('baseball inning half and runners', async () => {
		{
			const fetchMock = jest.fn().mockResolvedValue(createResponse({
				events: [
					makeEvent({
						id: 'mlb-top',
						state: 'in',
						period: 7,
						clock: '0:00',
						homeScore: '3',
						awayScore: '2',
						shortDetail: 'Top 7th',
						situation: { onFirst: true, onSecond: false, onThird: true },
					}),
					makeEvent({
						id: 'mlb-bot',
						state: 'in',
						period: 4,
						clock: '0:00',
						homeScore: '1',
						awayScore: '1',
						shortDetail: 'Bot 4th',
						situation: { onFirst: false, onSecond: true, onThird: false },
					}),
				],
			}));

			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
			const top = result.games.find(g => g.id === 'mlb-top');
			const bot = result.games.find(g => g.id === 'mlb-bot');

			expect(top?.topOfInning).toBe(true);
			expect(top?.baseRunners).toEqual({ first: true, second: false, third: true });

			expect(bot?.topOfInning).toBe(false);
			expect(bot?.baseRunners).toEqual({ first: false, second: true, third: false });
		}

		{
			const fetchMock = jest.fn().mockResolvedValue(createResponse({
				events: [
					makeEvent({
						id: 'mlb-mid',
						state: 'in',
						period: 5,
						clock: '0:00',
						homeScore: '2',
						awayScore: '0',
						shortDetail: 'Mid 5th',
					}),
					makeEvent({
						id: 'mlb-no-shortdetail',
						state: 'in',
						period: 3,
						clock: '0:00',
						homeScore: '0',
						awayScore: '0',
					}),
				],
			}));

			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
			const mid = result.games.find(g => g.id === 'mlb-mid');
			const noDetail = result.games.find(g => g.id === 'mlb-no-shortdetail');

			expect(mid?.topOfInning).toBe(false);
			expect(mid?.baseRunners).toBeUndefined();

			expect(noDetail?.topOfInning).toBeUndefined();
			expect(noDetail?.baseRunners).toBeUndefined();
		}

		{
			const fetchMock = jest.fn().mockResolvedValue(createResponse({
				events: [
					makeEvent({
						id: 'nba-live',
						state: 'in',
						period: 3,
						clock: '5:00',
						homeScore: '88',
						awayScore: '84',
						shortDetail: 'Q3 5:00',
						situation: { onFirst: true, onSecond: true, onThird: true },
					}),
				],
			}));

			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: false });
			const game = result.games[0];

			expect(game?.topOfInning).toBeUndefined();
			expect(game?.baseRunners).toBeUndefined();
		}
	});

	test('deduplicates events that appear in both default and dates responses', async () => {
		const sharedEvent = makeEvent({
			id: 'shared-live',
			state: 'in',
			period: 2,
			clock: '5:00',
			homeScore: '55',
			awayScore: '52',
		});

		const fetchMock = jest.fn().mockResolvedValue(emptyDay())
			.mockResolvedValueOnce(createResponse({ events: [sharedEvent] }))
			.mockResolvedValueOnce(createResponse({
				events: [
					sharedEvent,
					makeEvent({
						id: 'dates-only-pre',
						state: 'pre',
						period: 1,
						clock: '0:00',
						homeScore: '0',
						awayScore: '0',
					}),
				],
			}));

		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
		const { fetchGamesWithLeagueLogos } = loadApiClient();

		const result = await fetchGamesWithLeagueLogos(['nba']);
		expect(result.games.map(g => g.id).toSorted()).toEqual(['dates-only-pre', 'shared-live']);
		expect(result.games.filter(g => g.id === 'shared-live')).toHaveLength(1);
	});

	test('fetchLiveGames filters out pre-game entries', async () => {
		const fetchMock = jest.fn().mockResolvedValue(emptyDay())
			.mockResolvedValueOnce(createResponse({
				events: [makeEvent({
					id: 'live-only',
					state: 'in',
					period: 3,
					clock: '1:30',
					homeScore: '95',
					awayScore: '94',
				})],
			}))
			.mockResolvedValueOnce(createResponse({
				events: [makeEvent({
					id: 'upcoming-only',
					state: 'pre',
					period: 1,
					clock: '0:00',
					homeScore: '0',
					awayScore: '0',
				})],
			}));

		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
		const { fetchLiveGames } = loadApiClient();

		const games = await fetchLiveGames(['nba']);
		expect(games).toHaveLength(1);
		expect(games[0]!.id).toBe('live-only');
		expect(games[0]!.status).toBe('in');
	});

	test('a null odds element never discards its event', async () => {
		{
			const postGame = makeEvent({
				id: 'post-null-odds',
				state: 'post',
				period: 2,
				clock: "90'",
				homeScore: '1',
				awayScore: '0',
			});
			getCompetition(postGame).odds = [null];

			const preGame = makeEvent({
				id: 'pre-valid',
				state: 'scheduled',
				period: 1,
				clock: "0'",
				homeScore: '0',
				awayScore: '0',
			});

			const fetchMock = jest.fn().mockResolvedValue(createResponse({
				events: [postGame, preGame],
			}));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['mls'], { includeUpcoming: false });
			expect(result.games.map(g => g.id)).toEqual(['pre-valid']);
			expect(result.games[0]!.status).toBe('pre');
		}

		{
			const rsa_mex = makeEvent({ id: 'rsa-mex', state: 'post', period: 2, clock: "90'", homeScore: '0', awayScore: '2' });
			getCompetition(rsa_mex).odds = [null];

			const cze_kor = makeEvent({ id: 'cze-kor', state: 'pre', period: 1, clock: "0'", homeScore: '0', awayScore: '0',
				date: '2026-06-12T02:00:00.000Z' });
			getCompetition(cze_kor).odds = [null];

			const fetchMock = jest.fn().mockResolvedValue(createResponse({
				events: [rsa_mex, cze_kor],
			}));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['fifawc'], { includeUpcoming: false });
			expect(result.games.map(g => g.id)).toEqual(['cze-kor']);
			expect(result.games[0]!.status).toBe('pre');
			expect(result.games[0]!.startTime).toBe('2026-06-12T02:00:00.000Z');
		}

		{
			const soccerLeagues = ['mls', 'epl', 'fifawc'] as const;
			for (const league of soccerLeagues) {
				const post = makeEvent({ id: 'post', state: 'post', period: 2, clock: "90'", homeScore: '1', awayScore: '0' });
				getCompetition(post).odds = [null];
				const pre = makeEvent({ id: 'pre', state: 'pre', period: 1, clock: "0'", homeScore: '0', awayScore: '0' });

				const fetchMock = jest.fn().mockResolvedValue(createResponse({ events: [post, pre] }));
				(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
				const { fetchGamesWithLeagueLogos } = loadApiClient();

				const result = await fetchGamesWithLeagueLogos([league], { includeUpcoming: false });
				expect(result.games.map(g => g.id)).toEqual(['pre']);
			}
		}
	});

	test('rich odds objects keep details, overUnder and provider', async () => {
		{
			const event = makeEvent({
				id: 'nfl-pre-rich-odds',
				state: 'pre',
				period: 1,
				clock: '0:00',
				homeScore: '0',
				awayScore: '0',
				withOdds: false,
			});
			getCompetition(event).odds = [{
				details: 'SEA -3.5',
				overUnder: 44.5,
				provider: {
					name: 'DraftKings',
					displayName: 'DraftKings',
					logos: [{ href: 'https://cdn.dk.com/dark.png', rel: ['dark'] }],
				},
				spread: -3.5,
				awayTeamOdds: { favorite: false, underdog: true },
				homeTeamOdds: { favorite: true, underdog: false },
				moneyline: { displayName: 'Moneyline', shortDisplayName: 'ML' },
				pointSpread: { displayName: 'Spread' },
				total: { displayName: 'Total' },
				link: 'https://sportsbook.draftkings.com/event/34118042',
				header: 'DraftKings',
				footer: 'footer text',
			}];

			const fetchMock = jest.fn().mockResolvedValue(createResponse({ events: [event] }));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['nfl'], { includeUpcoming: false });
			expect(result.games).toHaveLength(1);
			expect(result.games[0]!.id).toBe('nfl-pre-rich-odds');
			expect(result.games[0]!.odds).toMatchObject({
				details: 'SEA -3.5',
				overUnder: 44.5,
			});
		}

		{
			const event = makeEvent({
				id: 'nfl-pre-range',
				state: 'pre',
				period: 0,
				clock: '0:00',
				homeScore: '0',
				awayScore: '0',
				date: '2026-08-07T00:00:00.000Z',
				withOdds: false,
			});
			getCompetition(event).odds = [{
				details: 'CAR -1.5',
				overUnder: 35.5,
				provider: { name: 'DraftKings', logos: [{ href: 'https://cdn.dk.com/dark.png', rel: ['dark'] }, { href: 'https://cdn.dk.com/light.png', rel: ['light'] }] },
				spread: -1.5,
				awayTeamOdds: { favorite: false },
				homeTeamOdds: { favorite: true },
				moneyline: { displayName: 'Moneyline' },
				pointSpread: { displayName: 'Spread' },
			}];

			const fetchMock = jest.fn().mockResolvedValue(emptyDay())
				.mockResolvedValueOnce(createResponse({ events: [] }))
				.mockResolvedValueOnce(createResponse({ events: [event] }));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['nfl']);
			expect(result.games).toHaveLength(1);
			const game = result.games[0]!;
			expect(game.sportType).toBe('football');
			expect(game.league).toBe('nfl');
			expect(game.status).toBe('pre');
			expect(game.startTime).toBe('2026-08-07T00:00:00.000Z');
			expect(game.odds).toMatchObject({ details: 'CAR -1.5', overUnder: 35.5 });
			expect(game.topOfInning).toBeUndefined();
			expect(game.baseRunners).toBeUndefined();
		}

		{
			const groupGame = makeEvent({
				id: 'group-bih-can',
				state: 'pre',
				period: 1,
				clock: "0'",
				homeScore: '0',
				awayScore: '0',
				date: '2026-06-12T19:00:00.000Z',
				withOdds: false,
			});
			getCompetition(groupGame).odds = [{
				details: 'CAN -120',
				overUnder: 2.5,
				provider: { name: 'DraftKings', logos: [{ href: 'https://cdn.dk.com/dark.png', rel: ['dark'] }, { href: 'https://cdn.dk.com/light.png', rel: ['light'] }] },
				drawOdds: { moneyLine: 250 },
				total: { displayName: 'Total' },
				pointSpread: { displayName: 'Spread' },
				moneyline: { displayName: 'Moneyline' },
			}];

			const fetchMock = jest.fn().mockResolvedValue(emptyDay())
				.mockResolvedValueOnce(createResponse({ events: [] }))
				.mockResolvedValueOnce(createResponse({ events: [groupGame] }));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['fifawc']);
			expect(result.games).toHaveLength(1);
			const game = result.games[0]!;
			expect(game.odds).toMatchObject({ details: 'CAN -120', overUnder: 2.5 });
			expect(game.odds?.provider?.name).toBe('DraftKings');
		}
	});

	test('intermission comes from the status name', async () => {
		{
			const fetchMock = jest.fn().mockResolvedValue(createResponse({
				leagues: [{ logos: [{ href: 'https://cdn.example/nhl-logo.png' }] }],
				events: [makeEvent({
					id: 'nhl-live',
					state: 'in',
					statusName: 'END_PERIOD',
					period: 2,
					clock: '0:00',
					homeScore: '2',
					awayScore: '1',
				})],
			}));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['nhl'], { includeUpcoming: false });
			expect(result.games).toHaveLength(1);
			const game = result.games[0]!;
			expect(game.sportType).toBe('hockey');
			expect(game.league).toBe('nhl');
			expect(game.status).toBe('in');
			expect(game.period).toBe(2);
			expect(game.intermission).toBe(true);
			expect(game.homeTeam.score).toBe(2);
			expect(game.awayTeam.score).toBe(1);
			expect(game.startTime).toBe(fixtureStart);

		}

		for (const statusName of ['HALFTIME', 'STATUS_HALFTIME', 'END_PERIOD', 'INTERMISSION']) {
			const game = makeEvent({ id: 'soccer-break', state: 'in', statusName, period: 1, clock: "45'", homeScore: '1', awayScore: '0' });
			const fetchMock = jest.fn().mockResolvedValue(createResponse({ events: [game] }));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['mls'], { includeUpcoming: false });
			expect(result.games[0]!.intermission).toBe(true);
		}
	});

	test('every league maps to its sport, state and start time', async () => {
		{
			const fetchMock = jest.fn().mockResolvedValue(emptyDay())
				.mockResolvedValueOnce(createResponse({ events: [] }))
				.mockResolvedValueOnce(createResponse({
					leagues: [{ logos: [{ href: 'https://cdn.example/nhl-logo.png' }] }],
					events: [makeEvent({
						id: 'nhl-pre-range',
						state: 'pre',
						period: 1,
						clock: '0:00',
						homeScore: '0',
						awayScore: '0',
						date: '2026-10-10T00:00:00.000Z',
					})],
				}));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['nhl']);
			expect(result.games).toHaveLength(1);
			const game = result.games[0]!;
			expect(game.sportType).toBe('hockey');
			expect(game.league).toBe('nhl');
			expect(game.status).toBe('pre');
			expect(game.startTime).toBe('2026-10-10T00:00:00.000Z');
			expect(game.intermission).toBe(false);
			expect(game.topOfInning).toBeUndefined();
			expect(game.baseRunners).toBeUndefined();
		}

		{
			const fetchMock = jest.fn().mockResolvedValue(emptyDay())
				.mockResolvedValueOnce(createResponse({ events: [] }))
				.mockResolvedValueOnce(createResponse({
					events: [makeEvent({
						id: 'mlb-pre-range',
						state: 'pre',
						period: 1,
						clock: '0:00',
						homeScore: '0',
						awayScore: '0',
						date: '2026-06-14T23:10:00.000Z',
					})],
				}));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['mlb']);
			expect(result.games).toHaveLength(1);
			const game = result.games[0]!;
			expect(game.sportType).toBe('baseball');
			expect(game.league).toBe('mlb');
			expect(game.status).toBe('pre');
			expect(game.startTime).toBe('2026-06-14T23:10:00.000Z');
			expect(game.topOfInning).toBeUndefined();
			expect(game.baseRunners).toBeUndefined();
		}

		{
			const fetchMock = jest.fn().mockResolvedValue(emptyDay())
				.mockResolvedValueOnce(createResponse({ events: [] }))
				.mockResolvedValueOnce(createResponse({
					events: [makeEvent({
						id: 'ncaaf-pre-range',
						state: 'pre',
						period: 0,
						clock: '0:00',
						homeScore: '0',
						awayScore: '0',
						date: '2026-08-29T00:00:00.000Z',
					})],
				}));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['ncaaf']);
			expect(result.games).toHaveLength(1);
			const game = result.games[0]!;
			expect(game.sportType).toBe('football');
			expect(game.league).toBe('ncaaf');
			expect(game.status).toBe('pre');
			expect(game.startTime).toBe('2026-08-29T00:00:00.000Z');
		}

		{
			const events = Array.from({ length: 10 }, (_, i) => makeEvent({
				id: `wnba-pre-${i}`,
				state: 'pre',
				period: 1,
				clock: '0:00',
				homeScore: '0',
				awayScore: '0',
				date: `2026-07-${String(i + 1).padStart(2, '0')}T00:00:00.000Z`,
			}));

			const fetchMock = jest.fn().mockResolvedValue(emptyDay())
				.mockResolvedValueOnce(createResponse({ events: [] }))
				.mockResolvedValueOnce(createResponse({ events }));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['wnba']);
			expect(result.games).toHaveLength(10);
			for (const game of result.games) {
				expect(game.sportType).toBe('basketball');
				expect(game.league).toBe('wnba');
				expect(game.status).toBe('pre');
				expect(game.startTime).toBeDefined();
				expect(game.homeTeam.id).toBeTruthy();
				expect(game.awayTeam.id).toBeTruthy();
				expect(typeof game.homeTeam.score).toBe('number');
				expect(typeof game.awayTeam.score).toBe('number');
			}
		}

		{
			const liveGame = makeEvent({
				id: 'mls-live',
				state: 'in',
				period: 2,
				clock: "67'",
				homeScore: '1',
				awayScore: '0',
			});

			const fetchMock = jest.fn().mockResolvedValue(emptyDay())
				.mockResolvedValueOnce(createResponse({ events: [liveGame] }))
				.mockResolvedValueOnce(createResponse({ events: [] }));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['mls']);
			expect(result.games).toHaveLength(1);
			const game = result.games[0]!;
			expect(game.sportType).toBe('soccer');
			expect(game.league).toBe('mls');
			expect(game.status).toBe('in');
			expect(game.clockSeconds).toBe(67 * 60);
			expect(game.startTime).toBe(fixtureStart);
		}

		{
			const liveGame = makeEvent({
				id: 'epl-live',
				state: 'in',
				period: 1,
				clock: "33'",
				homeScore: '0',
				awayScore: '1',
			});

			const fetchMock = jest.fn().mockResolvedValue(emptyDay())
				.mockResolvedValueOnce(createResponse({ events: [liveGame] }))
				.mockResolvedValueOnce(createResponse({ events: [] }));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['epl']);
			expect(result.games).toHaveLength(1);
			const game = result.games[0]!;
			expect(game.sportType).toBe('soccer');
			expect(game.league).toBe('epl');
			expect(game.status).toBe('in');
			expect(game.clockSeconds).toBe(33 * 60);
			expect(game.startTime).toBe(fixtureStart);
		}

		{
			const preGame = makeEvent({ id: 'pre', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0', date: '2026-09-01T00:00:00.000Z' });
			const liveGame = makeEvent({ id: 'live', state: 'in', period: 3, clock: '5:00', homeScore: '88', awayScore: '85' });

			const fetchMock = jest.fn().mockResolvedValue(emptyDay())
				.mockResolvedValueOnce(createResponse({ events: [liveGame] }))
				.mockResolvedValueOnce(createResponse({ events: [preGame] }));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['nba']);
			const pre = result.games.find(g => g.id === 'pre')!;
			const live = result.games.find(g => g.id === 'live')!;
			expect(pre.startTime).toBe('2026-09-01T00:00:00.000Z');
			expect(live.startTime).toBe(fixtureStart);
		}
	});

	test('knockout placeholders with null odds still appear as upcoming', async () => {
		{
			const knockout = makeEvent({
				id: 'ko-r16',
				state: 'pre',
				period: 1,
				clock: "0'",
				homeScore: '0',
				awayScore: '0',
				date: '2026-06-28T19:00:00.000Z',
			});
			const comp = getCompetition(knockout);
			(comp.competitors as Record<string, unknown>[])[0]!.team = { displayName: 'Group A 2nd Place', abbreviation: '2A' };
			(comp.competitors as Record<string, unknown>[])[1]!.team = { displayName: 'Group B 2nd Place', abbreviation: '2B' };
			comp.odds = [null];

			const fetchMock = jest.fn().mockResolvedValue(emptyDay())
				.mockResolvedValueOnce(createResponse({ events: [] }))
				.mockResolvedValueOnce(createResponse({ events: [knockout] }));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['fifawc']);
			expect(result.games).toHaveLength(1);
			const game = result.games[0]!;
			expect(game.sportType).toBe('soccer');
			expect(game.status).toBe('pre');
			expect(game.startTime).toBe('2026-06-28T19:00:00.000Z');
			expect(game.odds).toBeUndefined();
			expect(game.homeTeam.name).toBe('Group A 2nd Place');
			expect(game.homeTeam.abbreviation).toBe('2A');
		}

		{
			const ko1 = makeEvent({ id: 'ko-1', state: 'pre', period: 1, clock: "0'", homeScore: '0', awayScore: '0', date: '2026-06-28T19:00:00.000Z' });
			getCompetition(ko1).odds = [null];
			const ko2 = makeEvent({ id: 'ko-2', state: 'pre', period: 1, clock: "0'", homeScore: '0', awayScore: '0', date: '2026-06-29T17:00:00.000Z' });
			getCompetition(ko2).odds = [null];
			const group = makeEvent({ id: 'group-1', state: 'pre', period: 1, clock: "0'", homeScore: '0', awayScore: '0', date: '2026-06-12T19:00:00.000Z', withOdds: false });

			const fetchMock = jest.fn().mockResolvedValue(emptyDay())
				.mockResolvedValueOnce(createResponse({ events: [] }))
				.mockResolvedValueOnce(createResponse({ events: [ko1, ko2, group] }));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['fifawc']);
			expect(result.games.map(g => g.id).toSorted()).toEqual(['group-1', 'ko-1', 'ko-2']);
			expect(result.games.find(g => g.id === 'ko-1')!.odds).toBeUndefined();
			expect(result.games.find(g => g.id === 'ko-2')!.odds).toBeUndefined();
			expect(result.games.every(g => g.status === 'pre')).toBe(true);
			expect(result.games.every(g => !!g.startTime)).toBe(true);
		}
	});

	describe('venue location parsing', () => {
		const cases: [string, Record<string, unknown> | undefined, string | undefined][] = [
			['city and abbreviated state', { city: 'Inglewood', state: 'CA', country: 'USA' }, 'Inglewood, CA'],
			['country dropped when a state is present', { city: 'Toronto', state: 'ON', country: 'Canada' }, 'Toronto, ON'],
			['country standing in for a missing state', { city: 'London', country: 'England' }, 'London, England'],
			['city alone', { city: 'Paris' }, 'Paris'],
			['no city', { state: 'CA' }, 'CA'],
			['blank fields', { city: '  ', state: '', country: '' }, undefined],
			['no address at all', undefined, undefined],
		];

		test.each(cases)('%s', async (_label, address, expected) => {
			const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
				id: 'venue',
				state: 'in',
				period: 1,
				clock: '5:00',
				homeScore: '1',
				awayScore: '0',
				venue: { fullName: 'Arena Name', ...(address !== undefined && { address }) },
			}));

			const result = await fetchGamesWithLeagueLogos(['nba']);
			expect(result.games[0]?.venueLocation).toBe(expected);
			expect(result.games[0]?.venueName).toBe('Arena Name');
		});

		test('trims the whitespace ESPN occasionally pads addresses with', async () => {
			const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
				id: 'venue-padded',
				state: 'in',
				period: 1,
				clock: '5:00',
				homeScore: '1',
				awayScore: '0',
				venue: { fullName: 'Arena Name', address: { city: '  Boston  ', state: ' MA ' } },
			}));

			const result = await fetchGamesWithLeagueLogos(['nba']);
			expect(result.games[0]?.venueLocation).toBe('Boston, MA');
		});
	});

	describe('weather parsing', () => {
		const weatherFor = async (venue: Record<string, unknown>, weather: Record<string, unknown>) => {
			const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
				id: 'weather',
				state: 'in',
				period: 2,
				clock: '5:00',
				homeScore: '10',
				awayScore: '7',
				venue,
				weather,
			}));
			const result = await fetchGamesWithLeagueLogos(['nfl']);
			return result.games[0]?.weather;
		};

		const domeVenue = { fullName: 'U.S. Bank Stadium', address: { city: 'Minneapolis', state: 'MN' }, indoor: true };
		const openVenue = { fullName: 'Arrowhead Stadium', address: { city: 'Kansas City', state: 'MO' }, indoor: false };

		test('reads the label out of displayValue', async () => {
			expect(await weatherFor(openVenue, { displayValue: 'Thunderstorms', temperature: 86, highTemperature: 86, conditionId: '15' }))
				.toEqual({ temperatureF: 86, conditionLabel: 'Thunderstorms', conditionCode: 15 });
		});

		test('reads the label out of conditionId when displayValue holds the icon number', async () => {
			expect(await weatherFor(openVenue, { displayValue: '35', temperature: 82, highTemperature: 82, conditionId: 'Partly cloudy' }))
				.toEqual({ temperatureF: 82, conditionLabel: 'Partly cloudy', conditionCode: 35 });
		});

		test('drops an incomplete reading', async () => {
			expect(await weatherFor(openVenue, { displayValue: '35', temperature: 82, conditionId: '15' })).toBeUndefined();

			expect(await weatherFor(openVenue, { displayValue: 'Sunny', conditionId: '1' })).toBeUndefined();
		});

		test('a dome never shows a forecast, even a snowy one', async () => {
			expect(await weatherFor(domeVenue, { displayValue: 'Thunderstorms', temperature: 64, highTemperature: 64, conditionId: '15' }))
				.toBeUndefined();
			expect(await weatherFor({ fullName: 'Ford Field', indoor: true }, { displayValue: 'Mostly cloudy', temperature: 80, conditionId: '6' }))
				.toBeUndefined();

			expect(await weatherFor(domeVenue, { displayValue: 'Snow', temperature: 19, highTemperature: 19, conditionId: '22' }))
				.toBeUndefined();
		});

		test('an open-air or unflagged venue keeps its forecast', async () => {
			expect(await weatherFor(openVenue, { displayValue: 'Snow', temperature: 19, highTemperature: 19, conditionId: '22' }))
				.toEqual({ temperatureF: 19, conditionLabel: 'Snow', conditionCode: 22 });

			expect(await weatherFor({ fullName: 'Subaru Park', address: { city: 'Chester', state: 'PA' } }, { displayValue: 'Snow', temperature: 31, conditionId: '22' }))
				.toEqual({ temperatureF: 31, conditionLabel: 'Snow', conditionCode: 22 });
		});
	});

	describe('BSO (balls/strikes/outs) parsing', () => {
		test('bso is read for a live baseball game', async () => {
			{
				const fetchMock = jest.fn().mockResolvedValue(createResponse({
					events: [makeEvent({ id: 'mlb-bso', state: 'in', period: 7, clock: '0:00', homeScore: '3', awayScore: '2', situation: { balls: 2, strikes: 1, outs: 1 } })],
				}));
				(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
				const { fetchGamesWithLeagueLogos } = loadApiClient();
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'mlb-bso')?.bso).toEqual({ balls: 2, strikes: 1, outs: 1 });
			}

			{
				const fetchMock = jest.fn().mockResolvedValue(createResponse({
					events: [makeEvent({ id: 'mlb-partial', state: 'in', period: 3, clock: '0:00', homeScore: '0', awayScore: '0', situation: { balls: 3 } })],
				}));
				(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
				const { fetchGamesWithLeagueLogos } = loadApiClient();
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'mlb-partial')?.bso).toEqual({ balls: 3, strikes: 0, outs: 0 });
			}
		});

		test('bso is absent when the situation cannot support it', async () => {
			{
				const fetchMock = jest.fn().mockResolvedValue(createResponse({
					events: [makeEvent({ id: 'mlb-no-bso', state: 'in', period: 5, clock: '0:00', homeScore: '1', awayScore: '0', situation: { onFirst: true } })],
				}));
				(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
				const { fetchGamesWithLeagueLogos } = loadApiClient();
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'mlb-no-bso')?.bso).toBeUndefined();
			}

			{
				const fetchMock = jest.fn().mockResolvedValue(createResponse({
					events: [makeEvent({ id: 'mlb-pre', state: 'scheduled', period: 1, clock: '0:00', homeScore: '0', awayScore: '0', situation: { balls: 1, strikes: 0, outs: 0 } })],
				}));
				(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
				const { fetchGamesWithLeagueLogos } = loadApiClient();
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
				const game = result.games.find(g => g.id === 'mlb-pre');
				expect(game?.status).toBe('pre');
				expect(game?.bso).toBeUndefined();
			}

			{
				const fetchMock = jest.fn().mockResolvedValue(createResponse({
					events: [makeEvent({ id: 'nba-bso', state: 'in', period: 3, clock: '5:00', homeScore: '80', awayScore: '78', situation: { balls: 2, strikes: 1, outs: 0 } })],
				}));
				(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
				const { fetchGamesWithLeagueLogos } = loadApiClient();
				const result = await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'nba-bso')?.bso).toBeUndefined();
			}
		});
	});

	describe('football situation parsing', () => {
		const parseSituation = async (situation: Record<string, unknown> | undefined, state = 'in', league: 'nfl' | 'mls' | 'mlb' = 'nfl') => {
			const fetchMock = jest.fn().mockResolvedValue(createResponse({
				events: [makeEvent({ id: 'ff', state, period: 3, clock: '6:58', homeScore: '31', awayScore: '10', situation })],
			}));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();
			const result = await fetchGamesWithLeagueLogos([league], { includeUpcoming: false });
			return result.games.find(g => g.id === 'ff');
		};

		test('builds the down and distance text', async () => {
			expect((await parseSituation({ down: 2, distance: 8 }))?.downDistance).toBe('2nd & 8');
			expect((await parseSituation({ down: 3, distance: 2, shortDownDistanceText: '3rd & 2' }))?.downDistance).toBe('3rd & 2');
			expect((await parseSituation({ down: 3, distance: 0 }))?.downDistance).toBe('3rd & Goal');

			const makeNfl = (id: string, down: number, distance: number) => makeEvent({ id, state: 'in', period: 2, clock: '8:00', homeScore: '7', awayScore: '7', situation: { down, distance } });
			const fetchMock = jest.fn().mockResolvedValue(createResponse({
				events: [makeNfl('d1', 1, 10), makeNfl('d2', 2, 7), makeNfl('d3', 3, 4), makeNfl('d4', 4, 1)],
			}));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();
			const result = await fetchGamesWithLeagueLogos(['nfl'], { includeUpcoming: false });
			expect(result.games.find(g => g.id === 'd1')?.downDistance).toBe('1st & 10');
			expect(result.games.find(g => g.id === 'd2')?.downDistance).toBe('2nd & 7');
			expect(result.games.find(g => g.id === 'd3')?.downDistance).toBe('3rd & 4');
			expect(result.games.find(g => g.id === 'd4')?.downDistance).toBe('4th & 1');

			const carried = await parseSituation({ down: 3, distance: 7 });
			expect(carried?.down).toBe(3);
			expect(carried?.distance).toBe(7);
			expect(carried?.isGoalToGo).toBe(false);
			expect((await parseSituation({ down: 4, distance: 1, shortDownDistanceText: '4th & Goal' }))?.isGoalToGo).toBe(true);
			expect((await parseSituation({ down: 1 }))?.isGoalToGo).toBe(true);
			expect((await parseSituation({ down: 2, distance: 0 }))?.isGoalToGo).toBe(true);
		});

		test('down and distance are absent when the play state is not a live down', async () => {
			expect((await parseSituation({ down: 0, distance: 10 }))?.downDistance).toBeUndefined();
			expect((await parseSituation({ down: 5, distance: 10 }))?.downDistance).toBeUndefined();

			const preGame = await parseSituation({ down: 1, distance: 10 }, 'scheduled');
			expect(preGame?.status).toBe('pre');
			expect(preGame?.downDistance).toBeUndefined();

			expect((await parseSituation({ down: 2, distance: 5 }, 'in', 'mls'))?.downDistance).toBeUndefined();

			const noSituation = await parseSituation(undefined);
			expect(noSituation?.down).toBeUndefined();
			expect(noSituation?.isGoalToGo).toBeUndefined();
			expect((await parseSituation({ down: 4, distance: 1 }, 'pre'))?.down).toBeUndefined();
			expect((await parseSituation({ onFirst: true }, 'in', 'mlb'))?.isGoalToGo).toBeUndefined();
		});

		test('fieldPosition is the trimmed possession text', async () => {
			const game = await parseSituation({ down: 2, distance: 11, possessionText: 'ARI 34' });
			expect(game?.fieldPosition).toBe('ARI 34');
			expect(game?.downDistance).toBe('2nd & 11');

			expect((await parseSituation({ down: 1, distance: 10, possessionText: '  MIN 25 ' }))?.fieldPosition).toBe('MIN 25');
			expect((await parseSituation({ down: 1, distance: 10, possessionText: '   ' }))?.fieldPosition).toBeUndefined();
			expect((await parseSituation({ down: 2, distance: 11 }))?.fieldPosition).toBeUndefined();
			expect((await parseSituation(undefined))?.fieldPosition).toBeUndefined();
			expect((await parseSituation({ down: 1, distance: 10, possessionText: 'ARI 34' }, 'pre'))?.fieldPosition).toBeUndefined();
			expect((await parseSituation({ down: 1, distance: 10, possessionText: 'ARI 34' }, 'in', 'mls'))?.fieldPosition).toBeUndefined();
		});

		test('possession resolves to a competitor, with the lastPlay fallback', async () => {
			expect((await parseSituation({ down: 1, distance: 10, yardLine: 25, possession: 'home-ff' }))?.possessionTeamId).toBe('home-ff');
			expect((await parseSituation({ down: 1, distance: 10, yardLine: 25, possession: 'away-ff' }))?.possessionTeamId).toBe('away-ff');
			expect((await parseSituation({ down: 1, distance: 10, yardLine: 25, possession: '99999' }))?.possessionTeamId).toBeUndefined();
			expect((await parseSituation({ down: 1, distance: 10, yardLine: 25, possession: 12345 }))?.possessionTeamId).toBeUndefined();

			const deadBall = await parseSituation({
				down: 2,
				distance: 10,
				yardLine: 76,
				possessionText: 'FRES 24',
				lastPlay: { team: { id: 'away-ff' }, drive: { start: { yardLine: 75 } } },
			});
			expect(deadBall?.possessionTeamId).toBe('away-ff');
			expect(deadBall?.driveStartYardLine).toBe(75);

			const both = await parseSituation({
				down: 1, distance: 10, yardLine: 25,
				possession: 'home-ff',
				lastPlay: { team: { id: 'away-ff' } },
			});
			expect(both?.possessionTeamId).toBe('home-ff');
		});

		test('yard line and drive start are carried for a live football game only', async () => {
			const absolute = await parseSituation({ down: 3, distance: 17, yardLine: 82, possessionText: 'UTEP 18', possession: 'away-ff' });
			expect(absolute?.yardLine).toBe(82);
			expect(absolute?.fieldPosition).toBe('UTEP 18');

			const drive = await parseSituation({
				down: 4, distance: 6, yardLine: 94, possession: 'home-ff',
				lastPlay: { team: { id: 'home-ff' }, drive: { start: { yardLine: 25 } } },
			});
			expect(drive?.driveStartYardLine).toBe(25);
			expect((drive?.yardLine ?? 0) - (drive?.driveStartYardLine ?? 0)).toBe(69);

			const noLastPlay = await parseSituation({ down: 1, distance: 10, yardLine: 25, possession: 'home-ff' });
			expect(noLastPlay?.driveStartYardLine).toBeUndefined();

			const pre = await parseSituation({ down: 1, distance: 10, yardLine: 25, possession: 'home-ff' }, 'pre');
			expect(pre?.yardLine).toBeUndefined();
			expect(pre?.possessionTeamId).toBeUndefined();
			const soccer = await parseSituation({ down: 1, distance: 10, yardLine: 25, possession: 'home-ff' }, 'in', 'mls');
			expect(soccer?.yardLine).toBeUndefined();
			expect(soccer?.driveStartYardLine).toBeUndefined();
		});
	});

	describe('isPostseason', () => {
		const fetchWith = (events: Record<string, unknown>[]) => {
			const fetchMock = jest.fn().mockResolvedValue(createResponse({ events }));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			return loadApiClient();
		};

		test('postseason follows season.type 3 only', async () => {
			{
				const { fetchGamesWithLeagueLogos } = fetchWith([
					makeEvent({ id: 'playoff-game', state: 'in', period: 2, clock: '5:00', homeScore: '3', awayScore: '2', season: { year: 2026, type: 3, slug: 'post-season' } }),
				]);
				const result = await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'playoff-game')?.isPostseason).toBe(true);
			}

			{
				const { fetchGamesWithLeagueLogos } = fetchWith([
					makeEvent({ id: 'reg-game', state: 'in', period: 2, clock: '5:00', homeScore: '3', awayScore: '2', season: { year: 2026, type: 2, slug: 'regular-season' } }),
				]);
				const result = await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'reg-game')?.isPostseason).toBe(false);
			}

			{
				const { fetchGamesWithLeagueLogos } = fetchWith([
					makeEvent({ id: 'no-season', state: 'in', period: 1, clock: '10:00', homeScore: '0', awayScore: '0' }),
				]);
				const result = await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'no-season')?.isPostseason).toBe(false);
			}
		});

		test('preseason needs the preseason slug', async () => {
			{
				const { fetchGamesWithLeagueLogos } = fetchWith([
					makeEvent({ id: 'preseason', state: 'in', period: 1, clock: '10:00', homeScore: '0', awayScore: '0', season: { year: 2027, type: 1, slug: 'preseason' } }),
				]);
				const result = await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: false });
				const game = result.games.find(g => g.id === 'preseason');
				expect(game?.isPreseason).toBe(true);
				expect(game?.isPostseason).toBe(false);
			}

			{
				const { fetchGamesWithLeagueLogos } = fetchWith([
					makeEvent({ id: 'regular', state: 'in', period: 1, clock: '10:00', homeScore: '0', awayScore: '0', season: { year: 2027, type: 2, slug: 'regular-season' } }),
					makeEvent({ id: 'playoff', state: 'in', period: 1, clock: '10:00', homeScore: '0', awayScore: '0', season: { year: 2026, type: 3, slug: 'post-season' } }),
					makeEvent({ id: 'no-season', state: 'in', period: 1, clock: '10:00', homeScore: '0', awayScore: '0' }),
				]);
				const result = await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: false });
				expect(result.games.map(g => [g.id, g.isPreseason])).toEqual(expect.arrayContaining([['regular', false], ['playoff', false], ['no-season', false]]));
			}

			{
				const { fetchGamesWithLeagueLogos } = fetchWith([
					makeEvent({ id: 'odd-type', state: 'in', period: 1, clock: '10:00', homeScore: '0', awayScore: '0', season: { year: 2026, type: 1, slug: 'regular-season' } }),
				]);
				const result = await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'odd-type')?.isPreseason).toBe(false);
			}
		});

		describe('competitions where season.type is never 3', () => {
			const expectPostseason = async (
				league: Parameters<Awaited<ReturnType<typeof loadApiClient>>['fetchGamesWithLeagueLogos']>[0][number],
				season: Record<string, unknown>,
				expected: boolean,
			) => {
				const { fetchGamesWithLeagueLogos } = fetchWith([
					makeEvent({ id: 'e1', state: 'in', period: 2, clock: '60:00', homeScore: '1', awayScore: '1', season }),
				]);
				const result = await fetchGamesWithLeagueLogos([league], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'e1')?.isPostseason).toBe(expected);
			};

			test('World Cup: knockout rounds are postseason, group stage is not', async () => {
				await expectPostseason('fifawc', { year: 2022, type: 10948, slug: 'final' }, true);
				await expectPostseason('fifawc', { year: 2022, type: 10952, slug: 'round-of-16' }, true);
				await expectPostseason('fifawc', { year: 2022, type: 10949, slug: '3rd-place-match' }, true);
				await expectPostseason('fifawc', { year: 2022, type: 10953, slug: 'group-stage' }, false);
			});

			test("Women's World Cup uses 3rd-place, not the men's 3rd-place-match", async () => {
				await expectPostseason('fifawwc', { year: 2023, type: 10633, slug: '3rd-place' }, true);
				await expectPostseason('fifawwc', { year: 2023, type: 10632, slug: 'final' }, true);
			});

			test('UCL/UEL: the 2024-25 knockout-round-playoffs counts, the league phase does not', async () => {
				await expectPostseason('ucl', { year: 2024, type: 12886, slug: 'knockout-round-playoffs' }, true);
				await expectPostseason('ucl', { year: 2024, type: 12884, slug: 'round-of-16' }, true);
				await expectPostseason('ucl', { year: 2023, type: 12082, slug: 'final' }, true);
				await expectPostseason('uel', { year: 2024, type: 12886, slug: 'league-phase' }, false);
			});

			test('Liga MX Liguilla and MLS/NWSL playoffs match on their per-tournament slugs', async () => {
				await expectPostseason('ligamx', { year: 2023, type: 11826, slug: 'apertura-2023---finals' }, true);
				await expectPostseason('ligamx', { year: 2023, type: 11800, slug: 'torneo-apertura' }, false);
				await expectPostseason('mls', { year: 2023, type: 12188, slug: 'mls-cup' }, true);
				await expectPostseason('nwsl', { year: 2023, type: 11666, slug: 'playoffs--quarterfinals' }, true);
			});

			test('WBC hyphenates semi-finals and pluralizes finals', async () => {
				await expectPostseason('wbbc', { year: 2023, type: 5, slug: 'semi-finals' }, true);
				await expectPostseason('wbbc', { year: 2023, type: 6, slug: 'finals' }, true);
				await expectPostseason('wbbc', { year: 2023, type: 2, slug: '1st-round' }, false);
			});

			test('domestic leagues have no postseason and their season-long slugs must not match', async () => {
				await expectPostseason('epl', { year: 2023, type: 11864, slug: '2023-24-english-premier-league' }, false);
				await expectPostseason('laliga', { year: 2023, type: 11865, slug: '2023-24-laliga' }, false);
			});
		});

		describe('Olympic medal rounds, where slug is useless', () => {
			const olympicGame = (id: string, headline?: string) => makeEvent({
				id,
				state: 'in',
				period: 3,
				clock: '5:00',
				homeScore: '70',
				awayScore: '68',
				season: { year: 2024, type: 2, slug: 'regular-season' },
				...(headline !== undefined && { notes: [{ headline }] }),
			});

			const isPostseason = async (event: Record<string, unknown>, league: 'olybkm' | 'olymih' | 'nba') => {
				const { fetchGamesWithLeagueLogos } = fetchWith([event]);
				const result = await fetchGamesWithLeagueLogos([league], { includeUpcoming: false });
				return result.games[0]?.isPostseason;
			};

			test('detects the gold and bronze medal games and the semifinal', async () => {
				expect(await isPostseason(olympicGame('g', "2024 Olympic Men's Basketball - Gold Medal Game"), 'olybkm')).toBe(true);
				expect(await isPostseason(olympicGame('b', "2024 Olympic Men's Basketball - Bronze Medal Game"), 'olybkm')).toBe(true);
				expect(await isPostseason(olympicGame('s', "2024 Olympic Men's Basketball - Semifinal"), 'olybkm')).toBe(true);
				expect(await isPostseason(olympicGame('q', "2024 Olympic Men's Basketball - Quarterfinal"), 'olybkm')).toBe(true);
				expect(await isPostseason(olympicGame('h', 'Milano Cortina 2026 Men\'s Hockey - Gold Medal Game'), 'olymih')).toBe(true);
			});

			test('leaves group-stage games alone', async () => {
				expect(await isPostseason(olympicGame('grp', "2024 Olympic Men's Basketball - Group C"), 'olybkm')).toBe(false);
				expect(await isPostseason(olympicGame('none'), 'olybkm')).toBe(false);
			});

			test('does not apply the headline heuristic to non-Olympic leagues', async () => {
				expect(await isPostseason(olympicGame('nba1', 'Some Invitational - Semifinal'), 'nba')).toBe(false);
			});
		});
	});

	describe('penalty shootout score', () => {
		test('shootoutScore is read when supplied and absent otherwise', async () => {
			{
				const fetchMock = jest.fn().mockResolvedValue(createResponse({
					events: [makeEvent({
						id: 'pens',
						state: 'in',
						period: 5,
						clock: "120'",
						homeScore: '1',
						awayScore: '1',
						homeShootoutScore: 5,
						awayShootoutScore: 3,
					})],
				}));
				(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
				const { fetchGamesWithLeagueLogos } = loadApiClient();
				const result = await fetchGamesWithLeagueLogos(['ucl'], { includeUpcoming: false });
				const game = result.games.find(g => g.id === 'pens');
				expect(game?.homeTeam.score).toBe(1);
				expect(game?.awayTeam.score).toBe(1);
				expect(game?.homeTeam.shootoutScore).toBe(5);
				expect(game?.awayTeam.shootoutScore).toBe(3);
			}

			{
				const fetchMock = jest.fn().mockResolvedValue(createResponse({
					events: [makeEvent({ id: 'normal', state: 'in', period: 2, clock: "60'", homeScore: '2', awayScore: '0' })],
				}));
				(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
				const { fetchGamesWithLeagueLogos } = loadApiClient();
				const result = await fetchGamesWithLeagueLogos(['ucl'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'normal')?.homeTeam.shootoutScore).toBeUndefined();
			}
		});
	});

	describe('team records', () => {
		test('the overall record prefers total, and home is read off home or homerecord', async () => {
			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'mlb-rec', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: { records: [
						{ name: 'overall', abbreviation: 'Total', type: 'total', summary: '76-58' },
						{ name: 'Home', abbreviation: 'Home', type: 'home', summary: '38-27' },
						{ name: 'Road', abbreviation: 'AWAY', type: 'road', summary: '38-31' },
					] },
				}));
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'mlb-rec')?.homeTeam.record).toBe('76-58');
				expect(result.games.find(g => g.id === 'mlb-rec')?.homeTeam.homeRecord).toBe('38-27');
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'ncaaf-home', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: { records: [
						{ name: 'overall', type: 'total', summary: '9-2' },
						{ name: 'Home', type: 'homerecord', summary: '5-0' },
					] },
				}));
				const result = await fetchGamesWithLeagueLogos(['ncaaf'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'ncaaf-home')?.homeTeam.homeRecord).toBe('5-0');
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'ncaaf-rec', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: { records: [
						{ name: 'overall', type: 'total', summary: '9-2' },
						{ name: 'Home', type: 'homerecord', summary: '5-0' },
						{ name: 'Road', type: 'awayrecord', summary: '4-2' },
						{ name: 'vs. Conf.', type: 'vsconf', summary: '6-1' },
					] },
				}));
				const result = await fetchGamesWithLeagueLogos(['ncaaf'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'ncaaf-rec')?.homeTeam.record).toBe('9-2');
			}
		});

		test('the overall record falls back to ytd, then to the first entry', async () => {
			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'nhl-rec', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: { records: [
						{ name: 'YTD', abbreviation: 'Game', type: 'ytd', summary: '24-16-4' },
						{ name: 'Home', abbreviation: 'HOME', type: 'home', summary: '14-6-2' },
						{ name: 'Road', abbreviation: 'AWAY', type: 'road', summary: '10-10-2' },
					] },
				}));
				const result = await fetchGamesWithLeagueLogos(['nhl'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'nhl-rec')?.homeTeam.record).toBe('24-16-4');
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'odd-rec', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: { records: [{ name: 'standings-overall', type: 'somethingNew', summary: '12-3-1' }] },
				}));
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'odd-rec')?.homeTeam.record).toBe('12-3-1');
			}
		});

		test('the record text is summary, else displayValue', async () => {
			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'nhl-pts', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: { records: [{ type: 'ytd', summary: '28-28-10', displayValue: '28-28-10, 66 PTS' }] },
				}));
				const result = await fetchGamesWithLeagueLogos(['nhl'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'nhl-pts')?.homeTeam.record).toBe('28-28-10');
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'dv-only', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: { records: [{ type: 'total', displayValue: '5-1' }] },
				}));
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'dv-only')?.homeTeam.record).toBe('5-1');
			}
		});

		test('the record is absent for an empty array and present on a live game', async () => {
			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'no-rec', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: { records: [] },
				}));
				const result = await fetchGamesWithLeagueLogos(['nhl'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'no-rec')?.homeTeam.record).toBeUndefined();
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'live-rec', state: 'in', period: 5, clock: '0:00', homeScore: '3', awayScore: '1',
					homeExtra: { records: [{ type: 'total', summary: '76-58' }] },
				}));
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'live-rec')?.homeTeam.record).toBe('76-58');
			}
		});
	});

	describe('probable starter parsing', () => {
		const pitcher = {
			probables: [{
				name: 'probableStartingPitcher',
				displayName: 'Probable Starting Pitcher',
				athlete: {
					fullName: 'David Peterson',
					displayName: 'David Peterson',
					shortName: 'D. Peterson',
					jersey: '19',
					headshot: 'https://a.espncdn.com/i/headshots/mlb/players/full/40921.png',
				},
				statistics: [
					{ name: 'saves', abbreviation: 'SV', displayValue: '1' },
					{ name: 'losses', abbreviation: 'L', displayValue: '7' },
					{ name: 'wins', abbreviation: 'W', displayValue: '7' },
					{ name: 'ERA', abbreviation: 'ERA', displayValue: '5.17' },
					{ name: 'errors', abbreviation: 'E', displayValue: '2' },
				],
				record: '(7-7, 5.17)',
			}],
		};
		const goalie = {
			probables: [{
				name: 'probableStartingGoalie',
				displayName: 'Probable Starting Goalie',
				athlete: { fullName: 'Colten Ellis', displayName: 'Colten Ellis', shortName: 'C. Ellis', jersey: '92' },
				status: { id: '102', name: 'Confirmed', type: 'confirmed' },
				statistics: [],
				record: '',
			}],
		};

		test('a baseball pitcher\'s record and ERA come out of statistics', async () => {
			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'mlb-sp', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: pitcher,
				}));
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'mlb-sp')?.homeTeam.probableStarter)
					.toEqual({
						name: 'D. Peterson',
						headshot: 'https://a.espncdn.com/i/headshots/mlb/players/full/40921.png',
						winLoss: '7-7',
						era: '5.17',
						line: '(7-7, 5.17)',
						status: undefined,
					});
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'mlb-half', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: { probables: [{
						name: 'probableStartingPitcher',
						athlete: { shortName: 'D. Peterson' },
						statistics: [
							{ name: 'wins', abbreviation: 'W', displayValue: '7' },
							{ name: 'ERA', abbreviation: 'ERA', displayValue: '5.17' },
						],
					}] },
				}));
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
				const starter = result.games.find(g => g.id === 'mlb-half')?.homeTeam.probableStarter;
				expect(starter?.winLoss).toBeUndefined();
				expect(starter?.era).toBe('5.17');
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'mlb-zero', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: { probables: [{
						name: 'probableStartingPitcher',
						athlete: { shortName: 'R. Rookie' },
						statistics: [
							{ name: 'wins', abbreviation: 'W', displayValue: '0' },
							{ name: 'losses', abbreviation: 'L', displayValue: '0' },
							{ name: 'ERA', abbreviation: 'ERA', displayValue: '0.00' },
						],
					}] },
				}));
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
				const starter = result.games.find(g => g.id === 'mlb-zero')?.homeTeam.probableStarter;
				expect(starter?.winLoss).toBe('0-0');
				expect(starter?.era).toBe('0.00');
			}
		});

		test('a goalie reads through the same rule, and an unknown status is ignored', async () => {
			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'nhl-sg', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: goalie,
				}));
				const result = await fetchGamesWithLeagueLogos(['nhl'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'nhl-sg')?.homeTeam.probableStarter)
					.toEqual({
						name: 'C. Ellis',
						headshot: undefined,
						winLoss: undefined,
						era: undefined,
						line: undefined,
						status: 'confirmed',
					});
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'nhl-odd', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: { probables: [{ name: 'probableStartingGoalie', athlete: { shortName: 'C. Ellis' }, status: { type: 'scratched' } }] },
				}));
				const result = await fetchGamesWithLeagueLogos(['nhl'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'nhl-odd')?.homeTeam.probableStarter?.status).toBeUndefined();
			}
		});

		test('starter edge cases: name fallback, one side only, non-starter entries, live games', async () => {
			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'mlb-long', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: { probables: [{ name: 'probableStartingPitcher', athlete: { displayName: 'David Peterson' } }] },
				}));
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'mlb-long')?.homeTeam.probableStarter?.name).toBe('David Peterson');
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'mlb-one', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					awayExtra: pitcher,
				}));
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
				const game = result.games.find(g => g.id === 'mlb-one');
				expect(game?.awayTeam.probableStarter?.name).toBe('D. Peterson');
				expect(game?.homeTeam.probableStarter).toBeUndefined();
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'mlb-other', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: { probables: [{ name: 'somethingElse', athlete: { shortName: 'X. Y' } }] },
				}));
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'mlb-other')?.homeTeam.probableStarter).toBeUndefined();
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'mlb-live-sp', state: 'in', period: 3, clock: '0:00', homeScore: '1', awayScore: '0',
					homeExtra: pitcher,
				}));
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'mlb-live-sp')?.homeTeam.probableStarter).toBeUndefined();
			}
		});
	});

	describe('team leaders parsing', () => {
		test('baseball leaders keep three categories and carry the headshot', async () => {
			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'mlb-ldr', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: { leaders: [
						leaderCategory('avg', 'BA', 'P. Crow-Armstrong', '.276'),
						leaderCategory('homeRuns', 'HR', 'J. Soto', '33'),
						leaderCategory('RBIs', 'RBI', 'F. Lindor', '83'),
						leaderCategory('MLBRating', 'MLB', 'J. Soto', '552.8'),
					] },
				}));
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'mlb-ldr')?.homeTeam.leaders).toEqual([
					{ category: 'avg', fallbackLabel: 'BA', player: 'P. Crow-Armstrong', value: '.276', headshot: undefined },
					{ category: 'homeruns', fallbackLabel: 'HR', player: 'J. Soto', value: '33', headshot: undefined },
					{ category: 'rbis', fallbackLabel: 'RBI', player: 'F. Lindor', value: '83', headshot: undefined },
				]);
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'shot-ldr', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: { leaders: [
						withHeadshot(
							leaderCategory('homeRuns', 'HR', 'J. Soto', '33'),
							'https://a.espncdn.com/i/headshots/mlb/players/full/36969.png',
						),
					] },
				}));
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'shot-ldr')?.homeTeam.leaders?.[0]?.headshot)
					.toBe('https://a.espncdn.com/i/headshots/mlb/players/full/36969.png');
			}
		});

		test('each sport\'s quirks in leader categories (rating dropped, goals de-duplicated, per-game kept, Leader suffix stripped)', async () => {
			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'nba-ldr', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: { leaders: [
						leaderCategory('points', 'Pts', 'J. Tatum', '23'),
						leaderCategory('rating', 'RAT', 'J. Tatum', '15 PTS, 9 REB, 8 AST, 3 BLK'),
					] },
				}));
				const result = await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'nba-ldr')?.homeTeam.leaders)
					.toEqual([{ category: 'points', fallbackLabel: 'Pts', player: 'J. Tatum', value: '23', headshot: undefined }]);
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'epl-ldr', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: { leaders: [
						leaderCategory('goals', 'Goals', 'D. Kamada', '1'),
						leaderCategory('goalsLeaders', 'Goals', 'D. Kamada', '1'),
					] },
				}));
				const result = await fetchGamesWithLeagueLogos(['epl'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'epl-ldr')?.homeTeam.leaders)
					.toEqual([{ category: 'goals', fallbackLabel: 'Goals', player: 'D. Kamada', value: '1', headshot: undefined }]);
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'wnba-ldr', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: { leaders: [
						leaderCategory('pointsPerGame', 'PPG', 'A. Wilson', '19.4'),
						leaderCategory('reboundsPerGame', 'RPG', 'A. Wilson', '12.4'),
						leaderCategory('assistsPerGame', 'APG', 'C. Gray', '7.4'),
						leaderCategory('rating', 'RAT', 'A. Wilson', '16.1 PPG, 12.4 RPG, 2.7 APG'),
					] },
				}));
				const result = await fetchGamesWithLeagueLogos(['wnba'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'wnba-ldr')?.homeTeam.leaders)
					.toEqual([
						{ category: 'pointspergame', fallbackLabel: 'PPG', player: 'A. Wilson', value: '19.4', headshot: undefined },
						{ category: 'reboundspergame', fallbackLabel: 'RPG', player: 'A. Wilson', value: '12.4', headshot: undefined },
						{ category: 'assistspergame', fallbackLabel: 'APG', player: 'C. Gray', value: '7.4', headshot: undefined },
					]);
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'nfl-ldr', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: { leaders: [leaderCategory('passingLeader', 'PASS', 'S. Bennett IV', '19/31, 181 YDS')] },
				}));
				const result = await fetchGamesWithLeagueLogos(['nfl'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'nfl-ldr')?.homeTeam.leaders)
					.toEqual([{ category: 'passing', fallbackLabel: 'PASS', player: 'S. Bennett IV', value: '19/31, 181 YDS', headshot: undefined }]);
			}
		});

		test('leaders are capped at three, empty categories skipped, label falls back to the ESPN name', async () => {
			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'many-ldr', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: { leaders: [
						leaderCategory('a', 'A', 'P One', '1'),
						leaderCategory('b', 'B', 'P Two', '2'),
						leaderCategory('c', 'C', 'P Three', '3'),
						leaderCategory('d', 'D', 'P Four', '4'),
					] },
				}));
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'many-ldr')?.homeTeam.leaders).toHaveLength(3);
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'empty-ldr', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: { leaders: [
						{ name: 'homeRuns', shortDisplayName: 'HR', leaders: [] },
						leaderCategory('RBIs', 'RBI', 'F. Lindor', '83'),
					] },
				}));
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'empty-ldr')?.homeTeam.leaders?.map(l => l.category)).toEqual(['rbis']);
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'nolabel-ldr', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
					homeExtra: { leaders: [{ name: 'homeRuns', leaders: [{ displayValue: '33', athlete: { shortName: 'J. Soto' } }] }] },
				}));
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'nolabel-ldr')?.homeTeam.leaders?.[0]?.fallbackLabel).toBe('homeRuns');
			}
		});

		test('leaders are absent on a finished game and when the key is missing', async () => {
			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'post-ldr', state: 'post', period: 9, clock: '0:00', homeScore: '5', awayScore: '2',
					date: new Date().toISOString(),
					homeExtra: { leaders: [leaderCategory('homeRuns', 'HR', 'J. Soto', '1-4, HR, 4 RBI, 2 R, BB')] },
				}));
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false, includeFinal: true });
				const game = result.games.find(g => g.id === 'post-ldr');
				expect(game).toBeDefined();
				expect(game?.homeTeam.leaders).toBeUndefined();
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'ncaaf-ldr', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
				}));
				const result = await fetchGamesWithLeagueLogos(['ncaaf'], { includeUpcoming: false });
				expect(result.games.find(g => g.id === 'ncaaf-ldr')?.homeTeam.leaders).toBeUndefined();
			}
		});
	});
});

describe('finished games', () => {
	const finalEvent = (over: Record<string, unknown> = {}) => makeEvent({
		id: 'final-1', state: 'post', period: 9, clock: '0:00', homeScore: '5', awayScore: '2',
		date: new Date().toISOString(),
		...over,
	});

	describe('attendance off the scoreboard', () => {
		test('attendance is a real figure only', async () => {
			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(finalEvent({ attendance: 42793 }));
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false, includeFinal: true });
				expect(result.games[0]?.attendance).toBe(42793);
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
					id: 'live-att', state: 'in', period: 3, clock: '5:00', homeScore: '2', awayScore: '1',
					attendance: 0,
				}));
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
				expect(result.games[0]?.attendance).toBeUndefined();
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(finalEvent());
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false, includeFinal: true });
				expect(result.games[0]).toBeDefined();
				expect(result.games[0]?.attendance).toBeUndefined();
			}
		});
	});

	describe('the includeFinal gate', () => {
		test('includeFinal is off by default and explicitly, and keeps a just-wrapped game when on', async () => {
			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(finalEvent());
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
				expect(result.games).toHaveLength(0);
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(finalEvent());
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false, includeFinal: false });
				expect(result.games).toHaveLength(0);
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(finalEvent());
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false, includeFinal: true });
				expect(result.games.map(g => g.id)).toEqual(['final-1']);
			}
		});

		test('drops one that wrapped more than a day ago, even when asked for finals', async () => {
			const { fetchGamesWithLeagueLogos } = mockSingleEvent(finalEvent({
				date: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
			}));
			const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false, includeFinal: true });
			expect(result.games).toHaveLength(0);
		});

		test('never touches live or scheduled games', async () => {
			const fetchMock = jest.fn().mockResolvedValue(createResponse({
				events: [
					makeEvent({ id: 'live', state: 'in', period: 3, clock: '5:00', homeScore: '2', awayScore: '1' }),
					makeEvent({ id: 'sched', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0' }),
					finalEvent(),
				],
			}));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const withoutFinals = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
			expect(withoutFinals.games.map(g => g.id).toSorted()).toEqual(['live', 'sched']);

			const withFinals = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false, includeFinal: true });
			expect(withFinals.games.map(g => g.id).toSorted()).toEqual(['final-1', 'live', 'sched']);
		});

		test('drops a scheduled game whose whole window went by without it starting', async () => {
			const fetchMock = jest.fn().mockResolvedValue(createResponse({
				events: [
					makeEvent({ id: 'never-started', state: 'pre', period: 0, clock: '0:00', homeScore: '0', awayScore: '0', date: new Date(Date.now() - 42 * 60 * 60 * 1000).toISOString() }),
					makeEvent({ id: 'running-late', state: 'pre', period: 0, clock: '0:00', homeScore: '0', awayScore: '0', date: new Date(Date.now() - 30 * 60 * 1000).toISOString() }),
					makeEvent({ id: 'tonight', state: 'pre', period: 0, clock: '0:00', homeScore: '0', awayScore: '0', date: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString() }),
				],
			}));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: true, includeFinal: true });
			expect(result.games.map(g => g.id).toSorted()).toEqual(['running-late', 'tonight']);
		});

		test('the range path applies the same gate and returns a final seen twice once', async () => {
			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(finalEvent());
				expect((await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: true })).games).toHaveLength(0);

				const { fetchGamesWithLeagueLogos: again } = mockSingleEvent(finalEvent());
				expect((await again(['mlb'], { includeUpcoming: true, includeFinal: true })).games).toHaveLength(1);
			}

			{
				const { fetchGamesWithLeagueLogos } = mockSingleEvent(finalEvent());
				const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: true, includeFinal: true });
				expect(result.games.map(g => g.id)).toEqual(['final-1']);
			}
		});

		const openingDate = async (now: string, options: Record<string, unknown>): Promise<string[]> => {
			jest.useFakeTimers().setSystemTime(new Date(now));
			const fetchMock = jest.fn().mockResolvedValue(createResponse({ events: [] }));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();
			await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: true, upcomingDays: 7, ...options });
			const days = datesAsked(fetchMock);
			jest.useRealTimers();
			return [days[0]!, days[days.length - 1]!];
		};

		test('the window opens a day earlier for finals, across a month boundary', async () => {
			{
				const plain = await openingDate('2026-09-07T12:00:00.000Z', {});
				const withFinals = await openingDate('2026-09-07T12:00:00.000Z', { includeFinal: true });

				expect(plain[0]).toBe('20260905');
				expect(withFinals[0]).toBe('20260904');
				expect(withFinals[1]).toBe(plain[1]);
			}

			{
				const withFinals = await openingDate('2026-10-01T12:00:00.000Z', { includeFinal: true });
				expect(withFinals[0]).toBe('20260928');
			}
		});
	});
});

describe("ESPN's own Final designation", () => {
	const withShortDetail = (state: string, shortDetail: string) => makeEvent({
		id: 'label', state, period: 9, clock: '0:00', homeScore: '5', awayScore: '2',
		date: new Date().toISOString(),
		shortDetail,
	});

	test.each([
		['extra innings', 'Final/10', '10'],
		['a triple overtime', 'Final/3OT', '3OT'],
	])('reads the suffix off %s', async (_label, shortDetail, expected) => {
		const { fetchGamesWithLeagueLogos } = mockSingleEvent(withShortDetail('post', shortDetail));
		const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false, includeFinal: true });
		expect(result.games[0]?.finalPeriodSuffix).toBe(expected);
	});

	test.each([
		['extra time', 'STATUS_FINAL_AET', 'AET', 'AET'],
		['a penalty shootout', 'STATUS_FINAL_PEN', 'FT-Pens', 'Pens'],
	])('reads a soccer finish after %s off the status name', async (_label, statusName, shortDetail, expected) => {
		const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
			id: 'soccer-finish', state: 'post', statusName, shortDetail, period: 4, clock: "120'", homeScore: '1', awayScore: '1',
			date: new Date().toISOString(),
		}));
		const result = await fetchGamesWithLeagueLogos(['mls'], { includeUpcoming: false, includeFinal: true });
		expect(result.games[0]?.finalPeriodSuffix).toBe(expected);
	});

	test('no suffix when the game was not decided after regulation', async () => {
		{
			const { fetchGamesWithLeagueLogos } = mockSingleEvent(makeEvent({
				id: 'soccer-ft', state: 'post', statusName: 'STATUS_FULL_TIME', shortDetail: 'FT', period: 2, clock: "90'", homeScore: '2', awayScore: '0',
				date: new Date().toISOString(),
			}));
			const result = await fetchGamesWithLeagueLogos(['mls'], { includeUpcoming: false, includeFinal: true });
			expect(result.games[0]).toBeDefined();
			expect(result.games[0]?.finalPeriodSuffix).toBeUndefined();
		}

		{
			const { fetchGamesWithLeagueLogos } = mockSingleEvent(withShortDetail('post', 'Final'));
			const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false, includeFinal: true });
			expect(result.games[0]).toBeDefined();
			expect(result.games[0]?.finalPeriodSuffix).toBeUndefined();
		}

		{
			const { fetchGamesWithLeagueLogos } = mockSingleEvent(withShortDetail('in', 'OT 2:41'));
			const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
			expect(result.games[0]?.status).toBe('in');
			expect(result.games[0]?.finalPeriodSuffix).toBeUndefined();
		}

		{
			const { fetchGamesWithLeagueLogos } = mockSingleEvent(withShortDetail('pre', '7:05 PM ET'));
			const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
			expect(result.games[0]?.finalPeriodSuffix).toBeUndefined();
		}

		{
			const { fetchGamesWithLeagueLogos } = mockSingleEvent(withShortDetail('post', 'Final/'));
			const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false, includeFinal: true });
			expect(result.games[0]?.finalPeriodSuffix).toBeUndefined();
		}
	});
});

describe('the polling lookahead', () => {
	const now = new Date('2026-01-14T17:00:00.000Z');
	const at = (offsetHours: number) => new Date(now.getTime() + offsetHours * 60 * 60 * 1000).toISOString();

	const mockEvents = (events: Record<string, unknown>[]) => {
		const fetchMock = jest.fn().mockResolvedValue(createResponse({ events }));
		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
		return { fetchMock, ...loadApiClient() };
	};

	const scheduled = (id: string, date: string) => makeEvent({
		id, date, state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
	});

	test('an empty window is a real answer rather than a failure', async () => {
		const { fetchNextScheduledStart } = mockEvents([]);
		await expect(fetchNextScheduledStart('mlb', { now })).resolves.toBeNull();
	});

	test('reports the earliest kickoff still ahead', async () => {
		const { fetchNextScheduledStart } = mockEvents([
			scheduled('later', at(30)),
			scheduled('next', at(6)),
			scheduled('middle', at(20)),
		]);
		await expect(fetchNextScheduledStart('mlb', { now })).resolves.toBe(new Date(at(6)).getTime());
	});

	test('ignores anything that has already started', async () => {
		const { fetchNextScheduledStart } = mockEvents([
			scheduled('this-morning', at(-4)),
			scheduled('tonight', at(3)),
		]);
		await expect(fetchNextScheduledStart('mlb', { now })).resolves.toBe(new Date(at(3)).getTime());
	});

	test('a date ESPN sent as nonsense is skipped rather than thrown on', async () => {
		const { fetchNextScheduledStart } = mockEvents([
			scheduled('bad', 'sometime next week'),
			scheduled('good', at(11)),
		]);
		await expect(fetchNextScheduledStart('mlb', { now })).resolves.toBe(new Date(at(11)).getTime());
	});

	test('the lookahead stops at the first kickoff and walks the whole window only when empty', async () => {
		{
			const { fetchMock, fetchNextScheduledStart } = mockEvents([scheduled('tonight', at(3))]);
			await fetchNextScheduledStart('mlb', { days: 7, now });
			expect(fetchMock).toHaveBeenCalledTimes(1);
		}

		{
			const { fetchMock, fetchNextScheduledStart } = mockEvents([]);
			await fetchNextScheduledStart('mlb', { days: 7, now });
			expect(datesAsked(fetchMock)).toEqual([
				'20260113', '20260114', '20260115', '20260116', '20260117',
				'20260118', '20260119', '20260120', '20260121',
			]);
		}
	});

	test('a ranged college query carries its group parameters', async () => {
		{
			const { fetchMock, fetchNextScheduledStart } = mockEvents([]);
			await fetchNextScheduledStart('ncaab', { now });
			expect(new URL(toUrl(fetchMock.mock.calls[0]![0] as RequestInfo)).searchParams.get('groups')).toBe('50');

			const second = mockEvents([]);
			await second.fetchNextScheduledStart('ncaaw', { now });
			expect(new URL(toUrl(second.fetchMock.mock.calls[0]![0] as RequestInfo)).searchParams.get('groups')).toBe('50');
		}

		{
			const { fetchMock, fetchNextScheduledStart } = mockEvents([]);
			await fetchNextScheduledStart('ncaaf', { now, groups: ['81', '58'] });
			const asked = new Set(fetchMock.mock.calls.map(call => new URL(toUrl(call[0] as RequestInfo)).searchParams.get('groups')));
			expect([...asked].toSorted()).toEqual(['58', '81']);
		}
	});

	test('a failed request throws rather than reading as nothing scheduled', async () => {
		const fetchMock = jest.fn().mockResolvedValue(createResponse({}, { ok: false, status: 503 }));
		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
		const { fetchNextScheduledStart } = loadApiClient();
		await expect(fetchNextScheduledStart('mlb', { now })).rejects.toThrow();
	});
});

const settled = async <T>(pending: Promise<T>): Promise<T> => {
	await jest.runAllTimersAsync();
	return pending;
};

describe('how wide a fan-out at ESPN is allowed to get', () => {
	const trackConcurrency = () => {
		const seen = { inFlight: 0, peak: 0 };
		const fetchMock = jest.fn().mockImplementation(async () => {
			seen.inFlight += 1;
			seen.peak = Math.max(seen.peak, seen.inFlight);
			await new Promise<void>(resolve => { setTimeout(resolve, 0); });
			seen.inFlight -= 1;
			return createResponse({
				events: [],
				leagues: [{ logos: [] }],
				sports: [{ leagues: [{ teams: [{ team: { id: '1', displayName: 'Someone', abbreviation: 'SOM' } }] }] }],
			});
		});
		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
		return { seen, fetchMock };
	};

	const severalLeagues = allLeagueIds.slice(0, 12);

	beforeEach(() => jest.useFakeTimers());

	test('never has more than both pools multiplied in flight', async () => {
		const { seen } = trackConcurrency();
		const { fetchGamesWithLeagueLogos, espnDayPoolSize } = loadApiClient();
		const { espnRequestPoolSize } = loadRequestPool();

		await settled(fetchGamesWithLeagueLogos(severalLeagues, { includeUpcoming: false }));

		expect(severalLeagues.length).toBeGreaterThan(espnRequestPoolSize);
		expect(seen.peak).toBeGreaterThan(1);
		expect(seen.peak).toBeLessThanOrEqual(espnRequestPoolSize * espnDayPoolSize);
	});

	test('a window of more days than the inner pool does not widen it', async () => {
		const { seen } = trackConcurrency();
		const { fetchGamesWithLeagueLogos, espnDayPoolSize } = loadApiClient();
		const { espnRequestPoolSize } = loadRequestPool();

		await settled(fetchGamesWithLeagueLogos(severalLeagues, { includeUpcoming: true, upcomingDays: 2 }));

		expect(seen.peak).toBeLessThanOrEqual(espnRequestPoolSize * espnDayPoolSize);
	});

	test('still asks every league for every day of the window', async () => {
		const { fetchMock } = trackConcurrency();
		const { fetchGamesWithLeagueLogos } = loadApiClient();

		await settled(fetchGamesWithLeagueLogos(allLeagueIds, { includeUpcoming: false }));

		expect(fetchMock).toHaveBeenCalledTimes(allLeagueIds.length * buildCurrentDayKeys().length);
	}, 30_000);

	test('pools the team fan-out the pickers use as well', async () => {
		const { seen } = trackConcurrency();
		loadApiClient();
		const { fetchTeamsForLeagues } = loadTeamLogos();
		const { espnRequestPoolSize } = loadRequestPool();

		await settled(fetchTeamsForLeagues(allLeagueIds));

		expect(seen.peak).toBeLessThanOrEqual(espnRequestPoolSize);
	}, 30_000);
});

describe('how often ESPN says it will answer with something new', () => {
	it('assumes the constant until a response has been seen', () => {
		const { scoreboardRefreshMs } = loadApiClient();
		expect(scoreboardRefreshMs('nba')).toBe(pollMinEagerMs);
	});

	it('max-age is taken as sent and capped at the slowest eager interval', async () => {
		{
			const fetchMock = jest.fn().mockResolvedValue(
				createResponse({ events: [] }, { cacheControl: 'max-age=30' }),
			);
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;

			const { fetchGamesWithLeagueLogos, scoreboardRefreshMs } = loadApiClient();
			await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: false });

			expect(scoreboardRefreshMs('nba')).toBe(25_000);
		}

		{
			const fetchMock = jest.fn().mockResolvedValue(createResponse({ events: [] }, { cacheControl: 'max-age=15' }));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;

			const { fetchGamesWithLeagueLogos, scoreboardRefreshMs } = loadApiClient();
			await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: false });

			expect(scoreboardRefreshMs('nba')).toBe(15_000);
		}
	});

	it('never lets a nearly expired cached copy drop the floor under 6 seconds', async () => {
		const fetchMock = jest.fn().mockResolvedValue(createResponse({ events: [] }, { cacheControl: 'max-age=1' }));
		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;

		const { fetchGamesWithLeagueLogos, scoreboardRefreshMs } = loadApiClient();
		await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: false });

		expect(scoreboardRefreshMs('nba')).toBe(6_000);
	});

	it('reads the largest of the recent replies, since the edge counts max-age down', async () => {
		const replies = ['max-age=12', 'max-age=8', 'max-age=4'];
		const fetchMock = jest.fn().mockImplementation(async (url: string) => (
			createResponse({ events: [] }, { cacheControl: dateOf(url) === easternToday() ? replies.shift() : undefined })
		));
		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;

		const { fetchGamesWithLeagueLogos, scoreboardRefreshMs } = loadApiClient();
		for (let i = 0; i < 3; i++) await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: false });

		expect(scoreboardRefreshMs('nba')).toBe(12_000);
	});

	it('ignores the header on a refused reply', async () => {
		const fetchMock = jest.fn()
			.mockResolvedValueOnce(createResponse({ events: [] }, { cacheControl: 'max-age=12' }))
			.mockResolvedValue(createResponse({}, { ok: false, status: 429, cacheControl: 'max-age=60' }));
		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;

		const { fetchGamesWithLeagueLogos, scoreboardRefreshMs } = loadApiClient();
		await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: false });
		await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: false });

		expect(scoreboardRefreshMs('nba')).toBe(12_000);
	});

	it('ignores the header on a day that is not today', async () => {
		const fetchMock = jest.fn().mockImplementation(async (url: string) => createResponse(
			{ events: [] },
			{ cacheControl: dateOf(url) === easternToday() ? 'max-age=8' : 'max-age=20' },
		));
		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;

		const { fetchGamesWithLeagueLogos, scoreboardRefreshMs } = loadApiClient();
		await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: true, includeFinal: true });

		expect(scoreboardRefreshMs('nba')).toBe(8_000);
	});

	it('keeps the leagues apart rather than letting one answer set the pace for all of them', async () => {
		const fetchMock = jest.fn().mockImplementation(async (url: string) => createResponse(
			{ events: [] },
			{ cacheControl: url.includes('/hockey/nhl/') ? 'max-age=4' : 'max-age=20' },
		));
		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;

		const { fetchGamesWithLeagueLogos, scoreboardRefreshMs } = loadApiClient();
		await fetchGamesWithLeagueLogos(['nba', 'nhl'], { includeUpcoming: false });

		expect(scoreboardRefreshMs('nhl')).toBe(6_000);
		expect(scoreboardRefreshMs('nba')).toBe(20_000);
	});

	it('ignores a missing or unusable max-age', async () => {
		for (const cacheControl of [undefined, 'no-store', 'max-age=0', 'max-age=nonsense']) {
			const fetchMock = jest.fn().mockResolvedValue(createResponse({ events: [] }, { cacheControl }));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;

			const { fetchGamesWithLeagueLogos, scoreboardRefreshMs } = loadApiClient();
			await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: false });

			expect(scoreboardRefreshMs('nba')).toBe(pollMinEagerMs);
		}
	});
});

describe('a refused past day', () => {
	afterEach(() => jest.useRealTimers());

	it('waits out its TTL after a refusal instead of asking again every poll', async () => {
		jest.useFakeTimers().setSystemTime(new Date('2026-09-15T18:00:00.000Z'));
		const yesterday = buildCurrentDayKeys()[0]!;
		let refuse = false;
		const fetchMock = jest.fn().mockImplementation(async (url: string) => (
			refuse && dateOf(url) === yesterday
				? createResponse({}, { ok: false, status: 403 })
				: createResponse({ events: [] })
		));
		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
		const asksFor = (day: string) => fetchMock.mock.calls.filter(([url]) => dateOf(url) === day).length;

		const { fetchGamesWithLeagueLogos } = loadApiClient();
		const options = { includeUpcoming: true, includeFinal: true };
		await fetchGamesWithLeagueLogos(['mlb'], options);
		const before = asksFor(yesterday);
		expect(before).toBe(1);

		refuse = true;
		jest.setSystemTime(new Date('2026-09-15T18:31:00.000Z'));
		await fetchGamesWithLeagueLogos(['mlb'], options);
		expect(asksFor(yesterday)).toBe(2);

		jest.setSystemTime(new Date('2026-09-15T18:40:00.000Z'));
		await fetchGamesWithLeagueLogos(['mlb'], options);
		expect(asksFor(yesterday)).toBe(2);
	});
});

describe('telling an empty league apart from a refused one', () => {
	it('names the leagues that were refused', async () => {
		const fetchMock = jest.fn().mockImplementation(async (url: string) => (
			url.includes('/hockey/nhl/')
				? createResponse({ message: 'Forbidden' }, { ok: false, status: 403 })
				: createResponse({ events: [] })
		));
		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;

		const { fetchGamesWithLeagueLogos } = loadApiClient();
		const result = await fetchGamesWithLeagueLogos(['nba', 'nhl'], { includeUpcoming: false });

		expect(result.shedLeagues).toEqual(['nhl']);
	});

	it('reports nothing shed when a league genuinely has no games', async () => {
		const fetchMock = jest.fn().mockResolvedValue(createResponse({ events: [] }));
		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;

		const { fetchGamesWithLeagueLogos } = loadApiClient();
		const result = await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: false });

		expect(result.games).toEqual([]);
		expect(result.shedLeagues).toEqual([]);
	});

	it('still hands back the leagues that did answer', async () => {
		const fetchMock = jest.fn().mockImplementation(async (url: string) => (
			url.includes('/hockey/nhl/')
				? createResponse({ message: 'Forbidden' }, { ok: false, status: 403 })
				: createResponse({ events: [], leagues: [{ logos: [] }] })
		));
		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;

		const { fetchGamesWithLeagueLogos } = loadApiClient();
		const result = await fetchGamesWithLeagueLogos(['nba', 'nhl'], { includeUpcoming: false });

		expect(Object.keys(result.leagueLogos)).toEqual(['nba']);
		expect(result.shedLeagues).toEqual(['nhl']);
	});
});

describe('a window asked for one day at a time', () => {
	const answerWith = (forDay: (dates: string) => Record<string, unknown>) => {
		const fetchMock = jest.fn().mockImplementation(async (url: string) => (
			createResponse({ leagues: [{ logos: [] }], ...forDay(dateOf(url)) })
		));
		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
		return fetchMock;
	};

	const finalOn = (id: string) => makeEvent({
		id, state: 'post', period: 9, clock: '0:00', homeScore: '4', awayScore: '1',
		date: '2026-09-14T18:00:00.000Z',
	});
	const liveOn = (id: string) => makeEvent({
		id, state: 'in', period: 5, clock: '1:00', homeScore: '2', awayScore: '2',
		date: '2026-09-15T17:00:00.000Z',
	});

	it('each day is its own request, once, with the event cap lifted', async () => {
		{
			const fetchMock = answerWith(() => ({ events: [] }));
			const { fetchGamesWithLeagueLogos } = loadApiClient();
			await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: true, upcomingDays: 3 });

			const asked = fetchMock.mock.calls.map(([url]) => dateOf(String(url)));
			expect(asked.length).toBeGreaterThan(1);
			expect(new Set(asked).size).toBe(asked.length);
			expect(asked.every(dates => /^\d{8}$/.test(dates))).toBe(true);
		}

		{
			const fetchMock = answerWith(() => ({ events: [] }));
			const { fetchGamesWithLeagueLogos } = loadApiClient();
			await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });

			expect(fetchMock.mock.calls.every(
				([url]) => new URL(String(url)).searchParams.get('limit') === '500',
			)).toBe(true);
		}
	});

	it('stops re-asking for a past day once everything on it is final', async () => {
		jest.useFakeTimers().setSystemTime(new Date('2026-09-15T18:00:00.000Z'));
		try {
			const fetchMock = answerWith(dates => ({
				events: dates === '20260915' ? [liveOn('tonight')] : [finalOn(`done-${dates}`)],
			}));
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
			expect(datesAsked(fetchMock)).toEqual(['20260913', '20260914', '20260915']);

			fetchMock.mockClear();
			await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });
			expect(datesAsked(fetchMock)).toEqual(['20260915']);
		} finally {
			jest.useRealTimers();
		}
	});

	it('serves the last good answer for a day ESPN later refuses', async () => {
		jest.useFakeTimers().setSystemTime(new Date('2026-09-15T18:00:00.000Z'));
		try {
			const pre = makeEvent({
				id: 'friday', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
				date: '2026-09-18T23:00:00.000Z',
			});
			const fetchMock = answerWith(dates => ({ events: dates === '20260918' ? [pre] : [] }));
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const first = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: true, upcomingDays: 7 });
			expect(first.games.map(game => game.id)).toContain('friday');

			fetchMock.mockImplementation(async (url: string) => (
				dateOf(url) === '20260918'
					? createResponse({ code: 400, message: 'Failed to get events endpoint.' }, { ok: false, status: 400 })
					: createResponse({ events: [], leagues: [{ logos: [] }] })
			));
			jest.setSystemTime(new Date('2026-09-15T18:20:00.000Z'));

			const second = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: true, upcomingDays: 7 });
			expect(second.games.map(game => game.id)).toContain('friday');
			expect(second.shedLeagues).toEqual([]);
		} finally {
			jest.useRealTimers();
		}
	});

	it('does not paper over a failure on today', async () => {
		jest.useFakeTimers().setSystemTime(new Date('2026-09-15T18:00:00.000Z'));
		try {
			const fetchMock = answerWith(() => ({ events: [liveOn('tonight')] }));
			const { fetchGamesWithLeagueLogos } = loadApiClient();
			expect((await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false })).shedLeagues).toEqual([]);

			fetchMock.mockResolvedValue(createResponse({ message: 'Forbidden' }, { ok: false, status: 403 }));
			const shed = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false });

			expect(shed.shedLeagues).toEqual(['mlb']);
		} finally {
			jest.useRealTimers();
		}
	});

	it('keeps naming the days after a refusal rather than giving the window up', async () => {
		const fetchMock = jest.fn().mockResolvedValue(
			createResponse({ code: 400, message: 'Failed to get events endpoint.' }, { ok: false, status: 400 }),
		);
		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
		const { fetchGamesWithLeagueLogos } = loadApiClient();

		expect((await fetchGamesWithLeagueLogos(['ncaaf'], { includeUpcoming: false })).shedLeagues).toEqual(['ncaaf']);

		fetchMock.mockClear();
		await fetchGamesWithLeagueLogos(['ncaaf'], { includeUpcoming: false });

		expect(fetchMock.mock.calls.length).toBeGreaterThan(0);
		expect(fetchMock.mock.calls.every(([url]) => dateOf(String(url)) !== '')).toBe(true);
	});

	it('does not serve a day cached as tomorrow once it has become today', async () => {
		jest.useFakeTimers().setSystemTime(new Date('2026-09-16T03:55:00.000Z'));
		try {
			let live = false;
			const fetchMock = jest.fn().mockImplementation(async (url: string) => createResponse({
				leagues: [{ logos: [] }],
				events: dateOf(url) === '20260916'
					? [live ? liveOn('tipoff') : makeEvent({
						id: 'tipoff', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
						date: '2026-09-16T04:05:00.000Z',
					})]
					: [],
			}));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const before = await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: true, upcomingDays: 7 });
			expect(before.games.find(game => game.id === 'tipoff')?.status).toBe('pre');

			live = true;
			jest.setSystemTime(new Date('2026-09-16T04:02:00.000Z'));
			const after = await fetchGamesWithLeagueLogos(['nba'], { includeUpcoming: false });

			expect(after.games.find(game => game.id === 'tipoff')?.status).toBe('in');
			expect(datesAsked(fetchMock)).toContain('20260916');
		} finally {
			jest.useRealTimers();
		}
	});

	describe('how long a past day stays good for', () => {
		const pinned = '2026-09-16T18:00:00.000Z';
		const onYesterday = (state: string, id: string) => makeEvent({
			id, state, period: 5, clock: '1:00', homeScore: '2', awayScore: '2',
			date: '2026-09-16T00:30:00.000Z',
		});

		const askTwice = async (state: string, advanceMs: number): Promise<string[]> => {
			jest.useFakeTimers().setSystemTime(new Date(pinned));
			const fetchMock = jest.fn().mockImplementation(async (url: string) => createResponse({
				leagues: [{ logos: [] }],
				events: dateOf(url) === '20260915' ? [onYesterday(state, 'yesterday')] : [],
			}));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false, includeFinal: true });
			fetchMock.mockClear();
			jest.setSystemTime(new Date(new Date(pinned).getTime() + advanceMs));
			await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false, includeFinal: true });
			const asked = datesAsked(fetchMock);
			jest.useRealTimers();
			return asked;
		};

		it('re-asks immediately while a game on it is in progress', async () => {
			expect(await askTwice('in', 60_000)).toEqual(['20260915', '20260916']);
		});

		it('holds it for half an hour once every game is final', async () => {
			expect(await askTwice('post', 20 * 60_000)).toEqual(['20260916']);
		});

		it('holds a scheduled leftover for ten minutes, not thirty', async () => {
			expect(await askTwice('pre', 5 * 60_000)).toEqual(['20260916']);
			expect(await askTwice('pre', 12 * 60_000)).toEqual(['20260915', '20260916']);
		});
	});

	it('prefers today\'s copy of an event that arrives on more than one day', async () => {
		jest.useFakeTimers().setSystemTime(new Date('2026-09-16T18:00:00.000Z'));
		try {
			const fetchMock = jest.fn().mockImplementation(async (url: string) => createResponse({
				leagues: [{ logos: [] }],
				events: [dateOf(url) === '20260916'
					? liveOn('everywhere')
					: makeEvent({
						id: 'everywhere', state: 'pre', period: 1, clock: '0:00', homeScore: '0', awayScore: '0',
						date: '2026-09-16T22:00:00.000Z',
					})],
			}));
			(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
			const { fetchGamesWithLeagueLogos } = loadApiClient();

			const result = await fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: true, upcomingDays: 3 });
			expect(result.games.filter(game => game.id === 'everywhere')).toHaveLength(1);
			expect(result.games.find(game => game.id === 'everywhere')?.status).toBe('in');
		} finally {
			jest.useRealTimers();
		}
	});

	it('makes one request when two callers want the same day at once', async () => {
		const fetchMock = jest.fn().mockImplementation(async () => createResponse({ events: [], leagues: [{ logos: [] }] }));
		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
		const { fetchGamesWithLeagueLogos } = loadApiClient();

		await Promise.all([
			fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false }),
			fetchGamesWithLeagueLogos(['mlb'], { includeUpcoming: false }),
		]);

		const asked = fetchMock.mock.calls.map(([url]) => dateOf(String(url)));
		expect(new Set(asked).size).toBe(asked.length);
	});
});

const dueUpHitter = (name: string, batOrder: number) => ({
	athlete: { displayName: name, jersey: 10 + batOrder, position: 'LF', headshot: `https://a.espncdn.com/${batOrder}.png` },
	batOrder,
	summary: '0-1, BB',
});

describe('rank, timeouts and the last play', () => {
	const parseOne = async (
		league: 'nfl' | 'mlb' | 'ncaab' | 'epl',
		params: { situation?: Record<string, unknown>; state?: string; homeExtra?: Record<string, unknown>; awayExtra?: Record<string, unknown> },
	) => {
		const fetchMock = jest.fn().mockResolvedValue(createResponse({
			events: [makeEvent({
				id: 'x1',
				state: params.state ?? 'in',
				period: 2,
				clock: '8:00',
				homeScore: '7',
				awayScore: '7',
				date: new Date().toISOString(),
				situation: params.situation,
				homeExtra: params.homeExtra,
				awayExtra: params.awayExtra,
			})],
		}));
		(globalThis as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
		const { fetchGamesWithLeagueLogos } = loadApiClient();
		const result = await fetchGamesWithLeagueLogos([league], { includeUpcoming: false, includeFinal: true });
		return result.games.find(g => g.id === 'x1');
	};

	describe('curatedRank', () => {
		test('curatedRank is read, 99 and absent are dropped, finals keep it', async () => {
			{
				const game = await parseOne('ncaab', { homeExtra: { curatedRank: { current: 2 } }, awayExtra: { curatedRank: { current: 25 } } });
				expect(game?.homeTeam.rank).toBe(2);
				expect(game?.awayTeam.rank).toBe(25);
			}

			{
				const game = await parseOne('nfl', { homeExtra: { curatedRank: { current: 99 } } });
				expect(game?.homeTeam.rank).toBeUndefined();
			}

			{
				const game = await parseOne('epl', {});
				expect(game?.homeTeam.rank).toBeUndefined();
				expect(game?.awayTeam.rank).toBeUndefined();
			}

			{
				const game = await parseOne('ncaab', { state: 'post', homeExtra: { curatedRank: { current: 7 } } });
				expect(game?.homeTeam.rank).toBe(7);
			}
		});
	});

	describe('timeouts', () => {
		test('timeouts land on their side, keep zero, and vanish when not live', async () => {
			{
				const game = await parseOne('nfl', { situation: { homeTimeouts: 1, awayTimeouts: 3 } });
				expect(game?.homeTeam.timeouts).toBe(1);
				expect(game?.awayTeam.timeouts).toBe(3);
			}

			{
				const game = await parseOne('nfl', { situation: { homeTimeouts: 0, awayTimeouts: 2 } });
				expect(game?.homeTeam.timeouts).toBe(0);
			}

			{
				const game = await parseOne('nfl', { state: 'post', situation: { homeTimeouts: 2, awayTimeouts: 2 } });
				expect(game?.homeTeam.timeouts).toBeUndefined();
			}
		});
	});

	describe('lastPlay', () => {
		test('lastPlay text is trimmed, keeps inner line breaks and is absent when blank', async () => {
			{
				const game = await parseOne('nfl', { situation: { lastPlay: { text: ' (Shotgun) T.Lawrence pass incomplete deep left.' } } });
				expect(game?.lastPlay).toBe('(Shotgun) T.Lawrence pass incomplete deep left.');
			}

			{
				const game = await parseOne('nfl', {
					situation: { lastPlay: { text: ' A.Jeanty up the middle for 1 yard. \n PENALTY on LV-S.Burford, Offensive Holding. ' } },
				});
				expect(game?.lastPlay).toBe('A.Jeanty up the middle for 1 yard.\nPENALTY on LV-S.Burford, Offensive Holding.');
			}

			{
				const game = await parseOne('mlb', { situation: { lastPlay: { text: 'Pitch 2 : Ball 1' } } });
				expect(game?.lastPlay).toBe('Pitch 2 : Ball 1');
			}

			expect((await parseOne('nfl', { situation: { lastPlay: { text: '   ' } } }))?.lastPlay).toBeUndefined();
			expect((await parseOne('nfl', { situation: {} }))?.lastPlay).toBeUndefined();
			expect((await parseOne('epl', {}))?.lastPlay).toBeUndefined();
		});

		test('lastPlay attribution only names a team that is playing', async () => {
			{
				const game = await parseOne('nfl', { situation: { lastPlay: { text: 'Sack.', team: { id: 'home-x1' } } } });
				expect(game?.lastPlayTeamId).toBe('home-x1');
				expect(game?.lastPlayTeamId).toBe(game?.homeTeam.id);
			}

			{
				const game = await parseOne('nfl', { situation: { lastPlay: { text: 'Sack.', team: { id: '99999' } } } });
				expect(game?.lastPlayTeamId).toBeUndefined();
			}

			{
				const game = await parseOne('nfl', { situation: { lastPlay: { text: 'Two-Minute Warning' } } });
				expect(game?.lastPlay).toBe('Two-Minute Warning');
				expect(game?.lastPlayTeamId).toBeUndefined();
			}
		});

		test('lastPlay type and drive summary', async () => {
			const game = await parseOne('nfl', { situation: { lastPlay: { id: '4018729793513', text: 'Official Timeout at 13:00.', type: { text: ' Official Timeout ' } } } });
			expect(game?.lastPlayType).toBe('Official Timeout');
			expect((await parseOne('nfl', { situation: { lastPlay: { text: 'Rush.' } } }))?.lastPlayType).toBeUndefined();

			const withDrive = { lastPlay: { text: 'Timeout #1 by GB.', drive: { description: '1 play, 0 yards, 0:04' } } };
			expect((await parseOne('nfl', { situation: withDrive }))?.lastPlayDrive).toBe('1 play, 0 yards, 0:04');
			expect((await parseOne('mlb', { situation: withDrive }))?.lastPlayDrive).toBeUndefined();
		});
	});

	describe('atBat', () => {
		const pair = {
			pitcher: { athlete: { displayName: 'Will Dion', jersey: 76, position: 'RP', headshot: 'https://a.espncdn.com/x.png' }, summary: '1.1 IP, 0 ER, H, BB' },
			batter: { athlete: { displayName: 'Nathan Church', jersey: 27, position: 'CF' }, summary: '0-2, K' },
		};

		test('atBat reads both sides, jersey and ids', async () => {
			{
				const game = await parseOne('mlb', { situation: pair });
				expect(game?.atBat?.pitcher).toEqual({
					name: 'Will Dion', jersey: '76', position: 'RP', headshot: 'https://a.espncdn.com/x.png', summary: '1.1 IP, 0 ER, H, BB',
				});
				expect(game?.atBat?.batter.name).toBe('Nathan Church');
				expect(game?.atBat?.batter.headshot).toBeUndefined();
			}

			{
				const game = await parseOne('mlb', { situation: { pitcher: { ...pair.pitcher, playerId: 4991171 }, batter: { ...pair.batter, playerId: '5194333' } } });
				expect(game?.atBat?.pitcher.id).toBe('4991171');
				expect(game?.atBat?.batter.id).toBe('5194333');
			}
		});

		test('atBat is absent unless both sides arrived and the game is live baseball', async () => {
			expect((await parseOne('mlb', { situation: { pitcher: pair.pitcher } }))?.atBat).toBeUndefined();
			expect((await parseOne('mlb', { situation: { batter: pair.batter } }))?.atBat).toBeUndefined();

			expect((await parseOne('nfl', { situation: pair }))?.atBat).toBeUndefined();
			expect((await parseOne('mlb', { state: 'post', situation: pair }))?.atBat).toBeUndefined();
		});
	});

	describe('dueUp', () => {
		test('dueUp keeps list order, wraps, and stops at three', async () => {
			{
				const game = await parseOne('mlb', { situation: { dueUp: [dueUpHitter('Fernando Tatis Jr.', 4), dueUpHitter('Jackson Merrill', 5), dueUpHitter('Xander Bogaerts', 6)] } });
				expect(game?.dueUp?.map(h => h.name)).toEqual(['Fernando Tatis Jr.', 'Jackson Merrill', 'Xander Bogaerts']);
				expect(game?.dueUp?.[0]).toEqual({
					name: 'Fernando Tatis Jr.', jersey: '14', position: 'LF', headshot: 'https://a.espncdn.com/4.png', summary: '0-1, BB',
				});
			}

			{
				const game = await parseOne('mlb', { situation: { dueUp: [dueUpHitter('Ninth', 9), dueUpHitter('Leadoff', 1), dueUpHitter('Second', 2)] } });
				expect(game?.dueUp?.map(h => h.name)).toEqual(['Ninth', 'Leadoff', 'Second']);
			}

			{
				const game = await parseOne('mlb', { situation: { dueUp: [1, 2, 3, 4, 5].map(n => dueUpHitter(`Hitter ${n}`, n)) } });
				expect(game?.dueUp?.map(h => h.name)).toEqual(['Hitter 1', 'Hitter 2', 'Hitter 3']);
			}
		});

		test('dueUp is undefined for missing, empty or malformed lists without hurting bso', async () => {
			expect((await parseOne('mlb', { situation: { balls: 1 } }))?.dueUp).toBeUndefined();
			expect((await parseOne('mlb', { situation: { dueUp: [] } }))?.dueUp).toBeUndefined();

			const game = await parseOne('mlb', { situation: { balls: 2, strikes: 1, outs: 1, dueUp: 'nobody' } });
			expect(game?.dueUp).toBeUndefined();
			expect(game?.bso).toEqual({ balls: 2, strikes: 1, outs: 1 });
		});

		test('drops a hitter with no name and keeps the rest, with a partial athlete still read', async () => {
			const game = await parseOne('mlb', {
				situation: {
					dueUp: [
						{ batOrder: 3, summary: '1-2' },
						{ athlete: { shortName: 'J. Merrill' }, batOrder: 4 },
						dueUpHitter('Xander Bogaerts', 5),
					],
				},
			});
			expect(game?.dueUp).toEqual([
				{ name: 'J. Merrill' },
				{ name: 'Xander Bogaerts', jersey: '15', position: 'LF', headshot: 'https://a.espncdn.com/5.png', summary: '0-1, BB' },
			]);
		});

		test('is absent outside the inning sports and outside a live game', async () => {
			const situation = { dueUp: [dueUpHitter('Fernando Tatis Jr.', 4)] };
			expect((await parseOne('nfl', { situation }))?.dueUp).toBeUndefined();
			expect((await parseOne('mlb', { state: 'post', situation }))?.dueUp).toBeUndefined();
		});
	});
});
