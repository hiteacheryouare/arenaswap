import type { Game } from '@arenaswap/core/types';
import type { Bracket, BracketMatchup, BracketSlot, BracketTeam } from '@arenaswap/sideline';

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

const mapMatchups = (bracket: Bracket, change: (matchup: BracketMatchup) => BracketMatchup): Bracket => ({
	...bracket,
	sections: bracket.sections.map(section => ({
		...section,
		rounds: section.rounds.map(round => ({ ...round, matchups: round.matchups.map(change) })),
	})),
});

export const withLiveGames = (bracket: Bracket, games: readonly bracketLiveGame[]): Bracket => {
	const gamesById = new Map(games.map(game => [game.id, game]));
	if (!bracket.sections.some(section => section.rounds.some(round => round.matchups.some(matchup => matchup.gameIds.some(id => gamesById.has(id)))))) return bracket;
	return mapMatchups(bracket, matchup => liveMatchup(matchup, gamesById));
};

interface hiddenPairing {
	matchupId: string;
	startTime: string | undefined;
	teams: [BracketTeam, BracketTeam];
}

const withoutOutcome = (slot: BracketSlot): BracketSlot => (slot.kind === 'team' ? { kind: 'team', team: slot.team } : slot);

const withoutHiddenWinners = ({ series, ...matchup }: BracketMatchup, hiddenIds: ReadonlySet<string>): BracketMatchup => ({
	...matchup,
	slots: [withoutOutcome(matchup.slots[0]), withoutOutcome(matchup.slots[1])],
	...(series ? { series: { ...series, games: series.games.map(game => (hiddenIds.has(game.gameId) ? { gameId: game.gameId } : game)) } } : {}),
});

const isPlayedAfter = (matchup: BracketMatchup, { matchupId, startTime }: hiddenPairing): boolean => (
	matchup.id !== matchupId && (!startTime || !matchup.startTime || matchup.startTime > startTime)
);

// Quirk: A team turning up in a later round says it won the earlier one, so its slot goes back to
// naming both teams until the hidden result has been seen.
const withUnknownTeam = (slot: BracketSlot, matchup: BracketMatchup, pairings: readonly hiddenPairing[]): BracketSlot => {
	if (slot.kind !== 'team') return slot;
	const pairing = pairings.find(candidate => isPlayedAfter(matchup, candidate) && candidate.teams.some(team => team.id === slot.team.id));
	return pairing ? { kind: 'pending', teams: pairing.teams } : slot;
};

export const withHiddenGames = (bracket: Bracket, hiddenIds: ReadonlySet<string>): Bracket => {
	const isHidden = (matchup: BracketMatchup) => matchup.gameIds.some(id => hiddenIds.has(id));
	const hidden = bracket.sections.flatMap(section => section.rounds.flatMap(round => round.matchups.filter(isHidden)));
	if (hidden.length === 0) return bracket;
	const pairings = hidden.flatMap<hiddenPairing>(({ id, startTime, slots: [first, second] }) => (
		first.kind === 'team' && second.kind === 'team' ? [{ matchupId: id, startTime, teams: [first.team, second.team] }] : []
	));
	return mapMatchups(bracket, matchup => {
		const shown = isHidden(matchup) ? withoutHiddenWinners(matchup, hiddenIds) : matchup;
		return { ...shown, slots: [withUnknownTeam(shown.slots[0], shown, pairings), withUnknownTeam(shown.slots[1], shown, pairings)] };
	});
};
