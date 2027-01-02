import { createObjectStore } from './objectStore';

const withLines = createObjectStore('arenaswap-recording', 'lines', { autoIncrement: true });

export const appendRecordedLine = async (line: Uint8Array<ArrayBuffer>): Promise<void> => {
	await withLines('readwrite', lines => lines.add(line));
};

export const readRecordedLines = (): Promise<Uint8Array<ArrayBuffer>[]> => withLines('readonly', lines => lines.getAll());

export const clearRecordedLines = (): Promise<void> => withLines('readwrite', lines => lines.clear());
