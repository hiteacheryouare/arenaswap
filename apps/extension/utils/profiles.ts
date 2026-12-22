import { normalizeUserPreferences } from '@arenaswap/core/constants';
import { createEmptyRivalries, fantasyRosterStorageKey, isPlainRecord, logWarn, normalizeFantasyRoster, normalizeRivalries, rivalriesStorageKey } from '@arenaswap/core';
import type { FantasyRosterEntry, StoredRivalries } from '@arenaswap/core';
import type { ExtensionMessage, UserPreferences } from '@arenaswap/core/types';
import { writeOpenRevealEnabled } from './openReveal';
import { fantasyRosterUpdatedAtKey, loadFantasyRoster, rosterPayload } from './fantasyRosterStorage';
import { loadStoredUserPreferences, normalizeTimestamp, prefsPayload, prefsStorageUpdatedAtKey } from './prefsStorage';
import { loadRivalries, rivalriesPayload, rivalriesUpdatedAtKey } from './rivalriesStorage';
import { themeStorageKey } from './theme';
import { uiLanguage } from './uiLanguage';
import { passedTeamsKey, watchedTeamGamesKey } from './watchedTeams';

export const defaultProfileId = 'main';
export const defaultProfileName = 'main';
export const profileNameLimit = 40;
export const activeProfileSyncKey = 'activeProfile';

const profilesKey = 'profiles';
export const activeProfileIdKey = 'activeProfileId';
const profileSetupsKey = 'profileSetups';
const syncedSeenKey = 'activeProfileSeen';

export interface profileEntry {
	id: string;
	name: string;
}

export interface profileSetup {
	prefs: UserPreferences;
	fantasyRoster: FantasyRosterEntry[];
	rivalries: StoredRivalries;
}

export interface profileList {
	profiles: profileEntry[];
	activeId: string;
}

interface storedSetup extends profileSetup {
	updatedAt: number;
}

interface profilesState extends profileList {
	setups: Record<string, unknown>;
	seen: string | null;
	localLive: { prefs: unknown; fantasyRoster: unknown; rivalries: unknown; updatedAt: number } | null;
}

export const normalizeProfileName = (value: unknown): string => (
	typeof value === 'string' ? value.trim().slice(0, profileNameLimit) : ''
);

const normalizeEntry = (value: unknown): profileEntry | null => {
	if (!isPlainRecord(value) || typeof value.id !== 'string' || !value.id) return null;
	return { id: value.id, name: normalizeProfileName(value.name) || defaultProfileName };
};

const normalizeEntries = (value: unknown): profileEntry[] => {
	const seen = new Set<string>();
	return (Array.isArray(value) ? value : []).flatMap(item => {
		const entry = normalizeEntry(item);
		if (!entry || seen.has(entry.id)) return [];
		seen.add(entry.id);
		return [entry];
	});
};

const normalizeSetup = (value: unknown): profileSetup => {
	const setup = isPlainRecord(value) ? value : {};
	return {
		prefs: normalizeUserPreferences(setup.prefs, uiLanguage()),
		fantasyRoster: normalizeFantasyRoster(setup.fantasyRoster),
		rivalries: normalizeRivalries(setup.rivalries),
	};
};

const sameName = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase();

export const isProfileNameTaken = (name: string, profiles: readonly profileEntry[], exceptId?: string): boolean => (
	profiles.some(entry => entry.id !== exceptId && sameName(entry.name, normalizeProfileName(name)))
);

export const uniqueProfileName = (name: string, profiles: readonly profileEntry[], exceptId?: string): string => {
	const base = normalizeProfileName(name) || defaultProfileName;
	if (!isProfileNameTaken(base, profiles, exceptId)) return base;
	for (let count = 2; ; count++) {
		const suffix = ` ${count}`;
		const candidate = `${base.slice(0, profileNameLimit - suffix.length).trimEnd()}${suffix}`;
		if (!isProfileNameTaken(candidate, profiles, exceptId)) return candidate;
	}
};

const setupTime = (value: unknown): number => (isPlainRecord(value) ? normalizeTimestamp(value.updatedAt) : 0);

const readState = async (): Promise<profilesState> => {
	const local = await browser.storage.local.get({
		[profilesKey]: null,
		[activeProfileIdKey]: null,
		[profileSetupsKey]: {},
		[syncedSeenKey]: null,
		prefs: null,
		[prefsStorageUpdatedAtKey]: 0,
		[fantasyRosterStorageKey]: null,
		[fantasyRosterUpdatedAtKey]: 0,
		[rivalriesStorageKey]: null,
		[rivalriesUpdatedAtKey]: 0,
	});
	const stored = normalizeEntries(local[profilesKey]);
	const fallback = { id: defaultProfileId, name: defaultProfileName };
	const profiles = stored.length > 0 ? stored : [fallback];
	return {
		profiles,
		activeId: (profiles.find(entry => entry.id === local[activeProfileIdKey]) ?? profiles[0] ?? fallback).id,
		setups: isPlainRecord(local[profileSetupsKey]) ? local[profileSetupsKey] : {},
		seen: typeof local[syncedSeenKey] === 'string' ? local[syncedSeenKey] : null,
		localLive: local.prefs === null ? null : {
			prefs: local.prefs,
			fantasyRoster: local[fantasyRosterStorageKey] ?? [],
			rivalries: local[rivalriesStorageKey],
			updatedAt: Math.max(
				normalizeTimestamp(local[prefsStorageUpdatedAtKey]),
				normalizeTimestamp(local[fantasyRosterUpdatedAtKey]),
				normalizeTimestamp(local[rivalriesUpdatedAtKey]),
			),
		},
	};
};

export const loadProfiles = async (): Promise<profileList> => {
	const { profiles, activeId } = await readState();
	return { profiles, activeId };
};

const readSyncedActive = async (): Promise<profileEntry | null> => {
	try {
		return normalizeEntry((await browser.storage.sync.get({ [activeProfileSyncKey]: null }))[activeProfileSyncKey]);
	} catch {
		return null;
	}
};

const livePayload = (setup: profileSetup, updatedAt: number) => ({
	...prefsPayload(setup.prefs, updatedAt),
	...rosterPayload(setup.fantasyRoster, updatedAt),
	...rivalriesPayload(setup.rivalries, updatedAt),
});

const syncLive = async (payload: Record<string, unknown>): Promise<boolean> => (
	browser.storage.sync.set(payload).then(() => true, err => {
		logWarn('Could not sync the profile in use.', err);
		return false;
	})
);

export const followSyncedProfile = async (): Promise<profileList> => {
	const [state, synced] = await Promise.all([readState(), readSyncedActive()]);
	const unchanged = { profiles: state.profiles, activeId: state.activeId };
	if (!synced) return unchanged;

	if (synced.id === state.activeId) {
		const current = state.profiles.find(entry => entry.id === synced.id);
		if (current?.name === synced.name) return unchanged;
		const profiles = state.profiles.map(entry => (entry.id === synced.id ? synced : entry));
		await browser.storage.local.set({ [profilesKey]: profiles });
		return { profiles, activeId: synced.id };
	}
	if (synced.id === state.seen) return unchanged;

	const remote = await browser.storage.sync.get({
		prefs: null,
		[prefsStorageUpdatedAtKey]: 0,
		[fantasyRosterStorageKey]: null,
		[fantasyRosterUpdatedAtKey]: 0,
		[rivalriesStorageKey]: null,
		[rivalriesUpdatedAtKey]: 0,
	});
	const remoteAt = Math.max(
		normalizeTimestamp(remote[prefsStorageUpdatedAtKey]),
		normalizeTimestamp(remote[fantasyRosterUpdatedAtKey]),
		normalizeTimestamp(remote[rivalriesUpdatedAtKey]),
	);
	const { [synced.id]: arriving, ...setups } = state.setups;
	if (state.localLive) setups[state.activeId] = state.localLive;
	const profiles = [
		...state.profiles.filter(entry => entry.id !== synced.id && (state.localLive || entry.id !== state.activeId)),
		synced,
	];

	const keepOwn = arriving !== undefined && setupTime(arriving) > remoteAt;
	const live = keepOwn
		? livePayload(normalizeSetup(arriving), setupTime(arriving))
		: {
			...(remote.prefs === null ? {} : { prefs: remote.prefs, [prefsStorageUpdatedAtKey]: remote[prefsStorageUpdatedAtKey] }),
			...(remote[fantasyRosterStorageKey] === null ? {} : { [fantasyRosterStorageKey]: remote[fantasyRosterStorageKey], [fantasyRosterUpdatedAtKey]: remote[fantasyRosterUpdatedAtKey] }),
			...(remote[rivalriesStorageKey] === null ? {} : { [rivalriesStorageKey]: remote[rivalriesStorageKey], [rivalriesUpdatedAtKey]: remote[rivalriesUpdatedAtKey] }),
		};
	await browser.storage.local.set({ ...live, [profilesKey]: profiles, [activeProfileIdKey]: synced.id, [profileSetupsKey]: setups, [syncedSeenKey]: synced.id });
	if (keepOwn) await syncLive(live);
	return { profiles, activeId: synced.id };
};

const loadLiveSetup = async (): Promise<storedSetup> => {
	const stamps = { [prefsStorageUpdatedAtKey]: 0, [fantasyRosterUpdatedAtKey]: 0, [rivalriesUpdatedAtKey]: 0 };
	const [prefs, fantasyRoster, rivalries, localStamps, syncStamps] = await Promise.all([
		loadStoredUserPreferences(),
		loadFantasyRoster().catch(() => []),
		loadRivalries().catch(() => createEmptyRivalries()),
		browser.storage.local.get(stamps).catch(() => stamps),
		browser.storage.sync.get(stamps).catch(() => stamps),
	]);
	const updatedAt = Math.max(...[localStamps, syncStamps].flatMap(area => Object.values(area).map(normalizeTimestamp)));
	return { prefs, fantasyRoster, rivalries, updatedAt };
};

export const loadProfileSetup = async (id: string): Promise<profileSetup> => {
	const { activeId, setups } = await readState();
	return id === activeId ? loadLiveSetup() : normalizeSetup(setups[id]);
};

const writeLiveSetup = async (entry: profileEntry, setup: profileSetup, local: Record<string, unknown>, updatedAt = Date.now()): Promise<void> => {
	const live = livePayload(setup, updatedAt);
	await browser.storage.local.set({ ...live, ...local, [activeProfileIdKey]: entry.id });
	if (await syncLive({ ...live, [activeProfileSyncKey]: entry })) await browser.storage.local.set({ [syncedSeenKey]: entry.id });

	globalThis.localStorage?.setItem(themeStorageKey, live.prefs.theme);
	writeOpenRevealEnabled(live.prefs.openRevealEnabled);
	await browser.runtime.sendMessage({ type: 'UPDATE_PREFS', prefs: live.prefs } satisfies ExtensionMessage).catch(() => {});
};

export const switchProfile = async (id: string): Promise<profileList> => {
	const { profiles, activeId, setups } = await readState();
	const target = profiles.find(entry => entry.id === id);
	if (!target || id === activeId) return { profiles, activeId };

	const current = await loadLiveSetup();
	const { [id]: next, ...rest } = setups;
	await writeLiveSetup(target, normalizeSetup(next), { [profileSetupsKey]: { ...rest, [activeId]: current } }, setupTime(next) || Date.now());
	return { profiles, activeId: id };
};

export const createProfile = async (name: string, setup?: profileSetup): Promise<profileList> => {
	const { profiles, activeId, setups } = await readState();
	const current = await loadLiveSetup();
	const entry = { id: crypto.randomUUID(), name: uniqueProfileName(name, profiles) };
	const next = [...profiles, entry];
	await writeLiveSetup(entry, setup ?? current, { [profilesKey]: next, [profileSetupsKey]: { ...setups, [activeId]: current } });
	return { profiles: next, activeId: entry.id };
};

export const abandonProfile = async (id: string, returnToId: string): Promise<profileList> => {
	await switchProfile(returnToId);
	return deleteProfile(id);
};

export const replaceActiveProfile = async (name: string, setup: profileSetup): Promise<profileList> => {
	const { profiles, activeId } = await readState();
	const entry = { id: activeId, name: uniqueProfileName(name, profiles, activeId) };
	const next = profiles.map(profile => (profile.id === activeId ? entry : profile));
	await writeLiveSetup(entry, setup, { [profilesKey]: next });
	return { profiles: next, activeId };
};

export const renameProfile = async (id: string, name: string): Promise<profileList> => {
	const { profiles, activeId } = await readState();
	const entry = { id, name: uniqueProfileName(name, profiles, id) };
	const next = profiles.map(profile => (profile.id === id ? entry : profile));
	await browser.storage.local.set({ [profilesKey]: next });
	if (id === activeId) await browser.storage.sync.set({ [activeProfileSyncKey]: entry }).catch(err => logWarn('Could not sync the profile name.', err));
	return { profiles: next, activeId };
};

export const deleteProfile = async (id: string): Promise<profileList> => {
	const { profiles, activeId, setups } = await readState();
	if (id === activeId) return { profiles, activeId };
	const { [id]: _deleted, ...rest } = setups;
	const next = profiles.filter(profile => profile.id !== id);
	const history = await browser.storage.local.get({ [watchedTeamGamesKey]: {}, [passedTeamsKey]: {} });
	const withoutProfile = (value: unknown) => {
		const { [id]: _gone, ...kept } = isPlainRecord(value) ? value : {};
		return kept;
	};
	await browser.storage.local.set({
		[profilesKey]: next,
		[profileSetupsKey]: rest,
		[watchedTeamGamesKey]: withoutProfile(history[watchedTeamGamesKey]),
		[passedTeamsKey]: withoutProfile(history[passedTeamsKey]),
	});
	return { profiles: next, activeId };
};
