import type { TapeFrame } from '@arenaswap/core';
import { createObjectStore } from './objectStore';

const withFrames = createObjectStore('arenaswap-dvr', 'frames');

const framesOf = (gameId: string) => IDBKeyRange.bound([gameId], [gameId, []]);

export const addTapeFrame = async (gameId: string, frame: TapeFrame): Promise<void> => {
	await withFrames('readwrite', frames => frames.put(frame, [gameId, frame.at]));
};

export const saveTape = async (gameId: string, tape: readonly TapeFrame[]): Promise<void> => {
	await Promise.all(tape.map(frame => addTapeFrame(gameId, frame)));
};

export const readTape = (gameId: string): Promise<TapeFrame[]> => withFrames('readonly', frames => frames.getAll(framesOf(gameId)));

export const deleteTape = (gameId: string): Promise<void> => withFrames('readwrite', frames => frames.delete(framesOf(gameId)));
