import { buildCatchUp, countLeadChanges, playsSince } from '../src/catchUp';
import type { Game, ScoringPlay, ScoringPlayKind } from '../src/types';

const game = (sportType: Game['sportType'], home: number, away: number, league: Game['league'] = 'nfl'): Pick<Game, 'id' | 'league' | 'sportType' | 'homeTeam' | 'awayTeam'> => ({
	id: 'buf-kc',
	league,
	sportType,
	homeTeam: { id: 'buf', name: 'Bills', abbreviation: 'BUF', score: home },
	awayTeam: { id: 'kc', name: 'Chiefs', abbreviation: 'KC', score: away },
});

const play = (teamId: string, homeScore: number, awayScore: number, kind: ScoringPlayKind = 'touchdown'): ScoringPlay => ({
	teamId, homeScore, awayScore, kind,
});

const shootout = [
	play('buf', 7, 0),
	play('kc', 7, 3, 'fieldGoal'),
	play('kc', 7, 10),
	play('buf', 10, 10, 'fieldGoal'),
	play('buf', 17, 10),
	play('kc', 17, 13, 'fieldGoal'),
	play('kc', 17, 16, 'fieldGoal'),
	play('kc', 17, 23),
];

describe('since you left', () => {
	it('stays quiet for a game where nothing was scored while you were away', () => {
		expect(buildCatchUp(game('football', 7, 3), { home: 7, away: 3 }, shootout)).toBeUndefined();
	});

	it('lists only the plays after the score you left at', () => {
		expect(playsSince(shootout, { home: 7, away: 3 }, { home: 10, away: 10 })).toEqual([shootout[2], shootout[3]]);
	});

	it('leaves out plays your stream has not reached yet', () => {
		const catchUp = buildCatchUp(game('football', 10, 10), { home: 7, away: 3 }, shootout);
		expect(catchUp?.plays.map(({ homeScore, awayScore }) => [homeScore, awayScore])).toEqual([[7, 10], [10, 10]]);
		expect(catchUp?.more).toBe(0);
	});

	it('keeps the swings when there are too many plays, then shows them oldest first', () => {
		const catchUp = buildCatchUp(game('football', 17, 23), { home: 7, away: 0 }, shootout);
		expect(catchUp?.plays.map(({ homeScore, awayScore }) => `${homeScore}-${awayScore}`)).toEqual(['7-10', '17-10', '17-23']);
		expect(catchUp?.plays.every(scored => scored.swing)).toBe(true);
		expect(catchUp?.more).toBe(4);
	});

	it('picks bigger plays over smaller ones once the swings run out, then the latest', () => {
		const plays = [play('buf', 3, 0, 'fieldGoal'), play('buf', 10, 0), play('buf', 13, 0, 'fieldGoal'), play('buf', 16, 0, 'fieldGoal'), play('buf', 23, 0)];
		const catchUp = buildCatchUp(game('football', 23, 0), { home: 0, away: 0 }, plays);
		expect(catchUp?.plays.map(({ homeScore, points }) => [homeScore, points])).toEqual([[3, 3], [10, 7], [23, 7]]);
		expect(catchUp?.plays[0]?.swing).toBe(true);
		expect(catchUp?.more).toBe(2);
	});

	it('falls back to the score change when the play list has not caught up', () => {
		const catchUp = buildCatchUp(game('football', 24, 23), { home: 17, away: 16 }, shootout);
		expect(catchUp).toEqual({ gameId: 'buf-kc', from: { home: 17, away: 16 }, to: { home: 24, away: 23 }, plays: [], more: 0 });
	});

	it('falls back to the score change with no play list at all', () => {
		expect(buildCatchUp(game('hockey', 2, 1), { home: 1, away: 1 }, undefined)?.plays).toEqual([]);
	});

	it.each<[string, ScoringPlayKind, number]>([['extra point', 'touchdown', 7], ['two-point try', 'pickSix', 8]])('does not call the %s after a touchdown you saw another touchdown', (_try, kind, home) => {
		const left = { home: 6, away: 0 };
		expect(buildCatchUp(game('football', home, 0), left, [play('buf', home, 0, kind)])).toEqual({ gameId: 'buf-kc', from: left, to: { home, away: 0 }, plays: [], more: 0 });

		const later = buildCatchUp(game('football', home + 3, 0), left, [play('buf', home, 0, kind), play('buf', home + 3, 0, 'fieldGoal')]);
		expect(later?.plays.map(scored => scored.kind)).toEqual(['fieldGoal']);
		expect(later?.more).toBe(0);
	});

	it('gives basketball the tally and its lead changes, never single baskets', () => {
		const baskets = [play('buf', 52, 50, 'basket'), play('kc', 52, 53, 'basket'), play('kc', 52, 55, 'basket'), play('buf', 55, 55, 'basket'), play('buf', 57, 55, 'basket')];
		const catchUp = buildCatchUp(game('basketball', 57, 55, 'nba'), { home: 50, away: 50 }, baskets);
		expect(catchUp).toEqual({ gameId: 'buf-kc', from: { home: 50, away: 50 }, to: { home: 57, away: 55 }, plays: [], more: 0, leadChanges: 2 });
	});

	it('counts a lead regained after a tie as a change, and a go-ahead from a tie as none', () => {
		const from = { home: 10, away: 8 };
		expect(countLeadChanges([play('kc', 10, 10), play('kc', 10, 12)], from)).toBe(1);
		expect(countLeadChanges([play('kc', 10, 10), play('buf', 12, 10)], from)).toBe(0);
		expect(countLeadChanges([play('buf', 2, 0)], { home: 0, away: 0 })).toBe(0);
	});

	it('leaves basketball lead changes out when the plays have not caught up', () => {
		expect(buildCatchUp(game('basketball', 60, 55, 'nba'), { home: 50, away: 50 }, [])?.leadChanges).toBeUndefined();
	});

	it('names a big basketball run when the lead never changed hands', () => {
		const baskets = [play('buf', 52, 50, 'basket'), play('kc', 52, 52, 'basket'), ...[55, 57, 60, 62, 64, 66].map(home => play('buf', home, 52, 'basket')), play('kc', 66, 54, 'basket')];
		const catchUp = buildCatchUp(game('basketball', 66, 54, 'nba'), { home: 50, away: 50 }, baskets);
		expect(catchUp?.leadChanges).toBeUndefined();
		expect(catchUp?.run).toEqual({ teamId: 'buf', points: 14 });
	});

	it('names no run below the league threshold, and none beside lead changes', () => {
		const tenNothing = [play('buf', 60, 50, 'basket')];
		expect(buildCatchUp(game('basketball', 60, 50, 'nba'), { home: 50, away: 50 }, tenNothing)?.run).toBeUndefined();
		expect(buildCatchUp(game('basketball', 60, 50, 'ncaab'), { home: 50, away: 50 }, tenNothing)?.run).toEqual({ teamId: 'buf', points: 10 });
		const flipped = [play('kc', 50, 52, 'basket'), play('buf', 62, 52, 'basket')];
		const catchUp = buildCatchUp(game('basketball', 62, 52, 'ncaab'), { home: 50, away: 50 }, flipped);
		expect(catchUp).toMatchObject({ leadChanges: 1 });
		expect(catchUp?.run).toBeUndefined();
	});
});
