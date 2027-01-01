import { normalizeUserPreferences } from '@arenaswap/core/constants';
import { isPlainRecord, normalizeFantasyRoster, normalizeRivalries } from '@arenaswap/core';
import type { FantasyRosterEntry, StoredRivalries } from '@arenaswap/core';
import type { ExtensionMessage, UserPreferences } from '@arenaswap/core/types';
import { breakdownFoldsKey, type breakdownSectionId } from './breakdownFolds';
import { deviceFlagDefaults } from './deviceFlags';
import { uiLanguage } from './uiLanguage';
import { isDemoSeason, type demoSeason } from './holidayDecorations';
import {
	createProfile,
	defaultProfileName,
	loadProfiles,
	loadProfileSetup,
	normalizeProfileName,
	replaceActiveProfile,
	type profileList,
} from './profiles';

export const settingsFileFormat = 'arenaswap-settings';
export const settingsFileVersion = 1;

const breakdownSections: readonly breakdownSectionId[] = ['signals', 'general', 'sport'];

export interface deviceSettings {
	onboardingCompleted: boolean;
	standbyOnboardingDone: boolean;
	multiviewOnboardingDone: boolean;
	dvrOnboardingDone: boolean;
	demoMode: boolean;
	demoSeason: demoSeason;
	breakdownCollapsed: breakdownSectionId[];
}

export interface settingsProfile {
	name: string;
	prefs: UserPreferences;
	fantasyRoster: FantasyRosterEntry[];
	rivalries: StoredRivalries;
	device: deviceSettings;
}

export interface settingsFile {
	format: typeof settingsFileFormat;
	version: number;
	exportedAt: string;
	extensionVersion: string;
	profile: settingsProfile;
}

export type settingsFileProblem = 'unreadable' | 'notOurs' | 'tooNew';

export type parsedSettingsFile =
	| { ok: true; file: settingsFile }
	| { ok: false; problem: settingsFileProblem };

const normalizeBreakdownCollapsed = (value: unknown): breakdownSectionId[] => (
	Array.isArray(value) ? breakdownSections.filter(section => value.includes(section)) : []
);

const normalizeDeviceSettings = (value: unknown): deviceSettings => {
	const device = isPlainRecord(value) ? value : {};
	return {
		onboardingCompleted: device.onboardingCompleted === true,
		standbyOnboardingDone: device.standbyOnboardingDone === true,
		multiviewOnboardingDone: device.multiviewOnboardingDone === true,
		dvrOnboardingDone: device.dvrOnboardingDone === true,
		demoMode: device.demoMode === true,
		demoSeason: isDemoSeason(device.demoSeason) ? device.demoSeason : 'real',
		breakdownCollapsed: normalizeBreakdownCollapsed(device.breakdownCollapsed),
	};
};

export const normalizeSettingsProfile = (value: unknown): settingsProfile => {
	const profile = isPlainRecord(value) ? value : {};
	return {
		name: normalizeProfileName(profile.name) || defaultProfileName,
		prefs: normalizeUserPreferences(profile.prefs, uiLanguage()),
		fantasyRoster: normalizeFantasyRoster(profile.fantasyRoster),
		rivalries: normalizeRivalries(profile.rivalries),
		device: normalizeDeviceSettings(profile.device),
	};
};

export const parseSettingsFile = (text: string): parsedSettingsFile => {
	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch {
		return { ok: false, problem: 'unreadable' };
	}
	if (!isPlainRecord(raw) || raw.format !== settingsFileFormat || !isPlainRecord(raw.profile)) return { ok: false, problem: 'notOurs' };
	const version = typeof raw.version === 'number' && Number.isFinite(raw.version) ? raw.version : 0;
	if (version > settingsFileVersion) return { ok: false, problem: 'tooNew' };
	if (!isPlainRecord(raw.profile.prefs) || !Array.isArray(raw.profile.fantasyRoster)) return { ok: false, problem: 'notOurs' };

	return {
		ok: true,
		file: {
			format: settingsFileFormat,
			version,
			exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '',
			extensionVersion: typeof raw.extensionVersion === 'string' ? raw.extensionVersion : '',
			profile: normalizeSettingsProfile(raw.profile),
		},
	};
};

const readLocalJson = (key: string): unknown => {
	try {
		return JSON.parse(globalThis.localStorage?.getItem(key) ?? 'null');
	} catch {
		return null;
	}
};

export const loadSettingsProfile = async (profileId?: string): Promise<settingsProfile> => {
	const { profiles, activeId } = await loadProfiles();
	const entry = profiles.find(profile => profile.id === (profileId ?? activeId)) ?? profiles.find(profile => profile.id === activeId);
	const [setup, local] = await Promise.all([
		loadProfileSetup(entry?.id ?? activeId),
		browser.storage.local.get(deviceFlagDefaults),
	]);
	return {
		name: entry?.name ?? defaultProfileName,
		...setup,
		device: normalizeDeviceSettings({ ...local, breakdownCollapsed: readLocalJson(breakdownFoldsKey) }),
	};
};

export const createSettingsFile = (profile: settingsProfile, now: Date, extensionVersion: string): settingsFile => ({
	format: settingsFileFormat,
	version: settingsFileVersion,
	exportedAt: now.toISOString(),
	extensionVersion,
	profile,
});

const fileNameSlug = (name: string): string => (
	name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || defaultProfileName
);

const localDateStamp = (now: Date): string => [
	now.getFullYear(),
	String(now.getMonth() + 1).padStart(2, '0'),
	String(now.getDate()).padStart(2, '0'),
].join('-');

export const settingsFileName = (profileName: string, now: Date): string => (
	`arenaswap-settings-${fileNameSlug(profileName)}-${localDateStamp(now)}.json`
);

// Quirk: Runs from the backup tab, never the popup: a Save As dialog closes a Firefox popup, and the blob
// URL dies with the document that made it. The revoke waits for the download to read the blob.
export const downloadSettingsFile = async (profileId?: string, now = new Date()): Promise<void> => {
	const profile = await loadSettingsProfile(profileId);
	const file = createSettingsFile(profile, now, browser.runtime.getManifest().version);
	const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, '\t')], { type: 'application/json' }));
	const anchor = document.createElement('a');
	anchor.href = url;
	anchor.download = settingsFileName(profile.name, now);
	anchor.click();
	setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

export type backupSection = 'import' | 'export';

// Quirk: Firefox closes the popup the moment a file dialog opens.
export const openBackupTab = (section?: backupSection, profileId?: string) => {
	const hash = section ? `#${section}${profileId ? `=${encodeURIComponent(profileId)}` : ''}` : '';
	void browser.tabs.create({ url: browser.runtime.getURL(`/settingsBackup.html${hash}`) });
};

const decodedOrUndefined = (encoded: string): string | undefined => {
	try {
		return decodeURIComponent(encoded);
	} catch {
		return undefined;
	}
};

export const readBackupHash = (hash: string): { section: string; profileId?: string } => {
	const [section = '', profileId] = hash.replace(/^#/, '').split('=');
	return { section, profileId: profileId ? decodedOrUndefined(profileId) : undefined };
};

export const applySettingsProfile = async (profile: settingsProfile): Promise<profileList> => {
	const { prefs, fantasyRoster, rivalries, device } = profile;
	const { demoMode: wasDemoMode } = await browser.storage.local.get({ demoMode: false });

	const { profiles, activeId } = await loadProfiles();
	const activeName = profiles.find(entry => entry.id === activeId)?.name ?? defaultProfileName;
	const list = await replaceActiveProfile(activeName, { prefs, fantasyRoster, rivalries });
	await browser.storage.local.set({
		onboardingCompleted: device.onboardingCompleted,
		standbyOnboardingDone: device.standbyOnboardingDone,
		multiviewOnboardingDone: device.multiviewOnboardingDone,
		dvrOnboardingDone: device.dvrOnboardingDone,
		demoSeason: device.demoSeason,
	});
	globalThis.localStorage?.setItem(breakdownFoldsKey, JSON.stringify(device.breakdownCollapsed));
	if (wasDemoMode !== device.demoMode) await browser.runtime.sendMessage({ type: 'SET_DEMO_MODE', enabled: device.demoMode } satisfies ExtensionMessage).catch(() => {});
	return list;
};

export const addSettingsProfile = (profile: settingsProfile): Promise<profileList> => (
	createProfile(profile.name, { prefs: profile.prefs, fantasyRoster: profile.fantasyRoster, rivalries: profile.rivalries })
);
