import { computeStandbyStreamDecision } from '@arenaswap/core';
import { createDefaultUserPreferences } from '@arenaswap/core/constants';
import { bestOf, scoreScriptsAt } from '../hero/heroTimeline';
import type { ScoredGame } from '../hero/heroTimeline';
import { actScripts, standbyActs } from './standbyActs';
import type { DeadAir } from './standbyActs';

export const standbyThreshold = createDefaultUserPreferences().standbyStreamThreshold;
export const openingGameIndex = 0;

export type Screen = number | 'standby';

export interface StandbyFrame {
	act: number;
	tick: number;
	deadAir: DeadAir;
	board: ScoredGame[];
	screen: Screen;
	watching: number;
	returnedTo: number | null;
	inDeadAir: boolean;
}

const standbyTabId = 1;

const decideAct = (actIndex: number, watching: number) => {
	const act = standbyActs[actIndex];
	const scripts = actScripts(act);
	const boards: ScoredGame[][] = [];
	const decided: Screen[] = [];
	let onStandby = false;
	let screen: Screen = watching;

	for (let tick = 0; tick < act.ticks; tick++) {
		const board = scoreScriptsAt(scripts, tick);
		const decision = computeStandbyStreamDecision({
			standbyStreamEnabled: true,
			standbyStreamTabId: standbyTabId,
			standbyStreamThreshold: standbyThreshold,
			registeredScores: board.map(entry => entry.result),
			onStandbyStream: onStandby,
			activeTabIsStandby: onStandby,
		});
		if (decision === 'switchToStandby') {
			onStandby = true;
			screen = 'standby';
		}
		if (decision === 'resume') {
			onStandby = false;
			screen = bestOf(board).index;
		}
		boards.push(board);
		decided.push(screen);
	}

	return { boards, decided };
};

const buildFrames = (): StandbyFrame[] => {
	const frames: StandbyFrame[] = [];
	let watching = openingGameIndex;

	standbyActs.forEach((act, actIndex) => {
		const { boards, decided } = decideAct(actIndex, watching);
		const ending = decided[decided.length - 1];
		for (let tick = 0; tick < act.ticks; tick++) {
			const seen = Math.max(0, tick - act.holdTicks);
			const screen = tick < act.holdTicks ? watching : decided[seen];
			frames.push({
				act: actIndex,
				tick,
				deadAir: act.deadAir,
				board: boards[seen],
				screen,
				watching,
				returnedTo: typeof screen === 'number' && screen !== watching ? screen : null,
				inDeadAir: screen === watching && tick >= 1 && tick <= act.holdTicks,
			});
		}
		watching = typeof ending === 'number' ? ending : watching;
	});

	return frames;
};

export const standbyFrames = buildFrames();
export const restingFrameIndex = standbyFrames.findIndex(frame => frame.screen === 'standby');
