import { channelPrefsOf } from '@arenaswap/core';
import type { ChannelPrefs, Game, MissingTab, TabRegistration } from '@arenaswap/core/types';
import { applyChannelRollovers, resolveChannelRollovers } from './channelRollover';
import { isLiveOrLaterToday } from './localDay';

export const tabMemoryKey = 'tabMemory';
export const sessionAliveKey = 'sessionAlive';
export const restoredTabsNoticeKey = 'restoredTabsNotice';
export const missingTabsKey = 'missingTabs';
export const standbyMemoryMs = 24 * 60 * 60 * 1000;

export interface RememberedTab {
	tabId: number;
	url: string;
}

export interface RememberedGameTab extends RememberedTab, ChannelPrefs {
	gameId: string;
}

export interface RememberedMultiview extends RememberedTab {
	stored: unknown;
}

export interface TabMemory {
	seenAt: number;
	games: RememberedGameTab[];
	standby: RememberedTab | null;
	multiview: RememberedMultiview | null;
	muted: RememberedTab[];
}

export interface OpenTab {
	id: number;
	url: string;
	muted: boolean;
}

export interface RememberTabsParams {
	registry: readonly TabRegistration[];
	standbyTabId: number | null;
	multiview: { tabId: number; stored: unknown } | null;
	mutedTabIds: Iterable<number>;
	tabs: readonly { id?: number; url?: string }[];
	now: number;
}

export interface RestorePlan {
	registry: TabRegistration[];
	standbyTabId: number | null;
	multiview: { tabId: number; stored: unknown } | null;
	mutedTabIds: number[];
	missing: MissingTab[];
}

export interface PlanRestoreParams {
	memory: TabMemory;
	open: readonly OpenTab[];
	games: readonly Game[];
	registry: readonly TabRegistration[];
	standbyTabId: number | null;
	now: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const readTab = (value: unknown): RememberedTab | null => (
	isRecord(value) && typeof value.tabId === 'number' && typeof value.url === 'string' && value.url !== ''
		? { tabId: value.tabId, url: value.url }
		: null
);

const readGameTab = (value: unknown): RememberedGameTab | null => {
	const tab = readTab(value);
	if (!tab || !isRecord(value) || typeof value.gameId !== 'string') return null;
	const picks = Array.isArray(value.channelPicks) ? value.channelPicks.filter((id): id is string => typeof id === 'string') : [];
	const channelStopAt = typeof value.channelStopAt === 'number' ? value.channelStopAt : undefined;
	return { ...tab, gameId: value.gameId, ...channelPrefsOf({ channelPicks: picks, channelStopAt }) };
};

const readList = <T>(value: unknown, read: (entry: unknown) => T | null): T[] => (
	Array.isArray(value) ? value.flatMap(entry => read(entry) ?? []) : []
);

export const readTabMemory = (value: unknown): TabMemory | null => {
	if (!isRecord(value) || typeof value.seenAt !== 'number') return null;
	const multiviewTab = readTab(value.multiview);
	return {
		seenAt: value.seenAt,
		games: readList(value.games, readGameTab),
		standby: readTab(value.standby),
		multiview: multiviewTab && isRecord(value.multiview) ? { ...multiviewTab, stored: value.multiview.stored } : null,
		muted: readList(value.muted, readTab),
	};
};

export const rememberTabs = ({ registry, standbyTabId, multiview, mutedTabIds, tabs, now }: RememberTabsParams): TabMemory => {
	const urlById = new Map(tabs.flatMap(tab => (tab.id !== undefined && tab.url ? [[tab.id, tab.url] as const] : [])));
	const at = (tabId: number | null | undefined): RememberedTab | null => {
		const url = tabId == null ? undefined : urlById.get(tabId);
		return url && tabId != null ? { tabId, url } : null;
	};
	const multiviewTab = at(multiview?.tabId);
	return {
		seenAt: now,
		games: registry.flatMap(entry => {
			const tab = at(entry.tabId);
			if (!tab) return [];
			return [{ ...tab, gameId: entry.gameId, ...channelPrefsOf(entry) }];
		}),
		standby: at(standbyTabId),
		multiview: multiviewTab && multiview ? { ...multiviewTab, stored: multiview.stored } : null,
		muted: [...mutedTabIds].flatMap(tabId => at(tabId) ?? []),
	};
};

const placeholderFor = (index: number): number => -(index + 1);

const withoutFragment = (url: string): string => url.split('#')[0] ?? url;

export const matchRememberedTabs = (remembered: readonly RememberedTab[], open: readonly OpenTab[], taken: ReadonlySet<number> = new Set()): (number | null)[] => {
	const claimed = new Set(taken);
	const matches: (number | null)[] = remembered.map(() => null);
	const passes: ((wanted: RememberedTab, tab: OpenTab) => boolean)[] = [
		(wanted, tab) => tab.id === wanted.tabId && tab.url === wanted.url,
		(wanted, tab) => tab.url === wanted.url,
		(wanted, tab) => withoutFragment(tab.url) === withoutFragment(wanted.url),
	];
	for (const sameTab of passes) {
		remembered.forEach((wanted, index) => {
			if (matches[index] !== null) return;
			const tab = open.find(candidate => !claimed.has(candidate.id) && sameTab(wanted, candidate));
			if (!tab) return;
			matches[index] = tab.id;
			claimed.add(tab.id);
		});
	}
	return matches;
};

const rollEndedChannels = (registry: TabRegistration[], games: readonly Game[], now: number): TabRegistration[] => {
	const ended = games.filter(game => game.status === 'post' && registry.some(entry => entry.gameId === game.id));
	if (ended.length === 0) return registry;
	const openTabIds = new Set(registry.map(entry => entry.tabId));
	return applyChannelRollovers(registry, resolveChannelRollovers({ registry, finishedGames: ended, games, openTabIds, now }));
};

export const planRestore = ({ memory, open, games, registry, standbyTabId, now }: PlanRestoreParams): RestorePlan => {
	const gamesById = new Map(games.map(game => [game.id, game]));
	const taken = new Set([...registry.map(entry => entry.tabId), ...(standbyTabId === null ? [] : [standbyTabId])]);
	const gameTabMatches = matchRememberedTabs(memory.games, open, taken);
	gameTabMatches.forEach(tabId => tabId !== null && taken.add(tabId));

	const candidates: TabRegistration[] = memory.games.map((entry, index) => ({
		tabId: gameTabMatches[index] ?? placeholderFor(index),
		gameId: entry.gameId,
		...channelPrefsOf(entry),
	}));
	const urlByPlaceholder = new Map(memory.games.map((entry, index) => [placeholderFor(index), entry.url]));

	const claimedGameIds = new Set(registry.map(entry => entry.gameId));
	const kept = rollEndedChannels(candidates, games, now).filter(entry => {
		const game = gamesById.get(entry.gameId);
		if (!game || !isLiveOrLaterToday(game, now) || claimedGameIds.has(entry.gameId)) return false;
		claimedGameIds.add(entry.gameId);
		return true;
	});

	const restored = kept.filter(entry => entry.tabId >= 0);
	const missingGames: MissingTab[] = kept.flatMap(entry => {
		const url = urlByPlaceholder.get(entry.tabId);
		if (entry.tabId >= 0 || !url) return [];
		return [{ url, gameId: entry.gameId, ...channelPrefsOf(entry) }];
	});

	const standbyFresh = memory.standby !== null && standbyTabId === null && now - memory.seenAt < standbyMemoryMs;
	const [standbyMatch] = standbyFresh && memory.standby ? matchRememberedTabs([memory.standby], open, taken) : [null];
	if (standbyMatch != null) taken.add(standbyMatch);
	const missingStandby = standbyFresh && memory.standby && standbyMatch == null ? [{ url: memory.standby.url }] : [];

	const [multiviewMatch] = memory.multiview ? matchRememberedTabs([memory.multiview], open, taken) : [null];
	if (multiviewMatch != null) taken.add(multiviewMatch);

	const newIdByOldId = new Map<number, number>();
	const mapIds = (remembered: readonly RememberedTab[], matches: readonly (number | null | undefined)[]) => remembered.forEach(({ tabId }, index) => {
		const match = matches[index];
		if (match != null) newIdByOldId.set(tabId, match);
	});
	mapIds(memory.games, gameTabMatches);
	if (memory.standby) mapIds([memory.standby], [standbyMatch]);
	const unmapped = memory.muted.filter(({ tabId }) => !newIdByOldId.has(tabId));
	mapIds(unmapped, matchRememberedTabs(unmapped, open, taken));
	const mutedNow = new Set(open.flatMap(tab => (tab.muted ? [tab.id] : [])));

	return {
		registry: restored,
		standbyTabId: standbyMatch ?? null,
		multiview: multiviewMatch != null && memory.multiview ? { tabId: multiviewMatch, stored: memory.multiview.stored } : null,
		mutedTabIds: memory.muted.flatMap(({ tabId }) => {
			const newId = newIdByOldId.get(tabId);
			return newId !== undefined && mutedNow.has(newId) ? [newId] : [];
		}),
		missing: [...missingStandby, ...missingGames],
	};
};

export const stillMissing = (missing: readonly MissingTab[], games: readonly Game[], registry: readonly TabRegistration[], now: number): MissingTab[] => {
	const gamesById = new Map(games.map(game => [game.id, game]));
	const registered = new Set(registry.map(entry => entry.gameId));
	return missing.filter(entry => {
		if (entry.gameId === undefined) return true;
		const game = gamesById.get(entry.gameId);
		return Boolean(game && isLiveOrLaterToday(game, now) && !registered.has(entry.gameId));
	});
};

export const claimLateTab = (missing: readonly MissingTab[], tab: OpenTab): { entry: MissingTab; rest: MissingTab[] } | null => {
	const [match] = matchRememberedTabs([{ tabId: tab.id, url: tab.url }], missing.map((entry, index) => ({ id: index, url: entry.url, muted: false })));
	const entry = match == null ? undefined : missing[match];
	if (!entry) return null;
	return { entry, rest: missing.filter((_, index) => index !== match) };
};
