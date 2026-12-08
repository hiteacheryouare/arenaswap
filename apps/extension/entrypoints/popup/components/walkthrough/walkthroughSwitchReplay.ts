import type { Game, PowerScoreResult, Team } from '@arenaswap/core/types';
import { modeSignalIds } from '@arenaswap/ui/src/components/scoringModeMeta';
import { walkthroughMainGame, walkthroughSwitchStep } from './walkthroughMainGame';
import { lastPollAt, replayFrames, scoreReplayAt, scoringGameAt, type ReplayScript, type ReplayTeam } from './walkthroughReplayScorer';
import { walkthroughRivalGame } from './walkthroughRivalGame';

const signalIds = modeSignalIds.classic;

type signalId = (typeof signalIds)[number];

export interface SwitchFrame {
	clockSeconds: number;
	period?: number;
	away: number;
	home: number;
	total: number;
	signals?: Record<signalId, number>;
}

export interface SwitchReplay {
	game: Game;
	frames: SwitchFrame[];
	rival: Game;
	rivalFrames: SwitchFrame[];
}

const cardTeam = ({ id, name, abbreviation, logo, color, alternateColor }: ReplayTeam): Team => (
	{ id, name, abbreviation, logo, color, alternateColor, score: 0 }
);

const baseGame = (script: ReplayScript): Game => ({
	id: `walkthrough-${script.id}`,
	league: script.league as Game['league'],
	sportType: script.sportType,
	status: 'in',
	period: script.events[0]![1],
	clockSeconds: script.events[0]![2],
	awayTeam: cardTeam(script.away),
	homeTeam: cardTeam(script.home),
});

export const buildSwitchReplay = (): SwitchReplay => {
	const steps = replayFrames(walkthroughMainGame).slice(0, walkthroughSwitchStep + 1);
	const frames = steps.map(({ period, clockSeconds, away, home, score }) => ({
		period,
		clockSeconds,
		away,
		home,
		total: score.total,
		signals: Object.fromEntries(signalIds.map(signal => [
			signal,
			score.signals.find(scored => scored.id === signal)?.points ?? 0,
		])) as Record<signalId, number>,
	}));
	const rivalFrames = steps.map(({ wallMs }) => {
		const polled = lastPollAt(walkthroughRivalGame, wallMs);
		const { period, clockSeconds = 0, awayTeam, homeTeam } = scoringGameAt(walkthroughRivalGame, polled);
		return { period, clockSeconds, away: awayTeam.score, home: homeTeam.score, total: scoreReplayAt(walkthroughRivalGame, polled).total };
	});
	return { game: baseGame(walkthroughMainGame), frames, rival: baseGame(walkthroughRivalGame), rivalFrames };
};

export const frameIndexAt = (position: number, frameCount: number): number => (
	Math.min(Math.max(Math.floor(position + 1e-6), 0), frameCount - 1)
);

const clockAt = (frames: readonly SwitchFrame[], position: number): number => {
	const index = frameIndexAt(position, frames.length);
	const from = frames[index]!;
	const to = frames[index + 1];
	if (!to || to.period !== from.period) return from.clockSeconds;
	return Math.round(from.clockSeconds + (to.clockSeconds - from.clockSeconds) * (position - index));
};

export const gameAt = (game: Game, frames: readonly SwitchFrame[], position: number): Game => {
	const frame = frames[frameIndexAt(position, frames.length)]!;
	return {
		...game,
		period: frame.period ?? game.period,
		clockSeconds: clockAt(frames, position),
		awayTeam: { ...game.awayTeam, score: frame.away },
		homeTeam: { ...game.homeTeam, score: frame.home },
	};
};

export const resultAt = (game: Game, frames: readonly SwitchFrame[], position: number): PowerScoreResult => {
	const { total, signals } = frames[frameIndexAt(position, frames.length)]!;
	return {
		gameId: game.id,
		total,
		closeness: signals?.closeness ?? 0,
		lateGame: signals?.lateGame ?? 0,
		momentum: signals?.momentum ?? 0,
		leadChanges: signals?.leadChanges ?? 0,
		comeback: signals?.comeback ?? 0,
		reason: '',
	};
};
