import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Game } from '@arenaswap/core';
import { goalEventPlays, readScoringPlays } from '../src/scoringPlays';

const league = (sportType: Game['sportType'], id: Game['league']) => ({ sportType, league: id });

const summaries = JSON.parse(readFileSync(join(__dirname, 'fixtures/scoringPlays.json'), 'utf8')) as Record<'nba' | 'nhl' | 'mlb' | 'ncaaf', unknown>;

describe('scoring plays from a game summary', () => {
	it('reads football touchdowns with the extra point already on the board', () => {
		const plays = readScoringPlays(summaries.ncaaf, league('football', 'ncaaf'));
		expect(plays?.[0]).toEqual({ teamId: '24', homeScore: 7, awayScore: 0, kind: 'touchdown', period: 1, clock: '10:34' });
		expect(plays?.map(play => play.kind)).toEqual(['touchdown', 'touchdown', 'touchdown', 'touchdown', 'touchdown']);
	});

	it('names hockey scorers by surname and turns the elapsed play clock into time left', () => {
		const plays = readScoringPlays(summaries.nhl, league('hockey', 'nhl'));
		expect(plays?.map(play => play.scorer)).toEqual(['Bedard', 'Evans', 'Evans', 'Guhle', 'Matheson']);
		expect(plays?.[0]).toMatchObject({ teamId: '4', homeScore: 1, awayScore: 0, kind: 'goal', period: 1, clock: '15:37' });
	});

	it('counts hockey overtime down from 5:00 in the regular season and 20:00 in the playoffs', () => {
		const overtime = { plays: [{ scoringPlay: true, homeScore: 3, awayScore: 2, team: { id: '4' }, period: { number: 4, displayValue: 'OT' }, clock: { displayValue: '1:10' } }] };
		expect(readScoringPlays(overtime, league('hockey', 'nhl'))?.[0]?.clock).toBe('3:50');
		expect(readScoringPlays(overtime, { ...league('hockey', 'nhl'), isPostseason: true })?.[0]?.clock).toBe('18:50');
	});

	it('leaves out shootout rows, which carry the shootout tally instead of the score', () => {
		const summary = { plays: [
			{ scoringPlay: true, homeScore: 3, awayScore: 3, team: { id: '4' }, period: { number: 3 }, clock: { displayValue: '19:43' } },
			{ scoringPlay: true, homeScore: 1, awayScore: 0, team: { id: '4' }, period: { number: 5, displayValue: 'SO' }, clock: { displayValue: '0:00' } },
		] };
		expect(readScoringPlays(summary, league('hockey', 'nhl'))).toHaveLength(1);
	});

	it('gives baseball the half-inning instead of a clock, and merges one team\'s runs in a half-inning', () => {
		const plays = readScoringPlays(summaries.mlb, league('baseball', 'mlb'));
		expect(plays).toHaveLength(4);
		expect(plays?.[0]).toEqual({ teamId: '8', homeScore: 2, awayScore: 0, kind: 'runs', period: 1, topOfInning: false });
		expect(plays?.[1]).toMatchObject({ teamId: '30', topOfInning: true, period: 4 });
	});

	it('calls out a home run on its own, and folds one into a bigger rally', () => {
		const homer = { scoringPlay: true, homeScore: 2, awayScore: 0, team: { id: '8' }, alternativeType: { abbreviation: 'HR' }, period: { number: 3, type: 'Bottom' } };
		expect(readScoringPlays({ plays: [homer] }, league('softball', 'csoft'))?.[0]?.kind).toBe('homeRun');
		const single = { ...homer, homeScore: 3, alternativeType: { abbreviation: '1B' } };
		expect(readScoringPlays({ plays: [homer, single] }, league('baseball', 'cbase'))).toEqual([
			{ teamId: '8', homeScore: 3, awayScore: 0, kind: 'runs', period: 3, topOfInning: false },
		]);
	});

	it('skips pitches some feeds flag as scoring plays', () => {
		const run = { scoringPlay: true, homeScore: 1, awayScore: 0, team: { id: '8' }, period: { number: 1, type: 'Bottom' } };
		const pitch = { ...run, homeScore: 0 };
		expect(readScoringPlays({ plays: [run, pitch, run] }, league('baseball', 'olybb'))).toHaveLength(1);
	});

	it('reads every basket in basketball and skips plays that score nothing', () => {
		const plays = readScoringPlays(summaries.nba, league('basketball', 'nba'));
		expect(plays?.map(play => `${play.homeScore}-${play.awayScore}`)).toEqual(['0-2', '2-2', '2-3', '2-4', '2-5', '2-6', '5-6', '5-7', '7-7', '7-9', '9-9', '9-12', '11-12', '11-14']);
		expect(plays?.every(play => play.kind === 'basket' && play.scorer === undefined)).toBe(true);
	});

	it('tells a pick-six and a 2-point return apart from other scores', () => {
		const summary = { scoringPlays: [
			{ homeScore: 0, awayScore: 7, team: { id: '12' }, type: { text: 'Interception Return Touchdown' }, scoringType: { name: 'touchdown' }, period: { number: 2 }, clock: { displayValue: '3:12' } },
			{ homeScore: 2, awayScore: 7, team: { id: '2' }, type: { text: 'Defensive 2pt Conversion' }, scoringType: { name: 'defensive-two-point-conversion' }, period: { number: 2 }, clock: { displayValue: '1:40' } },
			{ homeScore: 8, awayScore: 7, team: { id: '2' }, type: { text: 'Rushing Touchdown' }, scoringType: { name: 'touchdown' }, period: { number: 5 }, clock: { displayValue: '0:00' } },
		] };
		const plays = readScoringPlays(summary, league('football', 'ncaaf'));
		expect(plays?.map(play => play.kind)).toEqual(['pickSix', 'conversion', 'touchdown']);
		expect(plays?.[2]?.clock).toBeUndefined();
	});

	it('reads nothing from a summary without plays', () => {
		expect(readScoringPlays({}, league('hockey', 'nhl'))).toBeUndefined();
		expect(readScoringPlays(null, league('football', 'nfl'))).toBeUndefined();
	});
});

describe('soccer goals as scoring plays', () => {
	const match = (goalEvents: Game['goalEvents']): Pick<Game, 'homeTeam' | 'awayTeam' | 'goalEvents'> => ({
		homeTeam: { id: '331', name: 'Brighton', abbreviation: 'BHA', score: 2 },
		awayTeam: { id: '384', name: 'Crystal Palace', abbreviation: 'CRY', score: 1 },
		goalEvents,
	});

	it('keeps a running score, crediting an own goal to the team it counts for', () => {
		const plays = goalEventPlays(match([
			{ teamId: '331', minute: 4, player: 'Canvot', ownGoal: true },
			{ teamId: '384', minute: 30, player: 'Mateta', penalty: true },
			{ teamId: '331', minute: 90, addedMinutes: 3, player: 'Welbeck' },
		]));
		expect(plays).toEqual([
			{ teamId: '331', homeScore: 1, awayScore: 0, kind: 'goal', minute: 4, scorer: 'Canvot', ownGoal: true },
			{ teamId: '384', homeScore: 1, awayScore: 1, kind: 'goal', minute: 30, scorer: 'Mateta', penalty: true },
			{ teamId: '331', homeScore: 2, awayScore: 1, kind: 'goal', minute: 90, addedMinutes: 3, scorer: 'Welbeck' },
		]);
	});

	it('has nothing to read before the first goal', () => {
		expect(goalEventPlays(match(undefined))).toEqual([]);
	});
});
