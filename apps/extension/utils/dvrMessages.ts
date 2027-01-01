import type { DvrMoment, DvrMove, ExtensionMessage } from '@arenaswap/core/types';

const send = (message: ExtensionMessage): Promise<unknown> => browser.runtime.sendMessage(message).catch(() => undefined);

export const showScore = (gameId: string) => send({ type: 'SHOW_SCORE', gameId });

export const moveDvr = (gameId: string, move: DvrMove) => send({ type: 'MOVE_DVR', gameId, move });

export const playDvr = async (gameId: string, moment: DvrMoment): Promise<boolean> => await send({ type: 'PLAY_DVR', gameId, moment }) === true;
