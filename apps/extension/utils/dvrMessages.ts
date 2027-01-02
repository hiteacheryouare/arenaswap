import type { DvrMoment, DvrMove, ExtensionMessage, GameLookup } from '@arenaswap/core/types';

const send = (message: ExtensionMessage): Promise<unknown> => browser.runtime.sendMessage(message).catch(() => undefined);

export const showScore = (gameId: string) => send({ type: 'SHOW_SCORE', gameId });

export const moveDvr = (gameId: string, move: DvrMove) => send({ type: 'MOVE_DVR', gameId, move });

export const checkDvr = async (game: GameLookup): Promise<boolean> => await send({ type: 'CHECK_DVR', game }) === true;

export const playDvr = async ({ id, league, startTime }: GameLookup, moment: DvrMoment): Promise<boolean> => (
	await send({ type: 'PLAY_DVR', game: { id, league, startTime }, moment }) === true
);
