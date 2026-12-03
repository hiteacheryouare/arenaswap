import type { Game, PowerScoreResult } from '@arenaswap/core/types';
import finalFourData from './finalFour.json';
import madridData from './madrid.json';
import metsNightData from './metsNight.json';
import nwslFinalData from './nwslFinal.json';
import titleGameData from './titleGame.json';

export interface Moment {
	capturedAt: string;
	games: { game: Game; excitementResult: PowerScoreResult }[];
}

// Quirk: cards compare startTime with the build machine's today, so a game captured on another day would claim it "resumed from" that day; keep each start's real offset from the captured moment instead.
const asOfToday = (data: unknown): Moment => {
	const moment = data as Moment;
	const capturedMs = Date.parse(moment.capturedAt);
	const nowMs = Date.now();
	return {
		...moment,
		games: moment.games.map(({ game, excitementResult }) => ({
			game: game.startTime ? { ...game, startTime: new Date(nowMs - (capturedMs - Date.parse(game.startTime))).toISOString() } : game,
			excitementResult,
		})),
	};
};

export const finalFour = asOfToday(finalFourData);
export const madrid = asOfToday(madridData);
export const metsNight = asOfToday(metsNightData);
export const nwslFinal = asOfToday(nwslFinalData);
export const titleGame = asOfToday(titleGameData);
