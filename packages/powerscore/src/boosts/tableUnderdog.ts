import { upsetTableTunables } from '../constants';
import type { Game, ScoringContext, Side, TeamStanding, TeamState } from '../types';

export type UnderdogLabelKind = 'seed' | 'ranked' | 'unranked' | 'place' | 'record' | 'conferenceRecord' | 'plain';

export interface UnderdogLabel {
	kind: UnderdogLabelKind;
	value?: number | string;
}

export interface TableUnderdog {
	favorite: Side;
	p: number;
	labels: Record<Side, UnderdogLabel>;
}

const logit = (rate: number): number => Math.log(rate / (1 - rate));

const sigmoid = (x: number): number => 1 / (1 + Math.exp(-x));

const homeEdge = (game: Game<string>): number => (game.neutralSite ? 0 : upsetTableTunables.homeEdge[game.league] ?? 0);

const isRanked = (team: TeamState): boolean => team.rank !== undefined && team.rank <= upsetTableTunables.pollSize;

export const rankEquivalent = (team: TeamState): number => {
	if (team.seed !== undefined) return 4 * team.seed - 2;
	return isRanked(team) ? team.rank! : upsetTableTunables.unrankedAs;
};

const rankLabel = (team: TeamState): UnderdogLabel => {
	if (team.seed !== undefined) return { kind: 'seed', value: team.seed };
	return isRanked(team) ? { kind: 'ranked', value: team.rank! } : { kind: 'unranked' };
};

const fromRanks = (game: Game<string>): { homeLogit: number; labels: Record<Side, UnderdogLabel> } | undefined => {
	const { homeTeam: home, awayTeam: away } = game;
	const seeded = home.seed !== undefined && away.seed !== undefined;
	const polled = home.seed === undefined && away.seed === undefined && (isRanked(home) || isRanked(away));
	const perStep = seeded ? upsetTableTunables.perSeedStep[game.league] : polled ? upsetTableTunables.perRankStep[game.league] : undefined;
	if (perStep === undefined) return undefined;
	const gap = rankEquivalent(away) - rankEquivalent(home);
	return { homeLogit: perStep * gap + homeEdge(game), labels: { home: rankLabel(home), away: rankLabel(away) } };
};

const shrunkRate = (standing: TeamStanding, priorGames: number): number => (standing.wins + priorGames / 2) / (standing.played + priorGames);

const recordLabel = (standing: TeamStanding): UnderdogLabel => {
	if (standing.record === undefined) return { kind: 'plain' };
	return { kind: standing.conference ? 'conferenceRecord' : 'record', value: standing.record };
};

const recordLabels = (home: TeamStanding, away: TeamStanding): Record<Side, UnderdogLabel> => {
	if (home.place !== undefined && away.place !== undefined && home.table === away.table) {
		return { home: { kind: 'place', value: home.place }, away: { kind: 'place', value: away.place } };
	}
	return { home: recordLabel(home), away: recordLabel(away) };
};

const fromRecords = (game: Game<string>, standings: ScoringContext['standings']): { homeLogit: number; labels: Record<Side, UnderdogLabel> } | undefined => {
	const priorGames = upsetTableTunables.priorGames[game.league];
	const minimum = upsetTableTunables.minimumPlayed[game.league];
	const home = standings?.home;
	const away = standings?.away;
	if (priorGames === undefined || minimum === undefined || !home || !away) return undefined;
	if (home.played < minimum || away.played < minimum) return undefined;
	if ((home.conference || away.conference) && (!home.conference || !away.conference || home.table !== away.table)) return undefined;
	const homeLogit = logit(shrunkRate(home, priorGames)) - logit(shrunkRate(away, priorGames)) + homeEdge(game);
	return { homeLogit, labels: recordLabels(home, away) };
};

export const tableUnderdog = (game: Game<string>, standings: ScoringContext['standings']): TableUnderdog | undefined => {
	const estimate = fromRanks(game) ?? fromRecords(game, standings);
	if (!estimate || estimate.homeLogit === 0) return undefined;
	return {
		favorite: estimate.homeLogit > 0 ? 'home' : 'away',
		p: sigmoid(-Math.abs(estimate.homeLogit)),
		labels: estimate.labels,
	};
};
