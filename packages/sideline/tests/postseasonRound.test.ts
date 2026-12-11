import {
	gradePostseason,
	reduceEventName,
	resolveRoundFromHeadline,
	resolveRoundFromSlug,
} from '../src/postseasonRound';
import type { LeagueId } from '@arenaswap/core';
import { postseasonBoostShare } from 'powerscore';
import corpus from './fixtures/espnPostseasonHeadlines.json';

interface CorpusRow {
	league: string;
	seasonType: number | null;
	seasonSlug: string | null;
	noteType: string | null;
	headline: string | null;
}

const rows = corpus as CorpusRow[];
const notes = (row: CorpusRow) => (row.headline ? [{ type: row.noteType ?? undefined, headline: row.headline }] : undefined);
const grade = (row: CorpusRow) => gradePostseason({
	league: row.league as LeagueId,
	seasonType: row.seasonType ?? undefined,
	seasonSlug: row.seasonSlug ?? undefined,
	notes: notes(row),
});

const resultNotePattern = /\b(advances?|win|wins|leads series|series tied|on aggregate|on penalties|on away goals|1st leg|2nd leg)\b/i;
const roundHeadlines = rows.filter(r => r.headline && !resultNotePattern.test(r.headline));

describe('reduceEventName', () => {
	test('never truncates: every word it prints is a whole word ESPN sent', () => {
		const offenders: string[] = [];
		for (const row of roundHeadlines) {
			const label = reduceEventName(row.headline!);
			if (!label) continue;
			if (/[.]{3}|…/.test(label)) {
				offenders.push(`ellipsis in ${JSON.stringify(label)}`);
				continue;
			}
			const sourceWords = new Set(row.headline!.toLowerCase().split(/[\s–-]+/).filter(Boolean));
			for (const word of label.toLowerCase().split(/[\s–-]+/)) {
				if (word && word !== '·' && !sourceWords.has(word)) {
					offenders.push(`${JSON.stringify(word)} not a whole word of ${JSON.stringify(row.headline)}`);
				}
			}
		}
		expect(offenders).toEqual([]);
	});

	test('never produces a label longer than the headline it came from', () => {
		for (const row of roundHeadlines) {
			const label = reduceEventName(row.headline!);
			if (label) expect(label.length).toBeLessThanOrEqual(row.headline!.length);
		}
	});

	test('two distinct headlines in one league never reduce to the same label', () => {
		const byLeague = new Map<string, Map<string, string[]>>();
		for (const row of roundHeadlines) {
			const label = reduceEventName(row.headline!);
			if (!label) continue;
			const forLeague = byLeague.get(row.league) ?? new Map<string, string[]>();
			forLeague.set(label, [...(forLeague.get(label) ?? []), row.headline!]);
			byLeague.set(row.league, forLeague);
		}

		const collisions: string[] = [];
		for (const [league, labels] of byLeague) {
			for (const [label, sources] of labels) {
				const distinct = new Set(sources.map(s => s.replace(/\s+/g, ' ')));
				if (distinct.size > 1) collisions.push(`${league} ${JSON.stringify(label)} <- ${JSON.stringify([...distinct])}`);
			}
		}
		expect(collisions).toEqual([]);
	});

	test('reduces real ESPN headlines', () => {
		const cases: [string, string][] = [
			["Bush's Boca Raton Bowl", "Bush's Boca Raton Bowl"],
			['Cheez-It Citrus Bowl', 'Cheez-It Citrus Bowl'],
			['College Football Playoff National Championship Presented by AT&T', 'National Championship Presented by AT&T'],
			['College Football Playoff Quarterfinal at the Rose Bowl Presented by Prudential', 'Quarterfinal · Rose Bowl Presented by Prudential'],
			['College Football Playoff Quarterfinal at the Goodyear Cotton Bowl Classic', 'Quarterfinal · Goodyear Cotton Bowl Classic'],
			["NCAA Men's Basketball Championship - East Region - Sweet 16", 'East Region · Sweet 16'],
			["NCAA Women's Basketball Championship - Regional 4 in Sacramento - 2nd Round", 'Regional 4 in Sacramento · 2nd Round'],
			['West 1st Round - Game 7', 'West 1st Round · Game 7'],
			['World Series - Game 7', 'World Series · Game 7'],
			["2024 Olympic Men's Basketball - Semifinal", 'Semifinal'],
			["Milano Cortina 2026 Men's Hockey - Gold Medal Game", 'Gold Medal Game'],
			['UFL Semifinals', 'Semifinals'],
			['WNBA Finals - Game 3', 'Finals · Game 3'],
			['2023 World Baseball Classic Championship', 'Championship'],
			['NIT - Championship', 'NIT · Championship'],
			['WBIT Championship Game', 'WBIT Championship Game'],
			["Women's NIT - Championship", "Women's NIT · Championship"],
			['College Basketball Crown - Semifinals', 'College Basketball Crown · Semifinals'],
			["NCAA Men's Hockey National Championship", 'National Championship'],
			["NCAA Men's Hockey Championship - Frozen Four", 'Frozen Four'],
			["NCAA Men's Hockey Championship - Albany Regional Final", 'Albany Regional Final'],
		];

		expect(Object.fromEntries(cases.map(([headline]) => [headline, reduceEventName(headline)]))).toEqual(Object.fromEntries(cases));
	});

	test('drops what is not a round', () => {
		const headlines = [
			'NCAA Baseball Championship - Atlanta Regional Rescheduled from 5/29',
			"NCAA Women's Ice Hockey Championship",
			undefined,
			'',
			'   ',
		];

		expect(headlines.map(headline => reduceEventName(headline))).toEqual(headlines.map(() => undefined));
	});
});

describe('resolveRoundFromHeadline', () => {
	test('grades every headline by distance from the final', () => {
		const cases: [string, number][] = [
			['Super Bowl LX', 0],
			['WNBA FINALS - Game 3', 0],
			['Stanley Cup Final - Game 6', 0],
			['World Series - Game 7', 0],
			['United Bowl', 0],
			['Gold Medal Game', 0],
			['National Championship', 0],
			['AFC Championship', 1],
			['AFC Championship Game', 1],
			['American League Championship Series', 1],
			['National League Division Series', 2],
			['Division Series', 2],
			['East Final - Game 5', 1],
			['ALCS - Game 3', 1],
			['Final Four', 1],
			['Frozen Four', 1],
			['Bronze Medal Game', 1],
			['Semifinal', 1],
			['AFC Divisional Playoffs', 2],
			['NLDS - Game 4', 2],
			['Elite 8', 2],
			['Quarterfinal', 2],
			['East 2nd Round - Game 3', 2],
			['West Semifinals - Game 1', 2],
			['Regional 1 in Albany - Elite 8', 2],
			['Albany Regional Final', 2],
			['AFC Wild Card Playoffs', 3],
			['ALWC - Game 2', 3],
			['Sweet 16', 3],
			['East Region - 2nd Round', 3],
			['Regional 4 in Sacramento - 2nd Round', 3],
			['First Four', 3],
			['East 1st Round - Game 1', 3],
			['Albany Regional Semifinal', 3],
			['Athens Regional', 3],
			['Big East Tournament - Final', 0],
			['West Coast Conference Tournament - Final', 0],
			['MVC Tournament - Final', 0],
		];

		expect(Object.fromEntries(cases.map(([headline]) => [headline, resolveRoundFromHeadline(headline)]))).toEqual(Object.fromEntries(cases));
		expect(resolveRoundFromHeadline('East Final - Game 3')).toBe(resolveRoundFromHeadline('East Final'));
		expect(resolveRoundFromHeadline("Bush's Boca Raton Bowl")).toBeUndefined();
		expect(resolveRoundFromHeadline('Pro Bowl Games')).toBeUndefined();
	});
});

describe('resolveRoundFromSlug', () => {
	test('grades every ESPN slug', () => {
		const cases: [string | undefined, number | undefined][] = [
			['final', 0],
			['mls-cup', 0],
			['gold-medal-match', 0],
			['clausura---finals', 0],
			['playoffs---championship', 0],
			['semifinals', 1],
			['semi-finals', 1],
			['3rd-place-match', 1],
			['bronze-medal-match', 1],
			['quarterfinals', 2],
			['round-of-16', 3],
			['round-of-32', 3],
			['knockout-round-playoffs', 3],
			['western-conference-playoffs---round-one', 3],
			['eastern-conference-playoffs---wild-card', 3],
			['western-conference-playoffs---final', 1],
			['eastern-conference-playoffs---semifinals', 2],
			['regular-season', undefined],
			['group-stage', undefined],
			['2025-26-english-premier-league', undefined],
			[undefined, undefined],
			['', undefined],
		];

		expect(cases.map(([slug]) => resolveRoundFromSlug(slug))).toEqual(cases.map(([, expected]) => expected));
	});
});

const g = (league: string, headline?: string, seasonType?: number, seasonSlug?: string) =>
	gradePostseason({
		league: league as LeagueId,
		seasonType,
		seasonSlug,
		notes: headline ? [{ type: 'event', headline }] : undefined,
	});

describe('gradePostseason', () => {
	test('non-playoff games keep their name and score nothing', () => {
		expect(g('nfl', 'Pro Bowl Games', 3)).toEqual({ label: 'Pro Bowl Games' });
		expect(g('ncaaf', "Bush's Boca Raton Bowl", 3)).toEqual({ label: "Bush's Boca Raton Bowl" });
		expect(g('ncaaf', 'Cheez-It Citrus Bowl', 3).round).toBeUndefined();
	});

	test('grades every College Football Playoff round', () => {
		expect(g('ncaaf', 'College Football Playoff First Round Game', 3).round).toBe(3);
		expect(g('ncaaf', 'College Football Playoff Quarterfinal at the Allstate Sugar Bowl', 3).round).toBe(2);
		expect(g('ncaaf', 'College Football Playoff Semifinal at the Chick-fil-A Peach Bowl', 3).round).toBe(1);
		expect(g('ncaaf', 'College Football Playoff National Championship Presented by AT&T', 3).round).toBe(0);
	});

	test('side tournaments: only the final scores, and the Women\'s NIT scores nothing', () => {
		expect(g('ncaab', 'NIT - Championship', 3).round).toBe(3);
		expect(g('ncaab', 'College Basketball Crown Championship Game', 3).round).toBe(3);
		expect(g('ncaaw', 'WBIT Championship Game', 3).round).toBe(3);
		expect(g('ncaab', 'NIT - Semifinal', 3).round).toBeUndefined();
		expect(g('ncaab', 'NIT - 1st Round', 3).round).toBeUndefined();
		expect(g('ncaaw', 'WBIT - Quarterfinal', 3).round).toBeUndefined();
		expect(g('ncaaw', "Women's NIT - Championship", 3).round).toBeUndefined();
		expect(g('ncaaw', "Women's NIT - Semifinal", 3).round).toBeUndefined();
	});

	test('the NCAA tournament outscores the secondary tournament beside it', () => {
		const ncaa = g('ncaab', "NCAA Men's Basketball Championship - National Championship", 3).round;
		const nit = g('ncaab', 'NIT - Championship', 3).round;
		expect(postseasonBoostShare(ncaa)).toBeGreaterThan(postseasonBoostShare(nit));
	});

	test('college baseball season types grade as distance', () => {
		const seasonTypes: [number, number][] = [[3, 3], [4, 2], [5, 1], [6, 0]];
		const graded = seasonTypes.map(([seasonType]) => [
			seasonType,
			g('cbase', "Men's College World Series - Double Elimination Round", seasonType).round,
			g('csoft', "Women's College World Series - Double Elimination Round", seasonType).round,
		]);

		expect(graded).toEqual(seasonTypes.map(([seasonType, expected]) => [seasonType, expected, expected]));
	});

	test('a soccer round comes from the slug, not from an aggregate result note', () => {
		expect(g('ucl', '2nd Leg - Arsenal advance 2-1 on aggregate', undefined, 'semifinals').round).toBe(1);
		expect(g('fifawc', 'Egypt advance 4-2 on penalties', undefined, 'round-of-32').round).toBe(3);
	});

	test('an unrecognized or missing round falls back to the bottom rung', () => {
		const graded = g('nba', 'Some Round Nobody Has Seen', 3);
		expect(graded.round).toBe(3);
		expect(graded.label).toBe('Some Round Nobody Has Seen');

		const noNote = g('nba', undefined, 3);
		expect(noNote.round).toBe(3);
		expect(noNote.label).toBeUndefined();
	});

	test('grading never throws on a malformed payload', () => {
		const bad: unknown[] = [
			{ league: 'nba', notes: undefined },
			{ league: 'nba', notes: [] },
			{ league: 'nba', notes: [{}] },
			{ league: 'nba', notes: [{ headline: '' }] },
			{ league: 'nba', notes: [{ type: 'event' }] },
			{ league: 'ncaaf', seasonType: Number.NaN },
			{ league: 'cbase', seasonType: 99 },
			{ league: 'nba', notes: [{ headline: '🏆'.repeat(400) }] },
		];
		for (const input of bad) {
			expect(() => gradePostseason(input as Parameters<typeof gradePostseason>[0])).not.toThrow();
		}
	});

	test('prefers a typed event note over an untyped one', () => {
		const graded = gradePostseason({
			league: 'nba' as LeagueId,
			seasonType: 3,
			notes: [{ headline: 'MIN leads series 1-0' }, { type: 'event', headline: 'NBA Finals - Game 7' }],
		});
		expect(graded.round).toBe(0);
		expect(graded.label).toBe('NBA Finals · Game 7');
	});
});

describe('postseasonBoostShare', () => {
	test('postseasonBoostShare climbs each rung and pays nothing for no round', () => {
		expect(postseasonBoostShare(0)).toBe(1);
		expect(postseasonBoostShare(1)).toBe(0.75);
		expect(postseasonBoostShare(2)).toBe(0.5);
		expect(postseasonBoostShare(3)).toBe(0.25);
		expect(postseasonBoostShare(undefined)).toBe(0);
		const shares = [3, 2, 1, 0].map(r => postseasonBoostShare(r as 0 | 1 | 2 | 3));
		for (let i = 1; i < shares.length; i++) expect(shares[i]).toBeGreaterThan(shares[i - 1]!);
	});
});

describe('the real ESPN corpus', () => {
	test('the real corpus is intact and every row grades', () => {
		expect(new Set(rows.map(r => r.league)).size).toBeGreaterThanOrEqual(26);
		expect(rows.length).toBeGreaterThan(700);
		for (const row of roundHeadlines) {
			const graded = grade(row);
			if (graded.round !== undefined) expect([0, 1, 2, 3]).toContain(graded.round);
		}
	});

	test('every league\'s real final grades as distance 0', () => {
		const finals: [string, string][] = [
			['nba', 'NBA Finals - Game 5'],
			['wnba', 'WNBA Finals - Game 4'],
			['ufl', 'United Bowl'],
			['ncaab', "NCAA Men's Basketball Championship - National Championship"],
			['ncaaw', "NCAA Women's Basketball Championship - National Championship"],
			['ncaamh', "NCAA Men's Hockey National Championship"],
			['olymih', "Milano Cortina 2026 Men's Hockey - Gold Medal Game"],
			['wbbc', '2023 World Baseball Classic Championship'],
		];
		const found = finals.map(([league, headline]) => rows.find(r => r.league === league && r.headline === headline));

		expect(found.filter(row => row === undefined)).toEqual([]);
		expect(Object.fromEntries(finals.map(([league], index) => [league, grade(found[index]!).round]))).toEqual(Object.fromEntries(finals.map(([league]) => [league, 0])));
	});
});
