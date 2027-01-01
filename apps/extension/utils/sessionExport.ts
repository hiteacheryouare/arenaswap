import { isPlainRecord } from '@arenaswap/core';
import type { RecordedStateLine } from '@arenaswap/core';
import type { BackgroundState, DebugState, ExtensionMessage } from '@arenaswap/core/types';
import { gzipLine } from './gzipLine';
import { readRecordedLines } from './recordingStore';

const addressPattern = /[a-z][a-z\d+.-]*:\/\/\S*/gi;

const siteOf = (address: string): string => {
	try {
		const { protocol, host } = new URL(address);
		return `${protocol}//${host}`;
	} catch {
		return '[address removed]';
	}
};

const trimAddresses = (text: string): string => text.replace(addressPattern, siteOf);

export const withoutPrivateData = (value: unknown): unknown => {
	if (typeof value === 'string') return trimAddresses(value);
	if (Array.isArray(value)) return value.filter(entry => !isPlainRecord(entry) || entry.incognito !== true).map(withoutPrivateData);
	if (!isPlainRecord(value)) return value;
	return Object.fromEntries(Object.entries(value)
		.filter(([key]) => key !== 'bossDecoyUrl')
		.map(([key, entry]) => [trimAddresses(key), withoutPrivateData(entry)]));
};

const ask = async <T>(message: ExtensionMessage): Promise<T | null> => {
	try {
		return await browser.runtime.sendMessage(message) as T;
	} catch {
		return null;
	}
};

const readState = async (): Promise<RecordedStateLine> => {
	const [state, debug, sync, local, session] = await Promise.all([
		ask<BackgroundState>({ type: 'GET_STATE' }),
		ask<DebugState>({ type: 'GET_DEBUG_STATE' }),
		browser.storage.sync.get(null),
		browser.storage.local.get(null),
		browser.storage.session.get(null),
	]);
	return {
		t: 'state',
		ts: Date.now(),
		extensionVersion: browser.runtime.getManifest().version,
		state: state && { ...withoutPrivateData(state) as BackgroundState, games: state.games },
		debug: withoutPrivateData(debug) as DebugState | null,
		storage: withoutPrivateData({ sync, local, session }) as RecordedStateLine['storage'],
	};
};

export const buildSessionFile = async (): Promise<Blob> => {
	const recorded = await readRecordedLines();
	return new Blob([...recorded, await gzipLine(await readState())], { type: 'application/gzip' });
};

export const sessionFileName = (now: Date): string => `arenaswap-session-${now.toISOString().slice(0, 19).replaceAll(':', '-')}.jsonl.gz`;

// Quirk: Firefox closes the popup the moment a file dialog opens, and the download dies with it.
export const openSessionExport = () => {
	void browser.tabs.create({ url: browser.runtime.getURL('/sessionExport.html') });
};
