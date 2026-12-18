import { scoreGame } from 'powerscore';
import type { Game, PowerScore, ScoreOptions, ScoreSnapshot, ScoringContext, SportType } from 'powerscore';
import { getHistoryWindowMsForGame, pollIntervalMs, recentSnapshots } from '@arenaswap/core';

export interface ReplayTeam {
	id: string;
	name: string;
	nickname: string;
	abbreviation: string;
	color: string;
	alternateColor: string;
	logo: string;
}

export type ReplayEvent = [wallMs: number, period: number, clockSeconds: number, away: number, home: number];

export interface ReplayScript {
	id: string;
	espnId: string;
	league: string;
	sportType: SportType;
	seasonType: 'regular' | 'postseason';
	date: string;
	venue?: string;
	away: ReplayTeam;
	home: ReplayTeam;
	pollAnchorMs: number;
	firstFrame: number;
	lastFrame: number;
	events: ReplayEvent[];
	breaks: [startMs: number, endMs: number][];
	winProbability: [wallMs: number, progress: number, homeWinProbability: number][];
}

export interface ReplayFrame {
	index: number;
	wallMs: number;
	period: number;
	clockSeconds: number;
	away: number;
	home: number;
	score: PowerScore;
}

const lastEventAtOrBefore = (events: readonly ReplayEvent[], t: number): ReplayEvent | undefined => events.findLast(event => event[0] <= t);

const historyAt = (script: ReplayScript, t: number): ScoreSnapshot[] => {
	const times = new Set<number>();
	for (let poll = script.pollAnchorMs; poll <= t; poll += pollIntervalMs) times.add(poll);
	script.events.forEach(([wall], i) => {
		if (isScoreChange(script.events, i) && wall >= script.pollAnchorMs && wall <= t) times.add(wall);
	});
	const snapshots = [...times].toSorted((a, b) => a - b).flatMap(time => {
		const event = lastEventAtOrBefore(script.events, time);
		return event ? [{ gameId: script.id, timestamp: time, awayScore: event[3], homeScore: event[4] }] : [];
	});
	return recentSnapshots(snapshots, t - getHistoryWindowMsForGame(script));
};

export const lastPollAt = (script: ReplayScript, t: number): number => {
	const grid = script.pollAnchorMs + Math.floor((t - script.pollAnchorMs) / pollIntervalMs) * pollIntervalMs;
	const scored = script.events.findLast(([wall], i) => wall <= t && isScoreChange(script.events, i));
	return Math.max(grid, scored?.[0] ?? grid);
};

export const scoringContextAt = (script: ReplayScript, t: number): ScoringContext => ({
	history: historyAt(script, t),
	onBreak: script.breaks.some(([start, end]) => t >= start && t < end),
	winProbability: script.winProbability.filter(([wall]) => wall <= t).map(([, progress, homeWinProbability]) => ({ progress, homeWinProbability })),
});

export const scoringGameAt = (script: ReplayScript, t: number): Game<string> => {
	const [, period, clockSeconds, away, home] = lastEventAtOrBefore(script.events, t) ?? script.events[0]!;
	return {
		id: script.id,
		league: script.league,
		sportType: script.sportType,
		status: 'in',
		period,
		clockSeconds,
		awayTeam: { score: away, abbreviation: script.away.abbreviation, nickname: script.away.nickname },
		homeTeam: { score: home, abbreviation: script.home.abbreviation, nickname: script.home.nickname },
		seasonType: script.seasonType,
	};
};

export const scoreReplayAt = (script: ReplayScript, t: number, options: ScoreOptions = {}): PowerScore => (
	scoreGame(scoringGameAt(script, t), scoringContextAt(script, t), options)
);

export const isScoreChange = (events: readonly ReplayEvent[], i: number): boolean => i === 0 || events[i - 1]![3] !== events[i]![3] || events[i - 1]![4] !== events[i]![4];

export const replayFrames = (script: ReplayScript, options: ScoreOptions = {}): ReplayFrame[] => (
	script.events
		.map((event, i) => ({ event, i }))
		.filter(({ i }) => i >= script.firstFrame && i <= script.lastFrame && isScoreChange(script.events, i))
		.map(({ event: [wallMs, period, clockSeconds, away, home] }, index) => ({
			index,
			wallMs,
			period,
			clockSeconds,
			away,
			home,
			score: scoreReplayAt(script, wallMs, options),
		}))
);
