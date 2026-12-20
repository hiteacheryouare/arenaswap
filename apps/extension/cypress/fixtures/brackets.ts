import type { Game } from '@arenaswap/core/types';
import type { Bracket, BracketMatchup, BracketRound, BracketSlot, BracketTeam } from '@arenaswap/sideline';

const ncaaLogo = (id: string) => `https://a.espncdn.com/i/teamlogos/ncaa/500/${id}.png`;
const nbaLogo = (abbreviation: string) => `https://a.espncdn.com/i/teamlogos/nba/500/${abbreviation}.png`;

const college = (id: string, name: string, abbreviation: string, seed: number, color: string): BracketTeam => ({ id, name, abbreviation, seed, color, logo: ncaaLogo(id) });
const pro = (id: string, name: string, abbreviation: string, seed: number, color: string, logo: string): BracketTeam => ({ id, name, abbreviation, seed, color, logo: nbaLogo(logo) });

const entry = (team: BracketTeam, extra: Omit<Extract<BracketSlot, { kind: 'team' }>, 'kind' | 'team'> = {}): BracketSlot => ({ kind: 'team', team, ...extra });
const won = (team: BracketTeam, score: number): BracketSlot => entry(team, { score, outcome: 'won' });
const lost = (team: BracketTeam, score: number): BracketSlot => entry(team, { score, outcome: 'lost' });
const tbd: BracketSlot = { kind: 'tbd' };
const bye: BracketSlot = { kind: 'bye' };

const game = (id: string, slots: [BracketSlot, BracketSlot], status: BracketMatchup['status'], startTime: string, label?: string): BracketMatchup => ({
	id,
	gameIds: [id],
	status,
	startTime,
	label,
	slots,
});

const texas = college('251', 'Texas', 'TEX', 5, '#BF5700');
const boise = college('68', 'Boise State', 'BOIS', 12, '#0033A0');
const wake = college('154', 'Wake Forest', 'WAKE', 4, '#9E7E38');
const byu = college('252', 'BYU', 'BYU', 8, '#002E5D');
const indiana = college('84', 'Indiana', 'IU', 9, '#990000');
const georgia = college('61', 'Georgia', 'UGA', 1, '#BA0C2F');
const tennessee = college('2633', 'Tennessee', 'TENN', 6, '#FF8200');
const iowa = college('2294', 'Iowa', 'IOWA', 11, '#FFCD00');
const notreDame = college('87', 'Notre Dame', 'ND', 3, '#0C2340');
const miami = college('2390', 'Miami', 'MIA', 7, '#F47321');
const texasTech = college('2641', 'Texas Tech', 'TTU', 10, '#CC0000');
const utah = college('254', 'Utah', 'UTAH', 2, '#CC0000');

export const cfpFiestaId = 'cfp-fiesta';
export const cfpRoseId = 'cfp-rose';
export const cfpFavoriteTeamId = miami.id;

export const cfpBracket: Bracket = {
	kind: 'cfp',
	title: 'College Football Playoff',
	sections: [{
		id: 'playoff',
		rounds: [
			{ key: 'firstRound', matchups: [
				game('cfp-r1-0', [won(texas, 38), lost(boise, 24)], 'post', '2026-12-19T20:00:00Z'),
				{ id: 'cfp-bye-0', gameIds: [], status: 'pre', slots: [entry(wake), bye] },
				game('cfp-r1-1', [won(byu, 30), lost(indiana, 27)], 'post', '2026-12-20T17:00:00Z'),
				{ id: 'cfp-bye-1', gameIds: [], status: 'pre', slots: [entry(georgia), bye] },
				game('cfp-r1-2', [lost(tennessee, 24), won(iowa, 25)], 'post', '2026-12-20T20:30:00Z'),
				{ id: 'cfp-bye-2', gameIds: [], status: 'pre', slots: [entry(notreDame), bye] },
				game('cfp-r1-3', [won(miami, 31), lost(texasTech, 20)], 'post', '2026-12-21T01:00:00Z'),
				{ id: 'cfp-bye-3', gameIds: [], status: 'pre', slots: [entry(utah), bye] },
			] },
			{ key: 'quarterfinal', matchups: [
				game(cfpRoseId, [entry(texas), entry(wake)], 'pre', '2027-01-02T01:00:00Z', 'Rose Bowl'),
				game('cfp-peach', [entry(byu), entry(georgia)], 'pre', '2027-01-01T21:00:00Z', 'Peach Bowl'),
				game('cfp-cotton', [entry(iowa), entry(notreDame)], 'pre', '2027-01-01T17:00:00Z', 'Cotton Bowl'),
				game(cfpFiestaId, [entry(miami), entry(utah)], 'pre', '2026-12-31T00:30:00Z', 'Fiesta Bowl'),
			] },
			{ key: 'semifinal', matchups: [
				game('cfp-orange', [tbd, tbd], 'pre', '2027-01-15T00:30:00Z', 'Orange Bowl'),
				game('cfp-sugar', [tbd, tbd], 'pre', '2027-01-16T00:30:00Z', 'Sugar Bowl'),
			] },
			{ key: 'championship', matchups: [game('cfp-title', [tbd, tbd], 'pre', '2027-01-26T00:30:00Z', 'National Championship')] },
		],
	}],
};

const eastTeams = {
	duke: college('150', 'Duke', 'DUKE', 1, '#003087'),
	siena: college('2561', 'Siena', 'SIE', 16, '#006747'),
	ohioState: college('194', 'Ohio State', 'OSU', 8, '#BB0000'),
	tcu: college('2628', 'TCU', 'TCU', 9, '#4D1979'),
	stJohns: college('2599', 'St. John’s', 'SJU', 5, '#BA0C2F'),
	northernIowa: college('2460', 'Northern Iowa', 'UNI', 12, '#4B116F'),
	kansas: college('2305', 'Kansas', 'KU', 4, '#0051BA'),
	calBaptist: college('2856', 'California Baptist', 'CBU', 13, '#002855'),
	louisville: college('97', 'Louisville', 'LOU', 6, '#AD0000'),
	southFlorida: college('58', 'South Florida', 'USF', 11, '#006747'),
	michiganState: college('127', 'Michigan State', 'MSU', 3, '#18453B'),
	ndsu: college('2449', 'North Dakota State', 'NDSU', 14, '#0A5640'),
	ucla: college('26', 'UCLA', 'UCLA', 7, '#2D68C4'),
	ucf: college('2116', 'UCF', 'UCF', 10, '#000000'),
	uconn: college('41', 'UConn', 'CONN', 2, '#000E2F'),
	furman: college('231', 'Furman', 'FUR', 15, '#582C83'),
};

export const mmStJohnsKansasId = 'mm-east-r2-1';
export const mmFavoriteTeamId = eastTeams.duke.id;
export const mmFirstFourId = 'mm-south-r1-4';
export const mmFirstFourGameId = 'mm-south-first-four';

const e = eastTeams;
const eastRounds: BracketRound[] = [
	{ key: 'firstRound', matchups: [
		game('mm-east-r1-0', [won(e.duke, 82), lost(e.siena, 61)], 'post', '2026-03-19T19:00:00Z'),
		game('mm-east-r1-1', [lost(e.ohioState, 64), won(e.tcu, 66)], 'post', '2026-03-19T21:30:00Z'),
		game('mm-east-r1-2', [won(e.stJohns, 79), lost(e.northernIowa, 53)], 'post', '2026-03-20T19:00:00Z'),
		game('mm-east-r1-3', [won(e.kansas, 68), lost(e.calBaptist, 60)], 'post', '2026-03-20T21:30:00Z'),
		game('mm-east-r1-4', [won(e.louisville, 83), lost(e.southFlorida, 79)], 'post', '2026-03-19T16:15:00Z'),
		game('mm-east-r1-5', [won(e.michiganState, 92), lost(e.ndsu, 67)], 'post', '2026-03-19T18:45:00Z'),
		game('mm-east-r1-6', [won(e.ucla, 75), lost(e.ucf, 71)], 'post', '2026-03-20T16:15:00Z'),
		game('mm-east-r1-7', [won(e.uconn, 82), lost(e.furman, 71)], 'post', '2026-03-20T18:45:00Z'),
	] },
	{ key: 'secondRound', matchups: [
		game('mm-east-r2-0', [won(e.duke, 81), lost(e.tcu, 58)], 'post', '2026-03-21T21:40:00Z'),
		game(mmStJohnsKansasId, [won(e.stJohns, 67), lost(e.kansas, 65)], 'post', '2026-03-22T21:40:00Z'),
		game('mm-east-r2-2', [lost(e.louisville, 69), won(e.michiganState, 77)], 'post', '2026-03-21T19:10:00Z'),
		game('mm-east-r2-3', [lost(e.ucla, 57), won(e.uconn, 73)], 'post', '2026-03-22T19:10:00Z'),
	] },
	{ key: 'sweet16', matchups: [
		game('mm-east-s16-0', [won(e.duke, 80), lost(e.stJohns, 75)], 'post', '2026-03-27T23:10:00Z'),
		game('mm-east-s16-1', [lost(e.michiganState, 63), won(e.uconn, 67)], 'post', '2026-03-28T01:40:00Z'),
	] },
	{ key: 'elite8', matchups: [game('mm-east-e8-0', [entry(e.duke), entry(e.uconn)], 'pre', '2026-03-29T22:20:00Z')] },
];

const seedPairs = [[1, 16], [8, 9], [5, 12], [4, 13], [6, 11], [3, 14], [7, 10], [2, 15]] as const;

const plainRegion = (region: string, firstFour?: number): BracketRound[] => {
	const seeded = (seed: number) => college(`${region}-${seed}`, `${region} ${seed}`, `${region.slice(0, 2).toUpperCase()}${seed}`, seed, '#444c56');
	return [
		{ key: 'firstRound', matchups: seedPairs.map(([high, low], index): BracketMatchup => ({
			id: `mm-${region}-r1-${index}`,
			gameIds: [`mm-${region}-r1-${index}`],
			status: 'pre',
			startTime: '2026-03-19T16:00:00Z',
			...(index === firstFour ? { feederGameIds: [mmFirstFourGameId] } : {}),
			slots: index === firstFour
				? [entry(seeded(high)), { kind: 'pending', teams: [college('251', 'Texas', 'TEX', low, '#BF5700'), college('2752', 'Xavier', 'XAV', low, '#0C2340')] }]
				: [entry(seeded(high)), entry(seeded(low))],
		})) },
		{ key: 'secondRound', matchups: [0, 1, 2, 3].map(index => game(`mm-${region}-r2-${index}`, [tbd, tbd], 'pre', '2026-03-21T16:00:00Z')) },
		{ key: 'sweet16', matchups: [0, 1].map(index => game(`mm-${region}-s16-${index}`, [tbd, tbd], 'pre', '2026-03-26T23:00:00Z')) },
		{ key: 'elite8', matchups: [game(`mm-${region}-e8-0`, [tbd, tbd], 'pre', '2026-03-28T22:00:00Z')] },
	];
};

export const mmBracket: Bracket = {
	kind: 'ncaab',
	title: 'NCAA Men’s Basketball Championship',
	sections: [
		{ id: 'south', name: 'South', rounds: plainRegion('south', 4) },
		{ id: 'east', name: 'East', rounds: eastRounds },
		{ id: 'midwest', name: 'Midwest', rounds: plainRegion('midwest') },
		{ id: 'west', name: 'West', rounds: plainRegion('west') },
		{ id: 'finalFour', rounds: [
			{ key: 'finalFour', matchups: [
				game('mm-ff-0', [tbd, tbd], 'pre', '2026-04-04T22:09:00Z'),
				game('mm-ff-1', [tbd, tbd], 'pre', '2026-04-05T00:49:00Z'),
			] },
			{ key: 'championship', matchups: [game('mm-title', [tbd, tbd], 'pre', '2026-04-07T01:20:00Z')] },
		] },
	],
};

const nba = {
	pistons: pro('8', 'Pistons', 'DET', 1, '#C8102E', 'det'),
	magic: pro('19', 'Magic', 'ORL', 8, '#0077C0', 'orl'),
	cavaliers: pro('5', 'Cavaliers', 'CLE', 4, '#860038', 'cle'),
	raptors: pro('28', 'Raptors', 'TOR', 5, '#CE1141', 'tor'),
	knicks: pro('18', 'Knicks', 'NY', 3, '#006BB6', 'ny'),
	hawks: pro('1', 'Hawks', 'ATL', 6, '#E03A3E', 'atl'),
	celtics: pro('2', 'Celtics', 'BOS', 2, '#007A33', 'bos'),
	sixers: pro('20', '76ers', 'PHI', 7, '#006BB6', 'phi'),
	thunder: pro('25', 'Thunder', 'OKC', 1, '#007AC1', 'okc'),
	suns: pro('21', 'Suns', 'PHX', 8, '#1D1160', 'phx'),
	lakers: pro('13', 'Lakers', 'LAL', 4, '#552583', 'lal'),
	rockets: pro('10', 'Rockets', 'HOU', 5, '#CE1141', 'hou'),
	nuggets: pro('7', 'Nuggets', 'DEN', 3, '#0E2240', 'den'),
	timberwolves: pro('16', 'Timberwolves', 'MIN', 6, '#0C2340', 'min'),
	spurs: pro('24', 'Spurs', 'SA', 2, '#C4CED4', 'sa'),
	blazers: pro('22', 'Trail Blazers', 'POR', 7, '#E03A3E', 'por'),
};

export const nbaNuggetsWolvesId = 'nba-r1-6-g6';
export const nbaFavoriteTeamId = nba.knicks.id;

const series = (id: string, top: BracketTeam, bottom: BracketTeam, winners: string, status: BracketMatchup['status'] = 'post'): BracketMatchup => {
	const topWins = [...winners].filter(side => side === 't').length;
	const bottomWins = winners.length - topWins;
	const done = topWins === 4 || bottomWins === 4;
	const gameIds = [...winners].map((_, index) => (id === 'nba-r1-6' && index === winners.length - 1 ? nbaNuggetsWolvesId : `${id}-g${index + 1}`));
	return {
		id,
		gameIds,
		status: done ? 'post' : status,
		slots: [
			entry(top, { seriesWins: topWins, outcome: done ? (topWins === 4 ? 'won' : 'lost') : undefined }),
			entry(bottom, { seriesWins: bottomWins, outcome: done ? (bottomWins === 4 ? 'won' : 'lost') : undefined }),
		],
		series: { bestOf: 7, games: [...winners].map((side, index) => ({ gameId: gameIds[index]!, winnerTeamId: side === 't' ? top.id : bottom.id })) },
	};
};

const futureSeries = (id: string, slots: [BracketSlot, BracketSlot]): BracketMatchup => ({ id, gameIds: [], status: 'pre', slots, series: { bestOf: 7, games: [] } });

export const nbaBracket: Bracket = {
	kind: 'nba',
	title: 'NBA Playoffs',
	sections: [{
		id: 'playoffs',
		rounds: [
			{ key: 'firstRound', matchups: [
				series('nba-r1-0', nba.pistons, nba.magic, 'ttbttbt'),
				series('nba-r1-1', nba.cavaliers, nba.raptors, 'ttbtt'),
				series('nba-r1-2', nba.knicks, nba.hawks, 'tbttbt'),
				series('nba-r1-3', nba.celtics, nba.sixers, 'ttbbtbb'),
				series('nba-r1-4', nba.thunder, nba.suns, 'tttt'),
				series('nba-r1-5', nba.lakers, nba.rockets, 'ttbtbt'),
				series('nba-r1-6', nba.nuggets, nba.timberwolves, 'tbbtbb'),
				series('nba-r1-7', nba.spurs, nba.blazers, 'tbttt'),
			] },
			{ key: 'conferenceSemifinal', matchups: [
				series('nba-r2-0', nba.pistons, nba.cavaliers, 'tbbtb', 'in'),
				series('nba-r2-1', nba.knicks, nba.sixers, 'tttt'),
				series('nba-r2-2', nba.thunder, nba.lakers, 'tttt'),
				series('nba-r2-3', nba.timberwolves, nba.spurs, 'bttbbb'),
			] },
			{ key: 'conferenceFinal', matchups: [
				futureSeries('nba-r3-0', [tbd, entry(nba.knicks)]),
				futureSeries('nba-r3-1', [entry(nba.thunder), entry(nba.spurs)]),
			] },
			{ key: 'final', matchups: [futureSeries('nba-r4-0', [tbd, tbd])] },
		],
	}],
};

const postseasonGame = (id: string, league: Game['league'], sportType: Game['sportType'], status: Game['status'], away: Game['awayTeam'], home: Game['homeTeam'], label: string, extra: Partial<Game> = {}): Game => ({
	id,
	league,
	sportType,
	status,
	period: status === 'pre' ? 0 : 3,
	clockSeconds: status === 'pre' ? 0 : 512,
	startTime: '2026-12-31T00:30:00Z',
	isPostseason: true,
	postseasonLabel: label,
	collegeSeeded: league === 'ncaaf' || league === 'ncaab',
	awayTeam: away,
	homeTeam: home,
	...extra,
});

const teamOf = (team: BracketTeam, score = 0): Game['awayTeam'] => ({ id: team.id, name: team.name, abbreviation: team.abbreviation, color: team.color, logo: team.logo, rank: team.seed, score });

export const fiestaPreGame = postseasonGame(cfpFiestaId, 'ncaaf', 'football', 'pre', teamOf(miami), teamOf(utah), 'Quarterfinal · Vrbo Fiesta Bowl');
export const fiestaLiveGame = postseasonGame(cfpFiestaId, 'ncaaf', 'football', 'in', teamOf(miami, 24), teamOf(utah, 21), 'Quarterfinal · Vrbo Fiesta Bowl');
export const roseGame = postseasonGame(cfpRoseId, 'ncaaf', 'football', 'pre', teamOf(texas), teamOf(wake), 'Quarterfinal · Rose Bowl');
export const stJohnsKansasGame = postseasonGame(mmStJohnsKansasId, 'ncaab', 'basketball', 'post', teamOf(e.stJohns, 67), teamOf(e.kansas, 65), 'Men’s Basketball Championship · East Region · 2nd Round');
export const nuggetsWolvesGame = postseasonGame(nbaNuggetsWolvesId, 'nba', 'basketball', 'post', teamOf(nba.nuggets, 98), teamOf(nba.timberwolves, 104), 'West 1st Round · Game 6');
