import { hiddenResultsIn, noHiddenResults, withholdResults } from '../src/hiddenResults';
import { createFavoriteTeamKey } from '../src/leagues';
import type { Game, Team } from '../src/types';

const team = (id: string, score: number): Team => ({ id, name: `Team ${id}`, abbreviation: id.toUpperCase(), score, record: `${score}-0`, homeRecord: '9-9' });

const final: Game = {
	id: 'final', league: 'nba', sportType: 'basketball', status: 'post', period: 5, clockSeconds: 0,
	startTime: '2027-01-01T00:00:00Z', venueName: 'Arena', attendance: 19_000, finalPeriodSuffix: 'OT', wholeGameScore: 91,
	series: { kind: 'playoff', homeWins: 3, awayWins: 2, bestOf: 7 },
	lastPlay: 'AAA wins it at the buzzer',
	homeTeam: { ...team('aaa', 131), shootoutScore: 4 }, awayTeam: team('bbb', 130),
};
const nextGame: Game = { ...final, id: 'next', status: 'pre', period: 1, finalPeriodSuffix: undefined, lastPlay: undefined, awayTeam: team('ccc', 0) };
const unrelated: Game = { ...nextGame, id: 'unrelated', homeTeam: team('ddd', 0), awayTeam: team('eee', 0) };

const hidden = hiddenResultsIn([final, nextGame, unrelated], game => game.id === 'final');

describe('withholding a result', () => {
	test('names the hidden game and both of its teams', () => {
		expect(hidden).toEqual({ gameIds: ['final'], teamKeys: [createFavoriteTeamKey('nba', 'aaa'), createFavoriteTeamKey('nba', 'bbb')] });
	});

	test('keeps the matchup and the PowerScore, and nothing that hints at the winner', () => {
		const [shown] = withholdResults([final], hidden);
		expect(shown).toMatchObject({ id: 'final', status: 'post', venueName: 'Arena', wholeGameScore: 91, scoreHidden: true, period: 0 });
		expect(JSON.stringify(shown)).not.toMatch(/13[01]|OT|leads|buzzer|9-9|shootout|19000/);
	});

	test('takes the record and series off the next game a hidden team plays', () => {
		const [, shown] = withholdResults([final, nextGame], hidden);
		expect(shown!.scoreHidden).toBeUndefined();
		expect(shown).not.toHaveProperty('series');
		expect(shown!.homeTeam).not.toHaveProperty('record');
		expect(shown!.awayTeam).not.toHaveProperty('homeRecord');
	});

	test('leaves everyone else alone', () => {
		expect(withholdResults([unrelated], hidden)[0]).toBe(unrelated);
		expect(withholdResults([final], noHiddenResults)[0]).toBe(final);
	});
});
