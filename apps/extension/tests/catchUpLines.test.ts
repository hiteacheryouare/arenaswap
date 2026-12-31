import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CatchUp, CatchUpPlay, Game } from '@arenaswap/core/types';
import { catchUpLeaderId, catchUpPlayLine, catchUpScore, catchUpTallyLine, describeCatchUp } from '../utils/catchUpLines';

const en = JSON.parse(readFileSync(join(__dirname, '../locales/en.json'), 'utf8')) as Record<string, Record<string, unknown>>;

const english = (key: string, subsOrCount?: unknown, subs?: unknown) => {
	const [section, name] = key.split('.');
	const entry = en[section!]?.[name!];
	if (entry === undefined) throw new Error(`en.json has no ${key}`);
	const count = typeof subsOrCount === 'number' ? subsOrCount : undefined;
	const named = (typeof subsOrCount === 'object' ? subsOrCount : subs) as Record<string, unknown> | undefined;
	const message = typeof entry === 'string' ? entry : (entry as Record<string, string>)[count === 1 ? '1' : 'n']!.replace('$1', String(count));
	return message.replace(/\{(\w+)\}/g, (match, sub: string) => (named?.[sub] === undefined ? match : String(named[sub])));
};

const game = (league: Game['league'], sportType: Game['sportType'], home: number, away: number): Game => ({
	id: 'g',
	league,
	sportType,
	status: 'in',
	homeTeam: { id: 'h', name: 'Home', abbreviation: 'HOM', score: home },
	awayTeam: { id: 'a', name: 'Away', abbreviation: 'AWY', score: away },
});

const play = (over: Partial<CatchUpPlay>): CatchUpPlay => ({ teamId: 'h', homeScore: 7, awayScore: 0, kind: 'touchdown', points: 7, ...over });

const tally = (from: [number, number], to: [number, number], extra: Partial<CatchUp> = {}): CatchUp => ({
	gameId: 'g', from: { home: from[0], away: from[1] }, to: { home: to[0], away: to[1] }, plays: [], more: 0, ...extra,
});

describe('since you left, line by line', () => {
	test('football reads the team, the kind of score and the clock', () => {
		const nfl = game('nfl', 'football', 10, 13);
		expect(catchUpPlayLine(play({ teamId: 'a', kind: 'fieldGoal', period: 3, clock: '9:02' }), nfl, english)).toBe('AWY FG, Q3 9:02');
		expect(catchUpPlayLine(play({ kind: 'pickSix', period: 5, clock: '4:02' }), nfl, english)).toBe('HOM pick-six, OT 4:02');
		expect(catchUpPlayLine(play({ kind: 'safety', period: 5 }), game('ncaaf', 'football', 2, 0), english)).toBe('HOM safety, OT');
	});

	test('soccer names the scorer at the minute, marking own goals and penalties', () => {
		const epl = game('epl', 'soccer', 2, 1);
		expect(catchUpPlayLine(play({ kind: 'goal', scorer: 'Saka', minute: 66.2 }), epl, english)).toBe("HOM goal, Saka, 67'");
		expect(catchUpPlayLine(play({ kind: 'goal', scorer: 'Canvot', ownGoal: true, minute: 90, addedMinutes: 3 }), epl, english)).toBe("HOM goal, Canvot (OG), 90+3'");
		expect(catchUpPlayLine(play({ teamId: 'a', kind: 'goal', scorer: 'Mateta', penalty: true, minute: 30 }), epl, english)).toBe("AWY goal, Mateta (P), 30'");
	});

	test('baseball counts the runs in the half-inning and calls out a home run', () => {
		const mlb = game('mlb', 'baseball', 4, 1);
		expect(catchUpPlayLine(play({ kind: 'runs', points: 3, period: 7, topOfInning: false }), mlb, english)).toBe('HOM 3 runs, Bot 7');
		expect(catchUpPlayLine(play({ teamId: 'a', kind: 'homeRun', points: 1, period: 2, topOfInning: true }), mlb, english)).toBe('AWY solo HR, Top 2');
		expect(catchUpPlayLine(play({ kind: 'homeRun', points: 2, period: 9, topOfInning: false }), mlb, english)).toBe('HOM 2-run HR, Bot 9');
	});

	test('gives the score after each play in the order the hero shows the teams', () => {
		expect(catchUpScore({ homeScore: 13, awayScore: 10 }, game('nfl', 'football', 13, 10))).toBe('10–13');
		expect(catchUpScore({ homeScore: 2, awayScore: 1 }, game('epl', 'soccer', 2, 1))).toBe('2–1');
	});

	test('basketball gets the scoring since you left and its lead changes', () => {
		const nba = game('nba', 'basketball', 60, 56);
		expect(catchUpTallyLine(tally([50, 50], [60, 56], { leadChanges: 2 }), nba, english)).toBe('HOM 10–6 · 2 lead changes');
		expect(catchUpTallyLine(tally([50, 50], [60, 56], { run: { teamId: 'h', points: 8 } }), nba, english)).toBe('HOM 10–6 · HOM scored 8 straight');
		expect(catchUpLeaderId(tally([50, 50], [60, 56]), nba)).toBe('h');
	});

	test('leaves out a run the tally already shows, and names both teams in an even stretch', () => {
		const nba = game('nba', 'basketball', 64, 50);
		expect(catchUpTallyLine(tally([50, 50], [64, 50], { run: { teamId: 'h', points: 14 } }), nba, english)).toBe('HOM 14–0');
		expect(catchUpTallyLine(tally([50, 50], [60, 60]), game('nba', 'basketball', 60, 60), english)).toBe('AWY and HOM 10 each');
		expect(catchUpLeaderId(tally([50, 50], [60, 60]), nba)).toBeUndefined();
	});

	test('the notification strings the plays together, then how many more there were', () => {
		const nhl = game('nhl', 'hockey', 2, 2);
		const catchUp = tally([1, 1], [2, 2], {
			plays: [
				play({ teamId: 'a', homeScore: 1, awayScore: 2, kind: 'goal', scorer: 'Smith', period: 2, clock: '15:00', points: 1, swing: true }),
				play({ homeScore: 2, awayScore: 2, kind: 'goal', scorer: 'Jones', period: 3, clock: '18:50', points: 1, swing: true }),
			],
			more: 1,
		});
		expect(describeCatchUp(catchUp, nhl, english)).toBe('Since you left: AWY goal, Smith, P2 15:00 · HOM goal, Jones, P3 18:50 · +1 more.');
		expect(describeCatchUp(tally([1, 1], [3, 1]), nhl, english)).toBe('Since you left: HOM 2–0.');
	});
});
