import { createFavoriteTeamKey, defaultFavoriteTeamBonusPoints, defaultPostseasonBoostPoints } from '@arenaswap/core/constants';
import type { Game, Team } from '@arenaswap/core/types';
import { scoreGame, type Game as ScoringGame, type ScoreOptions, type ScoringContext } from 'powerscore';
import { recordedBoostStates, type RecordedState } from './walkthroughBoostRecordings';
import { walkthroughMainGame } from './walkthroughMainGame';
import { replayFrames, scoringContextAt, scoringGameAt, type ReplayTeam } from './walkthroughReplayScorer';

export const boostDemoIds = ['commercialBreak', 'volatility', 'favoriteBoost', 'gameBoost', 'scoringOpportunity', 'postseasonBoost'] as const;

export type boostDemoId = (typeof boostDemoIds)[number];

export interface DemoMoment {
	game: Game;
	total: number;
	favorites: ReadonlySet<string>;
}

export interface DemoCard {
	before: DemoMoment;
	after: DemoMoment;
}

export interface BoostDemo {
	id: boostDemoId;
	cards: DemoCard[];
}

interface DisplayTeam {
	id: string;
	name: string;
	logo: string;
	color: string;
	alternateColor: string;
}

export const demoGameBoost = 12;

const espnLogo = (path: string) => `https://a.espncdn.com/i/teamlogos/${path}.png`;

const displayTeams: Record<string, DisplayTeam> = {
	WSH: { id: '27', name: 'Washington Wizards', logo: espnLogo('nba/500/wsh'), color: '#002B5C', alternateColor: '#E31837' },
	MIA: { id: '14', name: 'Miami Heat', logo: espnLogo('nba/500/mia'), color: '#98002E', alternateColor: '#F9A01B' },
	TB: { id: '30', name: 'Tampa Bay Rays', logo: espnLogo('mlb/500/tb'), color: '#092C5C', alternateColor: '#8FBCE6' },
	TOR: { id: '14', name: 'Toronto Blue Jays', logo: espnLogo('mlb/500/tor'), color: '#134A8E', alternateColor: '#1D2D5C' },
	CLE: { id: '5', name: 'Cleveland Cavaliers', logo: espnLogo('nba/500/cle'), color: '#860038', alternateColor: '#FDBB30' },
	DET: { id: '8', name: 'Detroit Pistons', logo: espnLogo('nba/500/det'), color: '#C8102E', alternateColor: '#1D42BA' },
};

const replayTeam = ({ id, name, logo, color, alternateColor }: ReplayTeam): DisplayTeam => ({ id, name, logo, color, alternateColor });

const cardTeam = (side: ScoringGame<string>['awayTeam'], display: DisplayTeam): Team => ({
	...display,
	abbreviation: side.abbreviation ?? '',
	score: side.score,
});

const cardGame = (game: ScoringGame<string>, away: DisplayTeam, home: DisplayTeam, extra: Partial<Game> = {}): Game => ({
	id: `walkthrough-${game.id}`,
	league: game.league as Game['league'],
	sportType: game.sportType,
	status: 'in',
	period: game.period ?? 1,
	clockSeconds: game.clockSeconds ?? 0,
	...(game.topOfInning !== undefined ? { topOfInning: game.topOfInning } : {}),
	...(game.baseRunners ? { baseRunners: game.baseRunners } : {}),
	awayTeam: cardTeam(game.awayTeam, away),
	homeTeam: cardTeam(game.homeTeam, home),
	...extra,
});

const recordedContext = ({ game, history, winProbability }: RecordedState): ScoringContext => ({
	history: history.map(([timestamp, awayScore, homeScore]) => ({ gameId: game.id, timestamp, awayScore, homeScore })),
	onBreak: false,
	winProbability: winProbability.map(([progress, homeWinProbability]) => ({ progress, homeWinProbability })),
});

const noFavorites: ReadonlySet<string> = new Set();

const moment = (game: Game, total: number, favorites = noFavorites): DemoMoment => ({ game, total, favorites });

const at = (wallMs: number) => ({ game: scoringGameAt(walkthroughMainGame, wallMs), context: scoringContextAt(walkthroughMainGame, wallMs) });

const replayDemos = (): Pick<Record<boostDemoId, DemoCard[]>, 'commercialBreak' | 'favoriteBoost' | 'gameBoost'> & { swinging: DemoCard } => {
	const steps = replayFrames(walkthroughMainGame);
	const away = replayTeam(walkthroughMainGame.away);
	const home = replayTeam(walkthroughMainGame.home);

	const opening = at(steps[0]!.wallMs);
	const openingCard = cardGame(opening.game, away, home);
	const openingTotal = (options: ScoreOptions = {}) => scoreGame(opening.game, opening.context, options).total;

	const timeout = at(steps[8]!.wallMs + 26_000);
	const timeoutCard = cardGame(timeout.game, away, home);

	const late = at(steps[16]!.wallMs);
	const lateCard = cardGame(late.game, away, home);

	return {
		commercialBreak: [{
			before: moment(timeoutCard, scoreGame(timeout.game, { ...timeout.context, onBreak: false }).total),
			after: moment(timeoutCard, scoreGame(timeout.game, timeout.context).total),
		}],
		favoriteBoost: [{
			before: moment(openingCard, openingTotal()),
			after: moment(openingCard, openingTotal({ favoriteTeamCount: 1, favoriteBoostPoints: defaultFavoriteTeamBonusPoints }), new Set([createFavoriteTeamKey('nba', home.id)])),
		}],
		gameBoost: [{
			before: moment(openingCard, openingTotal()),
			after: moment(openingCard, openingTotal({ gameBoost: demoGameBoost })),
		}],
		swinging: {
			before: moment(lateCard, scoreGame(late.game, { ...late.context, winProbability: [] }).total),
			after: moment(lateCard, scoreGame(late.game, late.context).total),
		},
	};
};

const recordedCard = (state: RecordedState, before: ScoringGame<string>, extraAfter: Partial<Game> = {}, optionsAfter: ScoreOptions = {}, contextBefore: Partial<ScoringContext> = {}): DemoCard => {
	const context = recordedContext(state);
	const away = displayTeams[state.game.awayTeam.abbreviation ?? '']!;
	const home = displayTeams[state.game.homeTeam.abbreviation ?? '']!;
	return {
		before: moment(cardGame(before, away, home), scoreGame(before, { ...context, ...contextBefore }).total),
		after: moment(cardGame(state.game, away, home, extraAfter), scoreGame(state.game, context, optionsAfter).total),
	};
};

export const buildBoostDemos = (): BoostDemo[] => {
	const { wizardsAtHeat, raysAtBlueJays, cavaliersAtPistons } = recordedBoostStates;
	const replay = replayDemos();
	const cards: Record<boostDemoId, DemoCard[]> = {
		commercialBreak: replay.commercialBreak,
		volatility: [replay.swinging, recordedCard(wizardsAtHeat, wizardsAtHeat.game, {}, {}, { winProbability: [] })],
		favoriteBoost: replay.favoriteBoost,
		gameBoost: replay.gameBoost,
		scoringOpportunity: [recordedCard(raysAtBlueJays, { ...raysAtBlueJays.game, baseRunners: { first: false, second: false, third: false } })],
		postseasonBoost: [recordedCard(
			cavaliersAtPistons,
			{ ...cavaliersAtPistons.game, seasonType: 'regular', postseasonRound: undefined, series: undefined },
			{ postseasonLabel: 'East Semifinals - Game 5' },
			{ postseasonBoostPoints: defaultPostseasonBoostPoints },
		)],
	};
	return boostDemoIds.map(id => ({ id, cards: cards[id] }));
};
