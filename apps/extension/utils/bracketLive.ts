import type { Game } from '@arenaswap/core/types';
import type { Bracket, BracketMatchup, BracketSlot } from '@arenaswap/sideline';

export type bracketLiveGame = Pick<Game, 'id' | 'status' | 'startTime' | 'homeTeam' | 'awayTeam' | 'disruption' | 'forfeitWinnerId'>;

const winnerOf = ({ status, homeTeam: home, awayTeam: away, forfeitWinnerId }: bracketLiveGame): string | undefined => {
	if (status !== 'post') return undefined;
	if (forfeitWinnerId) return forfeitWinnerId;
	if (home.score !== away.score) return home.score > away.score ? home.id : away.id;
	const homeShootout = home.shootoutScore;
	const awayShootout = away.shootoutScore;
	if (homeShootout === undefined || awayShootout === undefined || homeShootout === awayShootout) return undefined;
	return homeShootout > awayShootout ? home.id : away.id;
};

const liveSlot = (slot: BracketSlot, game: bracketLiveGame, winner: string | undefined): BracketSlot => {
	if (slot.kind !== 'team') return slot;
	const team = [game.homeTeam, game.awayTeam].find(candidate => candidate.id === slot.team.id);
	if (!team) return slot;
	const outcome = game.status !== 'post' ? undefined : winner ? (winner === team.id ? 'won' : 'lost') : slot.outcome;
	return {
		kind: 'team',
		team: slot.team,
		...(game.status === 'pre' ? {} : { score: team.score }),
		...(outcome ? { outcome } : {}),
	};
};

const liveMatchup = (matchup: BracketMatchup, gamesById: ReadonlyMap<string, bracketLiveGame>): BracketMatchup => {
	if (matchup.series) return matchup;
	const game = matchup.gameIds.toReversed().map(id => gamesById.get(id)).find(candidate => candidate !== undefined);
	if (!game || (game.disruption && game.disruption !== 'forfeit')) return matchup;
	const winner = winnerOf(game);
	return {
		...matchup,
		status: game.status,
		...(game.startTime ? { startTime: game.startTime } : {}),
		slots: [liveSlot(matchup.slots[0], game, winner), liveSlot(matchup.slots[1], game, winner)],
	};
};

export const withLiveGames = (bracket: Bracket, games: readonly bracketLiveGame[]): Bracket => {
	const gamesById = new Map(games.map(game => [game.id, game]));
	if (!bracket.sections.some(section => section.rounds.some(round => round.matchups.some(matchup => matchup.gameIds.some(id => gamesById.has(id)))))) return bracket;
	return {
		...bracket,
		sections: bracket.sections.map(section => ({
			...section,
			rounds: section.rounds.map(round => ({
				...round,
				matchups: round.matchups.map(matchup => liveMatchup(matchup, gamesById)),
			})),
		})),
	};
};
