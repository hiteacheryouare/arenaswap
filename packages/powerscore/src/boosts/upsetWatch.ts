import { upsetTableTunables, upsetTunables } from '../constants';
import { clamp } from '../math';
import { isDecided, isLive, isPostseason, leadOf, none, otherSide, teamOf } from './shared';
import { rankEquivalent, tableUnderdog } from './tableUnderdog';
import type { UnderdogLabel } from './tableUnderdog';
import type { BoostDefinition, Game, PregameLine, ReasonFragment, ScoringContext, Side, SignalInput, SportType } from '../types';

const marginSigma: Record<string, number> = { nfl: 13.5, ufl: 13.5, ncaaf: 16, nba: 12, wnba: 11, ncaab: 11, ncaaw: 12 };
const sportSigma: Partial<Record<SportType, number>> = { football: 13.5, basketball: 12 };

const sizeRange: Record<SportType, [number, number]> = {
	basketball: [0.38, 0.1],
	football: [0.38, 0.1],
	hockey: [0.42, 0.25],
	baseball: [0.38, 0.25],
	softball: [0.38, 0.25],
	soccer: [0.35, 0.15],
};

const lateProgress: Record<SportType, number> = { basketball: 0.75, football: 0.75, hockey: 0.667, soccer: 0.667, baseball: 0.667, softball: 0.571 };

const impliedProbability = (moneyline: number): number => (moneyline < 0 ? -moneyline / (-moneyline + 100) : 100 / (moneyline + 100));

const normalCdf = (x: number): number => {
	const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
	const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(x * x) / 2);
	return x >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
};

export const underdogProbability = (line: PregameLine, sportType: SportType, league: string): number | undefined => {
	if (line.favoriteMoneyline !== undefined && line.underdogMoneyline !== undefined) {
		const favorite = impliedProbability(line.favoriteMoneyline);
		const underdog = impliedProbability(line.underdogMoneyline);
		if (line.drawMoneyline !== undefined) {
			const draw = impliedProbability(line.drawMoneyline);
			const total = favorite + underdog + draw;
			return underdog / total + 0.5 * (draw / total);
		}
		return underdog / (underdog + favorite);
	}
	const sigma = marginSigma[league] ?? sportSigma[sportType];
	if (line.spread !== undefined && line.spread > 0 && sigma !== undefined) return normalCdf(-line.spread / sigma);
	return undefined;
};

const underdogWinChance = (line: PregameLine, p: number): number => {
	if (line.drawMoneyline === undefined || line.favoriteMoneyline === undefined || line.underdogMoneyline === undefined) return p;
	const underdog = impliedProbability(line.underdogMoneyline);
	return underdog / (underdog + impliedProbability(line.favoriteMoneyline) + impliedProbability(line.drawMoneyline));
};

interface UnderdogSource {
	underdog: Side;
	p: number;
	detail: (underdogLead: number) => ReasonFragment;
}

const stateKey = (prefix: string, underdogLead: number): string => (
	`${prefix}${underdogLead > 0 ? 'Leading' : underdogLead === 0 ? 'Level' : 'Close'}`
);

const fromLine = (game: Game<string>, line: PregameLine, sportType: SportType): UnderdogSource | undefined => {
	const p = underdogProbability(line, sportType, game.league);
	if (p === undefined) return undefined;
	const underdog = otherSide(line.favorite);
	const team = teamOf(game, underdog).abbreviation ?? '?';
	const chance = Math.round(100 * underdogWinChance(line, p));
	return {
		underdog,
		p,
		detail: underdogLead => ({
			key: stateKey('underdog', underdogLead),
			params: { team, chance, ...(underdogLead === 0 ? {} : { margin: Math.abs(underdogLead) }) },
		}),
	};
};

const labelParams = (prefix: string, label: UnderdogLabel): Record<string, string | number> => (
	label.value === undefined ? { [`${prefix}Label`]: label.kind } : { [`${prefix}Label`]: label.kind, [`${prefix}Value`]: label.value }
);

const tableDetail = (game: Game<string>, underdog: Side, labels: Record<Side, UnderdogLabel>, underdogLead: number): ReasonFragment => ({
	key: stateKey('tableUnderdog', underdogLead),
	params: {
		team: teamOf(game, underdog).abbreviation ?? '?',
		other: teamOf(game, otherSide(underdog)).abbreviation ?? '?',
		...(underdogLead === 0 ? {} : { margin: Math.abs(underdogLead) }),
		...labelParams('team', labels[underdog]),
		...labelParams('other', labels[otherSide(underdog)]),
	},
});

const fromTable = (game: Game<string>, standings: ScoringContext['standings']): UnderdogSource | undefined => {
	const table = tableUnderdog(game, standings);
	if (!table) return undefined;
	const underdog = otherSide(table.favorite);
	return { underdog, p: table.p, detail: underdogLead => tableDetail(game, underdog, table.labels, underdogLead) };
};

const upsetParts = (input: Pick<SignalInput, 'game' | 'context' | 'sport' | 'progress' | 'league' | 'margin'>) => {
	const { game, context, sport, progress } = input;
	if (!isLive(game) || isDecided({ game, sport, league: input.league, margin: input.margin })) return undefined;
	const sportType = sport.id;
	const source = (context.pregameLine ? fromLine(game, context.pregameLine, sportType) : undefined) ?? fromTable(game, context.standings);
	if (!source) return undefined;
	const [zero, full] = sizeRange[sportType];
	const size = clamp((zero - source.p) / (zero - full), 0, 1);
	const phase = progress < 0.5 ? 0 : progress < lateProgress[sportType] ? 0.5 : 1;
	const underdogLead = leadOf(game, source.underdog);
	return { size, phase, underdogLead, sport, detail: source.detail(underdogLead) };
};

const courtStormPoints = ({ game, progress, sport, league, margin }: Pick<SignalInput, 'game' | 'progress' | 'sport' | 'league' | 'margin'>): number => {
	const { points, visitorRankAtMost, rankGapAtLeast } = upsetTableTunables.courtStorm;
	const visitor = game.awayTeam.rank;
	if (upsetTableTunables.perRankStep[game.league] === undefined || game.neutralSite || isPostseason(game)) return 0;
	if (visitor === undefined || visitor > visitorRankAtMost || progress < lateProgress[sport.id]) return 0;
	if (rankEquivalent(game.homeTeam) - visitor < rankGapAtLeast || leadOf(game, 'home') <= 0) return 0;
	if (!isLive(game) || isDecided({ game, sport, league, margin })) return 0;
	return points;
};

const courtStormDetail = (game: Game<string>): ReasonFragment => {
	const home = game.homeTeam.rank;
	const homeLabel: UnderdogLabel = home !== undefined && home <= upsetTableTunables.pollSize ? { kind: 'ranked', value: home } : { kind: 'unranked' };
	return tableDetail(game, 'home', { home: homeLabel, away: { kind: 'ranked', value: game.awayTeam.rank! } }, leadOf(game, 'home'));
};

export const upsetWatchBoost: BoostDefinition = {
	id: 'upsetWatch',
	bucket: 'context',
	compute: input => {
		const parts = upsetParts(input);
		const storm = courtStormPoints(input);
		if (!parts) return storm > 0 ? { points: storm, details: [courtStormDetail(input.game)] } : none;
		const { size, phase, underdogLead, sport } = parts;
		const oneScore = input.game.sportType === 'football' ? (input.game.league === 'ufl' ? 9 : 8) : sport.closenessMargins[0];
		const state = underdogLead > 0 ? 1 : underdogLead === 0 ? (input.game.sportType === 'soccer' ? 0.7 : 0.8) : -underdogLead <= oneScore ? 0.5 : 0;
		const base = Math.round(upsetTunables.max * size * phase * state);
		const points = base + storm;
		if (points <= 0) return none;
		return { points, details: [base > 0 ? parts.detail : courtStormDetail(input.game)] };
	},
};

export const upsetRoutBoost: BoostDefinition = {
	id: 'upsetRout',
	compute: input => {
		const parts = upsetParts(input);
		if (!parts || parts.underdogLead <= parts.sport.closenessMargins[2]) return none;
		const points = Math.round(upsetTunables.max * parts.size * parts.phase);
		return points > 0 ? { points, details: [parts.detail] } : none;
	},
};
