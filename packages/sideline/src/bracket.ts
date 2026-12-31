import type { Game } from '@arenaswap/core';

export type BracketKind = 'cfp' | 'ncaab' | 'ncaaw' | 'nfl' | 'nba' | 'nhl' | 'mlb';

export type BracketRoundKey =
	| 'firstRound'
	| 'secondRound'
	| 'sweet16'
	| 'elite8'
	| 'finalFour'
	| 'quarterfinal'
	| 'semifinal'
	| 'championship'
	| 'wildCard'
	| 'divisional'
	| 'conferenceSemifinal'
	| 'conferenceFinal'
	| 'divisionSeries'
	| 'championshipSeries'
	| 'final';

export interface BracketTeam {
	id: string;
	name: string;
	abbreviation: string;
	logo?: string;
	color?: string;
	alternateColor?: string;
	seed?: number;
}

export type BracketOutcome = 'won' | 'lost';

export type BracketSlot =
	| { kind: 'team'; team: BracketTeam; score?: number; seriesWins?: number; outcome?: BracketOutcome }
	| { kind: 'pending'; teams: [BracketTeam, BracketTeam] }
	| { kind: 'tbd' }
	| { kind: 'bye' };

export interface BracketSeriesGame {
	gameId: string;
	winnerTeamId?: string;
}

export interface BracketSeries {
	bestOf: number;
	games: BracketSeriesGame[];
}

export interface BracketMatchup {
	id: string;
	gameIds: string[];
	status: 'pre' | 'in' | 'post';
	startTime?: string;
	label?: string;
	slots: [BracketSlot, BracketSlot];
	series?: BracketSeries;
	feederGameIds?: string[];
}

export interface BracketRound {
	key: BracketRoundKey;
	matchups: BracketMatchup[];
}

export interface BracketSection {
	id: string;
	name?: string;
	rounds: BracketRound[];
}

export interface Bracket {
	kind: BracketKind;
	title: string;
	logo?: string;
	sections: BracketSection[];
}

export type BracketGame = Pick<Game, 'id' | 'league' | 'startTime' | 'isPostseason' | 'postseasonRound' | 'postseasonLabel' | 'collegeTitleRound' | 'collegeSeeded'>;

export { bracketKindOf } from './bracketKind';
export { fetchBracket } from './bracketFetch';
