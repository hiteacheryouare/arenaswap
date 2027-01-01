import type { Team } from '@arenaswap/core/types';
import type { Bracket, BracketMatchup, BracketSlot } from '@arenaswap/sideline';
import { withHiddenGames, withLiveGames, type bracketLiveGame } from '../utils/bracketLive';

const slot = (id: string, extra: Partial<Extract<BracketSlot, { kind: 'team' }>> = {}): BracketSlot => ({
	kind: 'team',
	team: { id, name: `Team ${id}`, abbreviation: id.toUpperCase() },
	...extra,
});

const side = (id: string, score: number, extra: Partial<Team> = {}): Team => ({ id, name: `Team ${id}`, abbreviation: id.toUpperCase(), score, ...extra });

const game = (id: string, status: bracketLiveGame['status'], away: Team, home: Team, extra: Partial<bracketLiveGame> = {}): bracketLiveGame => ({
	id,
	status,
	startTime: '2026-01-01T18:00:00Z',
	awayTeam: away,
	homeTeam: home,
	...extra,
});

const single = (id: string, slots: [BracketSlot, BracketSlot], extra: Partial<BracketMatchup> = {}): BracketMatchup => ({ id, gameIds: [id], status: 'pre', slots, ...extra });

const bracketOf = (...matchups: BracketMatchup[]): Bracket => ({
	kind: 'cfp',
	title: 'College Football Playoff',
	sections: [{ id: 'all', rounds: [{ key: 'quarterfinal', matchups }, { key: 'semifinal', matchups: [single('sf', [{ kind: 'tbd' }, { kind: 'tbd' }])] }] }],
});

const matchupOf = (bracket: Bracket, index = 0) => bracket.sections[0]!.rounds[0]!.matchups[index]!;

describe('live scores on an open bracket', () => {
	it('carries a game that went live after the bracket loaded', () => {
		const bracket = bracketOf(single('qf', [slot('mia'), slot('uta')]));
		const live = matchupOf(withLiveGames(bracket, [game('qf', 'in', side('mia', 24), side('uta', 21))]));
		expect(live.status).toBe('in');
		expect(live.slots).toEqual([slot('mia', { score: 24 }), slot('uta', { score: 21 })]);
	});

	it('marks the winner once the popup sees the final, even with the slots the other way round', () => {
		const bracket = bracketOf(single('qf', [slot('uta', { score: 14 }), slot('mia', { score: 17 })], { status: 'in' }));
		const final = matchupOf(withLiveGames(bracket, [game('qf', 'post', side('mia', 31), side('uta', 34))]));
		expect(final.status).toBe('post');
		expect(final.slots).toEqual([slot('uta', { score: 34, outcome: 'won' }), slot('mia', { score: 31, outcome: 'lost' })]);
	});

	it('settles a tie on the shootout, and a forfeit on the team awarded it', () => {
		const bracket = bracketOf(single('a', [slot('x'), slot('y')]), single('b', [slot('p'), slot('q')]));
		const result = withLiveGames(bracket, [
			game('a', 'post', side('x', 1, { shootoutScore: 3 }), side('y', 1, { shootoutScore: 4 })),
			game('b', 'post', side('p', 0), side('q', 0), { disruption: 'forfeit', forfeitWinnerId: 'p' }),
		]);
		expect(matchupOf(result, 0).slots.map(s => s.kind === 'team' && s.outcome)).toEqual(['lost', 'won']);
		expect(matchupOf(result, 1).slots.map(s => s.kind === 'team' && s.outcome)).toEqual(['won', 'lost']);
	});

	it('leaves postponed games, series, placeholders and unknown games as our sources sent them', () => {
		const postponed = single('pp', [slot('a', { score: 3 }), slot('b', { score: 1 })], { status: 'in' });
		const series = single('s', [slot('den', { seriesWins: 2 }), slot('min', { seriesWins: 3 })], { gameIds: ['s1', 's2'], series: { bestOf: 7, games: [] } });
		const pending = single('pend', [{ kind: 'tbd' }, slot('c')]);
		const bracket = bracketOf(postponed, series, pending);
		const result = withLiveGames(bracket, [
			game('pp', 'post', side('a', 0), side('b', 0), { disruption: 'postponed' }),
			game('s2', 'in', side('den', 50), side('min', 40)),
			game('pend', 'in', side('z', 7), side('c', 3)),
		]);
		expect(matchupOf(result, 0)).toBe(postponed);
		expect(matchupOf(result, 1)).toBe(series);
		expect(matchupOf(result, 2).slots).toEqual([{ kind: 'tbd' }, slot('c', { score: 3 })]);
		expect(withLiveGames(bracket, [game('elsewhere', 'in', side('a', 1), side('b', 0))])).toBe(bracket);
	});

	it('drops a score our sources had before kickoff and keeps a live start time', () => {
		const bracket = bracketOf(single('qf', [slot('mia', { score: 0 }), slot('uta', { score: 0 })], { startTime: '2026-01-01T17:00:00Z' }));
		const pre = matchupOf(withLiveGames(bracket, [game('qf', 'pre', side('mia', 0), side('uta', 0))]));
		expect(pre.slots).toEqual([slot('mia'), slot('uta')]);
		expect(pre.startTime).toBe('2026-01-01T18:00:00Z');
	});
});

describe('hidden results in a bracket', () => {
	const semifinal = (bracket: Bracket) => bracket.sections[0]!.rounds[1]!.matchups[0]!;
	const played = bracketOf(single('qf', [slot('mia', { score: 24, outcome: 'won' }), slot('uta', { score: 21, outcome: 'lost' })], { status: 'post', startTime: '2026-01-01T18:00:00Z' }));
	const advanced: Bracket = {
		...played,
		sections: [{ id: 'all', rounds: [played.sections[0]!.rounds[0]!, { key: 'semifinal', matchups: [single('sf', [slot('mia'), slot('osu')], { startTime: '2026-01-08T18:00:00Z' })] }] }],
	};

	it('takes off the score and the winner, and names both teams in the next round', () => {
		const shown = withHiddenGames(advanced, new Set(['qf']));
		expect(matchupOf(shown).slots).toEqual([slot('mia'), slot('uta')]);
		expect(semifinal(shown).slots).toEqual([{ kind: 'pending', teams: [expect.objectContaining({ id: 'mia' }), expect.objectContaining({ id: 'uta' })] }, slot('osu')]);
	});

	it('leaves the round before a hidden game alone', () => {
		const shown = withHiddenGames(advanced, new Set(['sf']));
		expect(matchupOf(shown)).toEqual(matchupOf(advanced));
	});

	it('drops only the hidden game from a series, along with the running count', () => {
		const series = { bestOf: 7, games: [{ gameId: 'g1', winnerTeamId: 'x' }, { gameId: 'g2', winnerTeamId: 'y' }] };
		const shown = matchupOf(withHiddenGames(bracketOf(single('s', [slot('x', { seriesWins: 1 }), slot('y', { seriesWins: 1 })], { gameIds: ['g1', 'g2'], series })), new Set(['g2'])));
		expect(shown.series!.games).toEqual([{ gameId: 'g1', winnerTeamId: 'x' }, { gameId: 'g2' }]);
		expect(shown.slots).toEqual([slot('x'), slot('y')]);
	});

	it('hands back the same bracket when nothing in it is hidden', () => {
		expect(withHiddenGames(advanced, new Set(['elsewhere']))).toBe(advanced);
	});
});
