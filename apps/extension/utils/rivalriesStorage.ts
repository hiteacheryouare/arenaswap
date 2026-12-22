import { logWarn, normalizeRivalries, rivalriesFitSync, rivalriesStorageKey } from '@arenaswap/core';
import type { StoredRivalries } from '@arenaswap/core';
import { normalizeTimestamp } from './prefsStorage';

export const rivalriesUpdatedAtKey = `${rivalriesStorageKey}UpdatedAt`;

export type rivalriesSaveResult = { ok: true; rivalries: StoredRivalries } | { ok: false; problem: 'tooBig' };

export const loadRivalries = async (): Promise<StoredRivalries> => {
	const empty = { [rivalriesStorageKey]: null, [rivalriesUpdatedAtKey]: 0 };
	const [sync, local] = await Promise.all([
		browser.storage.sync.get(empty).catch(() => empty),
		browser.storage.local.get(empty).catch(() => empty),
	]);
	const newer = normalizeTimestamp(local[rivalriesUpdatedAtKey]) > normalizeTimestamp(sync[rivalriesUpdatedAtKey]) ? local : sync;
	return normalizeRivalries(newer[rivalriesStorageKey] ?? local[rivalriesStorageKey]);
};

export const rivalriesPayload = (rivalries: StoredRivalries, now = Date.now()) => ({
	[rivalriesStorageKey]: normalizeRivalries(rivalries),
	[rivalriesUpdatedAtKey]: now,
});

export const saveRivalries = async (rivalries: StoredRivalries): Promise<rivalriesSaveResult> => {
	const payload = rivalriesPayload(rivalries);
	const normalized = payload[rivalriesStorageKey];
	if (!rivalriesFitSync(normalized)) return { ok: false, problem: 'tooBig' };
	await Promise.all([
		browser.storage.sync.set(payload).catch(err => logWarn('Could not sync the rivalries.', err)),
		browser.storage.local.set(payload),
	]);
	return { ok: true, rivalries: normalized };
};
