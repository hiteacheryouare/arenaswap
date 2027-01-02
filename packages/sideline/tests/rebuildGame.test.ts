import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Game, LeagueId, TapeFrame } from '@arenaswap/core';
import { rebuildGame, rebuildableLeagues } from '../src/rebuildGame';
import { parseScoreboardEvents } from '../src/scoreboardEvent';

interface Fixture {
	event: unknown;
	summary: Record<string, unknown>;
}

const leagues = ['nfl', 'ncaaf', 'nba', 'ncaab', 'nhl', 'mlb'] as const;
const fixtures = Object.fromEntries(leagues.map(league => [
	league, JSON.parse(readFileSync(join(__dirname, `fixtures/rebuild/${league}.json`), 'utf8')) as Fixture,
])) as Record<typeof leagues[number], Fixture>;

const finalOf = (league: typeof leagues[number]): Game => parseScoreboardEvents({ events: [fixtures[league].event] }, league)[0]!;
const rebuild = (league: typeof leagues[number]): TapeFrame[] => rebuildGame(finalOf(league), fixtures[league].summary)!;
const scoreOf = ({ homeTeam, awayTeam }: Game): [number, number] => [homeTeam.score, awayTeam.score];
const inPlay = (frames: TapeFrame[]): Game[] => frames.slice(0, -1).map(frame => frame.game);

const start = Date.parse('2026-11-01T18:00:00Z');
const wallclock = (seconds: number): string => new Date(start + seconds * 1000).toISOString();
const secondsIn = (frame: TapeFrame): number => (frame.at - start) / 1000;

const finalGame = (league: LeagueId, sportType: Game['sportType'], home: number, away: number, period: number, extra: Partial<Game> = {}): Game => ({
	id: '1', league, sportType, status: 'post', period, clockSeconds: 0,
	homeTeam: { id: 'h', name: 'Home', abbreviation: 'HOM', score: home },
	awayTeam: { id: 'a', name: 'Away', abbreviation: 'AWY', score: away },
	...extra,
});

interface PlayOptions {
	text?: string;
	scores?: number;
	more?: Record<string, unknown>;
}

let nextId = 0;
const play = (at: number, period: number, clock: string, type: string, [homeScore, awayScore]: [number, number], { text = type, scores, more = {} }: PlayOptions = {}) => ({
	id: `p${nextId++}`, wallclock: wallclock(at), period: { number: period }, clock: { displayValue: clock }, type: { text: type }, text,
	homeScore, awayScore, ...(scores === undefined ? {} : { scoringPlay: true, scoreValue: scores }), ...more,
});

const hockeyGame = (third: unknown[]) => ({ plays: [
	play(0, 1, '0:00', 'Period Start', [0, 0]), play(2400, 1, '20:00', 'Period End', [0, 0]),
	play(3400, 2, '0:00', 'Period Start', [0, 0]), play(5800, 2, '20:00', 'Period End', [0, 0]),
	play(6800, 3, '0:00', 'Period Start', [0, 0]), ...third,
] });

const collegeHoops = (secondHalf: unknown[]) => ({ plays: [
	play(0, 1, '20:00', 'Jumpball', [0, 0]), play(2400, 1, '0:00', 'End Period', [0, 0]), ...secondHalf,
] });

const nflGame = (fourth: unknown[]) => ({ drives: { previous: [{ plays: [
	play(0, 1, '15:00', 'Kickoff', [0, 0]), play(1800, 1, '0:00', 'End Period', [0, 0]),
	play(3600, 2, '0:00', 'End of Half', [0, 0]), play(5400, 3, '0:00', 'End Period', [0, 0]), ...fourth,
] }] } });

describe.each(leagues)('rebuilding a finished %s game', league => {
	it('runs in order from 0-0 at the start to the real final', () => {
		const frames = rebuild(league);
		const games = inPlay(frames);
		expect(games[0]).toMatchObject({ status: 'in', period: 1, homeTeam: { score: 0 }, awayTeam: { score: 0 } });
		expect(games.every(game => game.status === 'in')).toBe(true);
		expect(frames.every((frame, index) => index === 0 || frame.at > frames[index - 1]!.at)).toBe(true);
		expect(frames.at(-1)!.game).toEqual(finalOf(league));
		const final = scoreOf(finalOf(league));
		expect(scoreOf(games.at(-1)!)).toEqual(league === 'nhl' ? [3, 3] : final);
	});

	it('keeps everything that gives away the result out of the earlier frames', () => {
		const final = finalOf(league);
		const loaded: Game = {
			...final,
			attendance: 1, finalPeriodSuffix: 'OT', forfeitWinnerId: final.homeTeam.id, odds: { details: 'HOM -99' },
			goalEvents: [{ teamId: final.homeTeam.id, minute: 1 }], redCardEvents: [{ teamId: final.homeTeam.id, minute: 1 }],
			series: { kind: 'season', homeWins: 1, awayWins: 0, bestOf: 3 }, lastPlayDrive: '9 plays, 75 yards', dueUp: [{ name: 'Next' }],
			homeTeam: { ...final.homeTeam, record: '9-0', homeRecord: '9-0', conferenceRecord: '9-0', shootoutScore: 3, errors: 2, leaders: [] },
		};
		const hidden = ['attendance', 'finalPeriodSuffix', 'forfeitWinnerId', 'odds', 'goalEvents', 'redCardEvents', 'series', 'lastPlayDrive', 'dueUp'] as const;
		const hiddenOnTeam = ['record', 'homeRecord', 'conferenceRecord', 'shootoutScore', 'errors', 'leaders'] as const;
		const games = inPlay(rebuildGame(loaded, fixtures[league].summary)!);
		expect(hidden.filter(key => games.some(game => game[key] !== undefined))).toEqual([]);
		expect(hiddenOnTeam.filter(key => games.some(game => game.homeTeam[key] !== undefined))).toEqual([]);
	});
});

it('covers every league it says it can rebuild', () => {
	expect([...rebuildableLeagues].toSorted()).toEqual([...leagues].toSorted());
});

describe('football', () => {
	it('shows the situation at the snap and the result once the play is over', () => {
		const [opening, kickoff, snap, result] = rebuild('nfl');
		expect(opening!.game).toMatchObject({ clockSeconds: 900 });
		expect(kickoff!.at - opening!.at).toBe(12_000);
		expect(snap!.game).toMatchObject({ clockSeconds: 896, downDistance: '1st & 10', fieldPosition: 'DAL 23', lastPlayType: 'Kickoff' });
		expect(result!.game).toMatchObject({ clockSeconds: 896, downDistance: '1st & 10', fieldPosition: 'DAL 40', lastPlayType: 'Penalty', possessionTeamId: '6', isRedZone: false });
	});

	it('puts a touchdown up as six and holds the extra point back, in the score and the play text', () => {
		const games = inPlay(rebuild('nfl'));
		const index = games.findIndex(game => game.lastPlayType === 'Rushing Touchdown');
		expect(scoreOf(games[index]!)).toEqual([6, 0]);
		expect(games[index]!.lastPlay).toMatch(/TOUCHDOWN$/);
		expect(games.slice(index).map(game => Math.max(...scoreOf(game))).find(score => score > 6)).toBe(7);
	});

	it('counts timeouts down in the NFL and gives three back at the half', () => {
		const games = inPlay(rebuild('nfl')).slice(1);
		expect(Math.min(...games.filter(game => game.period <= 2).map(game => game.awayTeam.timeouts!))).toBeLessThan(3);
		expect(games.find(game => game.period === 3 && !game.intermission)).toMatchObject({ homeTeam: { timeouts: 3 }, awayTeam: { timeouts: 3 } });
	});

	it('waits for the winning conversion in college overtime, though a failed try before it carries the final score', () => {
		const overtime = inPlay(rebuild('ncaaf')).filter(game => game.period === 7);
		expect(overtime.find(game => /pass attempt failed/.test(game.lastPlay ?? ''))).toMatchObject({ homeTeam: { score: 16 }, awayTeam: { score: 16 } });
		expect(overtime.find(game => game.lastPlayType === 'Two Point Pass')).toMatchObject({ homeTeam: { score: 18 }, awayTeam: { score: 16 } });
	});

	it('does not let a timeout give away a touchdown that comes after it', () => {
		const touchdown = { scoringType: { name: 'touchdown' }, pointAfterAttempt: { value: 1 } };
		const frames = rebuildGame(finalGame('nfl', 'football', 7, 0, 4), nflGame([
			play(6000, 4, '2:00', 'Timeout', [7, 0]),
			play(6180, 4, '1:53', 'Rushing Touchdown', [7, 0], { text: 'Smith runs in, TOUCHDOWN. Extra point is GOOD', more: { scoringPlay: true, ...touchdown } }),
			play(6240, 4, '1:54', 'Kickoff', [7, 0]), play(6400, 4, '1:54', 'Rush', [7, 0]), play(6500, 4, '0:00', 'End of Game', [7, 0]),
		]))!;
		expect(frames.filter(frame => secondsIn(frame) < 6180).map(frame => scoreOf(frame.game))).not.toContainEqual([7, 0]);
	});

	it('ignores a play corrected later that kept the time and score of the correction', () => {
		const frames = rebuildGame(finalGame('nfl', 'football', 3, 0, 4), nflGame([
			play(5450, 4, '15:00', 'Rush', [0, 0]), play(5500, 4, '14:20', 'Rush', [0, 0]),
			play(6900, 4, '14:00', 'Rush', [3, 0]),
			...[5600, 5700, 5800, 5900].map((at, index) => play(at, 4, `1${3 - index}:00`, 'Rush', [0, 0])),
			play(6800, 4, '1:00', 'Field Goal Good', [3, 0], { more: { scoringPlay: true, scoringType: { name: 'field-goal' } } }),
			play(6950, 4, '0:00', 'End of Game', [3, 0]),
		]))!;
		expect(frames.find(frame => frame.game.homeTeam.score === 3)).toMatchObject({ at: start + 6812_000, game: { clockSeconds: 60 } });
	});
});

describe('basketball', () => {
	it('reads the clock, tenths, possession and win chance the way the live scoreboard does', () => {
		const games = inPlay(rebuild('nba'));
		expect(games[0]!.clockSeconds).toBe(720);
		expect(games.some(game => game.clockTenths !== undefined && game.clockSeconds < 60)).toBe(true);
		expect(games.some(game => game.possessionSide === 'home')).toBe(true);
		expect(games.at(-1)!.homeWinProbability).toBeGreaterThan(0.9);
	});

	it('stays on a break between periods, and not after the last one', () => {
		const breaks = inPlay(rebuild('ncaab')).filter(game => game.intermission);
		expect(breaks.map(game => game.period)).toEqual([1, 2]);
		expect(breaks.every(game => game.clockSeconds === 0)).toBe(true);
	});

	it('does not let a substitution give away a free throw that comes after it', () => {
		const frames = rebuildGame(finalGame('ncaab', 'basketball', 2, 0, 2), collegeHoops([
			play(3400, 2, '10:00', 'PersonalFoul', [0, 0]), play(3410, 2, '10:00', 'Substitution', [1, 0]), play(3411, 2, '10:00', 'Substitution', [1, 0]),
			play(3440, 2, '10:00', 'MadeFreeThrow', [1, 0], { scores: 1 }), play(3460, 2, '10:00', 'MadeFreeThrow', [2, 0], { scores: 1 }),
			play(4600, 2, '0:00', 'End Game', [2, 0]),
		]))!;
		expect(secondsIn(frames.find(frame => frame.game.homeTeam.score === 1)!)).toBe(3440);
	});

	it('takes a basket back when a review overturns it', () => {
		const frames = rebuildGame(finalGame('ncaab', 'basketball', 0, 3, 2), collegeHoops([
			play(3400, 2, '10:00', 'JumpShot', [2, 0], { scores: 2 }), play(3460, 2, '10:00', 'Review', [0, 0]),
			play(3500, 2, '9:30', 'JumpShot', [0, 3], { scores: 3 }), play(4600, 2, '0:00', 'End Game', [0, 3]),
		]))!;
		expect(frames.filter(frame => secondsIn(frame) >= 3400 && secondsIn(frame) <= 3500).map(frame => scoreOf(frame.game))).toEqual([[2, 0], [0, 0], [0, 3]]);
	});

	it('keeps one frame, the latest state, when plays share a time', () => {
		const frames = rebuildGame(finalGame('ncaab', 'basketball', 2, 0, 2), collegeHoops([
			play(3400, 2, '10:00', 'MadeFreeThrow', [1, 0], { scores: 1 }), play(3400, 2, '10:00', 'MadeFreeThrow', [2, 0], { scores: 1 }),
			play(4600, 2, '0:00', 'End Game', [2, 0]),
		]))!;
		expect(frames.filter(frame => secondsIn(frame) === 3400).map(frame => scoreOf(frame.game))).toEqual([[2, 0]]);
	});
});

describe('hockey', () => {
	it('turns the elapsed play clock into time left', () => {
		const games = inPlay(rebuild('nhl'));
		expect(games[0]!.clockSeconds).toBe(1200);
		expect(games[1]!.clockSeconds).toBe(1166);
	});

	it('leaves the score level through a shootout, whose plays all carry the finished tally', () => {
		const shootout = inPlay(rebuild('nhl')).filter(game => game.period === 5);
		expect(shootout.length).toBeGreaterThan(5);
		expect(shootout.every(game => game.homeTeam.score === 3 && game.awayTeam.score === 3 && game.clockSeconds === 0 && !game.intermission)).toBe(true);
	});

	it('counts overtime down from 5:00 in the regular season and 20:00 in the playoffs', () => {
		const summary = hockeyGame([
			play(9000, 3, '20:00', 'Period End', [0, 0]), play(9100, 4, '0:00', 'Period Start', [0, 0]), play(9160, 4, '1:00', 'Shot', [0, 0]),
			play(9200, 4, '1:40', 'Goal', [1, 0], { scores: 1 }),
		]);
		const clockAt = (extra: Partial<Game>) => rebuildGame(finalGame('nhl', 'hockey', 1, 0, 4, extra), summary)!.find(frame => secondsIn(frame) === 9160)!.game.clockSeconds;
		expect(clockAt({})).toBe(240);
		expect(clockAt({ isPostseason: true })).toBe(1140);
	});
});

describe('baseball', () => {
	it('counts outs from results, not from pitches that already carry the end of the at-bat', () => {
		const firstBatter = inPlay(rebuild('mlb')).filter(game => game.atBat?.batter.name === 'Jackson Chourio' && game.period === 1);
		expect(firstBatter.map(game => game.bso!.outs)).toEqual([...firstBatter.slice(1).map(() => 0), 1]);
		expect(firstBatter[0]).toMatchObject({ topOfInning: true, clockSeconds: 0, atBat: { pitcher: { name: 'Griffin Jax' } } });
	});

	it('marks the middle and end of an inning as breaks with the bases empty', () => {
		const [middle, end] = inPlay(rebuild('mlb')).filter(game => game.inningBreak);
		const cleared = { bso: { balls: 0, strikes: 0, outs: 0 }, baseRunners: { first: false, second: false, third: false } };
		expect(middle).toMatchObject({ period: 1, topOfInning: false, ...cleared });
		expect(end).toMatchObject({ period: 1, inningEnded: true, ...cleared });
	});

	it('puts a run up only after the ball in play, and builds hits up to the real total', () => {
		const frames = rebuild('mlb');
		const games = inPlay(frames);
		const runs = games.filter((game, index) => index > 0 && scoreOf(game).join() !== scoreOf(games[index - 1]!).join());
		expect(runs.length).toBeGreaterThan(3);
		expect(runs.every(game => game.lastPlayType === 'Play Result')).toBe(true);
		expect(games[0]!.homeTeam.hits).toBe(0);
		expect(games.at(-1)!.homeTeam.hits).toBe(finalOf('mlb').homeTeam.hits);
	});

	it('takes this game back out of the playoff series', () => {
		expect(finalOf('mlb').series).toMatchObject({ homeWins: 1, awayWins: 3 });
		expect(inPlay(rebuild('mlb')).every(game => game.series?.homeWins === 0 && game.series.awayWins === 3)).toBe(true);
	});
});

describe('when there is not enough to rebuild from', () => {
	const final = finalOf('nba');
	const { summary } = fixtures.nba;
	const plays = summary.plays as Record<string, unknown>[];

	it.each<[string, Game, unknown]>([
		['the game is not over', { ...final, status: 'in' }, summary],
		['the league is not known to work', { ...final, league: 'wnba' }, summary],
		['the game was called off', { ...final, disruption: 'abandoned' }, summary],
		['the payload is not a summary', final, 'nope'],
		['there are no plays', final, {}],
		['the plays are malformed', final, { plays: [null, 4, { period: 'first' }] }],
		['the plays end on another score', { ...final, homeTeam: { ...final.homeTeam, score: 1 } }, summary],
		['the opening is missing', final, { ...summary, plays: plays.slice(40) }],
		['a whole period is missing', final, { ...summary, plays: plays.filter(row => (row.period as { number: number }).number !== 2) }],
		['most plays have no time', final, { ...summary, plays: plays.map((row, index) => (index % 3 ? { ...row, wallclock: undefined } : row)) }],
	])('returns null because %s', (_, game, payload) => {
		expect(rebuildGame(game, payload)).toBeNull();
	});

	it('gets by without the odd play that has no time', () => {
		const patchy = { ...summary, plays: plays.map((row, index) => (index === 20 ? { ...row, wallclock: undefined } : row)) };
		expect(scoreOf(inPlay(rebuildGame(final, patchy)!).at(-1)!)).toEqual(scoreOf(final));
	});
});
