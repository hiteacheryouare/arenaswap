import { toLiveScore } from '@arenaswap/core';
import type { Game, LiveScore } from '@arenaswap/core/types';
import type { ScoreOptions } from 'powerscore';
import { walkthroughMainGame } from './walkthroughMainGame';
import { walkthroughRivalGame } from './walkthroughRivalGame';
import { isScoreChange, scoringGameAt, scoreReplayAt, type ReplayScript, type ReplayTeam } from './walkthroughReplayScorer';

export interface demoState {
	game: Game;
	result: LiveScore;
}

export interface demoTab {
	value: string;
	title: string;
}

export const tabAssignFrame = 11;
export const detailFrame = 14;
export const fullScreenFrame = 20;
export const rivalFrameForSwitch = 5;

export const demoTabs: readonly demoTab[] = [
	{ value: 'spurs', title: 'Spurs at Nuggets - Live' },
	{ value: 'knicks', title: 'Knicks at Hawks - Live' },
	{ value: 'pregame', title: 'Pregame Show - Live Stream' },
];

export const demoFavoriteTeams = [walkthroughMainGame.away, walkthroughMainGame.home] as const;

const teamOf = (team: ReplayTeam, score: number) => ({
	id: team.id,
	name: team.name,
	abbreviation: team.abbreviation,
	score,
	logo: team.logo,
	color: team.color,
	alternateColor: team.alternateColor,
});

const frameTimes = (script: ReplayScript): number[] => (
	script.events
		.filter((_, i) => i >= script.firstFrame && i <= script.lastFrame && isScoreChange(script.events, i))
		.map(([wallMs]) => wallMs)
);

const stateAt = (script: ReplayScript, frame: number, options: ScoreOptions): demoState => {
	const times = frameTimes(script);
	const wallMs = times[Math.min(frame, times.length - 1)]!;
	const scoring = scoringGameAt(script, wallMs);
	return {
		game: {
			id: script.id,
			league: script.league as Game['league'],
			sportType: script.sportType,
			status: 'in',
			period: scoring.period ?? 1,
			clockSeconds: scoring.clockSeconds ?? 0,
			venueName: script.venue,
			awayTeam: teamOf(script.away, scoring.awayTeam.score ?? 0),
			homeTeam: teamOf(script.home, scoring.homeTeam.score ?? 0),
		},
		result: toLiveScore(scoreReplayAt(script, wallMs, options)),
	};
};

export const mainGameState = (frame: number, gameBoost = 0): demoState => stateAt(walkthroughMainGame, frame, { gameBoost });

export const rivalGameState = (frame: number): demoState => stateAt(walkthroughRivalGame, frame, {});
