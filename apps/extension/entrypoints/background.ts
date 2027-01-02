import { i18n } from '#i18n';
import { randomInRange } from '@porkyproductions/hat';
import { computeGameProgress, createWinProbabilityTracker, summaryStillNeeded, hasMissedItsWindow, isWithinFinalRetention, MockGameSimulator, createPollModeTracker, isObjectRecord, isScoreSnapshotLike, isPowerScoreSnapshotLike, normalizeGameBoosts, normalizeMissingTabs, channelPrefsOf, computeLeagueIntervalMs, computeHebetudinousIntervalMs, earliestUpcomingStartMs, computeRetryDelayMs, pollWinProbabilityMs as winProbPollIntervalMs, logWarn, logError, isPlayFrozen, chooseSwitchTarget, getHistoryWindowMsForGame, stuckSinceOf, trackProgress, maxSnapshotsPerGame, nextCommercialBreak, checkHeldSwitch, holdSwitch, retainSnapshots, liveScoreFor, compileRivalryIndex, rivalriesOnSlate, createEmptyRivalries, rivalriesStorageKey, toScoreSnapshot, clearsStandby, computeStandbyStreamDecision, everyGameBelowStandby, usableStandbyTabId, createStreamDelay, historyUpTo, hiddenResultsIn, withholdResults, scoreTape } from '@arenaswap/core';
import { fetchGamesWithLeagueLogos, fetchGameDurationMins, fetchTeamMonoLogos, fetchWinProbability, fetchNextScheduledStart, scoreboardRefreshMs, createLiveExtras, fetchCompetitionSituation, fetchLeagueStandings, fetchesLeagueStandings, fetchSummary, fetchGameAgain, rebuildableLeagues, rebuildGame } from '@arenaswap/sideline';
import type { CommercialBreakEntry, HeldSwitch, PlayBreakSport, StoredRivalries, TapeFrame, WinProbabilityReading } from '@arenaswap/core';
import { describeDelayLeft, findDelayedGameLeft } from '../utils/delayNotice';
import kickoffDelayMs from '../utils/kickoffPoll';
import createKeepAwake from '../utils/keepAwake';
import { gameEndRetentionMs, gameEndTimes, gameEndTimesKey, gamesNeedingDuration, pruneGameEndRecords, readGameEndRecords, recordGameEnds } from '../utils/gameEndTimes';
import type { gameEndRecords } from '../utils/gameEndTimes';
import { isMonoLogoCacheFresh, missingMonoLogoLeagues, monoLogoCacheKey, monoLogoCacheVersion, paintOnColorLogos } from '../utils/monoLogoCache';
import { createCrestColors, crestColorCacheKey } from '../utils/crestColors';
import {
	finishedTabNoticeKey,
	mergeFinishedTabNotice,
	normalizeFinishedTabNotice,
	resolveFinishedTabs,
} from '../utils/finishedTabs';
import { applyChannelRollovers, channelNudges, channelPickDetailKey, finalStretchProgress, resolveChannelRollovers } from '../utils/channelRollover';
import type { ChannelRollover } from '../utils/channelRollover';
import { loadConferenceDirectory } from '../utils/collegeConferences';
import { bossCommandName, bossHushedKey, createBossMode } from '../utils/bossMode';
import { createMultiview, isMultiviewBuild, leftMultiviewPage, multiviewFrameScriptId, multiviewFrameScriptPath, multiviewPagePath, multiviewPermissions, multiviewStateKey, withRelayTabIds } from '../utils/multiview';
import type { multiviewOutcome } from '../utils/multiview';
import { createFrameCookies } from '../utils/multiviewCookies';
import { createMultiviewTiling, multiviewTilesKey, strandedTilesKey, tileCloseGraceMs } from '../utils/multiviewTiling';
import { withoutPrivateTiles } from '../utils/multiviewTilingLogic';
import { loadStoredUserPreferences, persistStoredUserPreferences } from '../utils/prefsStorage';
import { loadFantasyRoster } from '../utils/fantasyRosterStorage';
import { loadRivalries } from '../utils/rivalriesStorage';
import { activeProfileSyncKey, followSyncedProfile } from '../utils/profiles';
import { newlyAssignedGames } from '../utils/watchedTeams';
import { recordWatchedGames } from '../utils/watchedTeamsStorage';
import { claimLateTab, missingTabsKey, planRestore, readTabMemory, rememberTabs, restoredTabsNoticeKey, sessionAliveKey, stillMissing, tabMemoryKey, withHeldTabs, withoutHeldTab } from '../utils/tabMemory';
import type { OpenTab, TabMemory } from '../utils/tabMemory';
import { capitalizeReason, speakReason } from '../utils/powerScoreReason';
import { appendRecordedLine, clearRecordedLines } from '../utils/recordingStore';
import { createSessionRecorder, sessionRecordingKey } from '../utils/sessionRecorder';
import { gzipLine } from '../utils/gzipLine';
import { createFinalScores, finalScoresKey } from '../utils/finalScores';
import { createDvr, dvrKey, isDemoGame } from '../utils/dvr';
import { createDvrFollower } from '../utils/dvrFollower';
import { followPermissions } from '../utils/followPermissions';
import { createDvrPlayer, positionOf } from '../utils/dvrPlayer';
import type { playingGame } from '../utils/dvrPlayer';
import { toPowerScoreSnapshot } from '../utils/powerScoreSnapshot';
import { createMissedGames } from '../utils/missedGames';
import { addTapeFrame, deleteTape, readTape, saveTape } from '../utils/tapeStore';
import { createSinceYouLeft, sinceYouLeftKey } from '../utils/sinceYouLeft';
import { describeCatchUp } from '../utils/catchUpLines';
import { displayLocale } from '../utils/displayLocale';
import type { guideSlateOutcome } from '../utils/slateMerge';
import { guideSlateRetryMs, guideSlateTtlMs, keepRefusedLeagues, resolveGuideSlate, resolveGuideSlateFailure, slateRefreshMs } from '../utils/slateMerge';
import {
	normalizeReviewPromptState,
	recordSuccessfulReviewPromptSwitch,
	reviewPromptStorageKey,
} from '../utils/reviewPrompt';
import {
	clampBoostPoints,
	collegeFetchGroups,
	createDefaultUserPreferences,
	filterCollegeGames,
	guideMinUpcomingDays,
	isCollegeLeagueId,
	isFavoriteTeamGame,
	isHomeFirst,
	needsConferenceDirectory,
	normalizeUserPreferences,
	parseFavoriteTeamKey,
	resolveCollegeFilter,
	pollIntervalMs,
	pollDormantMinMs,
	pollDormantMaxMs,
	pollHebetudinousHorizonMs,
	pollMaxEagerMs,
	resolveLeagueLogoUrl,
	sportTypeConfigMap,
	leagueConfigMap,
} from '@arenaswap/core/constants';
import type { GameProgressMap } from '@arenaswap/core';
import type {
	CollegeLeagueId,
	ConferenceDirectory,
	DebugState,
	ExtensionMessage,
	DvrMoment,
	DvrMove,
	Game,
	GuideSlate,
	LeagueId,
	LeagueLastGoodAt,
	GameLookup,
	LiveScore,
	MissingTab,
	PowerScoreSnapshot,
	LeagueLogoMap,
	MultiviewLineup,
	TeamMonoLogoMap,
	PowerScoreHistoryMap,
	ScoreSnapshot,
	ScoreHistoryMap,
	SportType,
	TabRegistration,
	UserPreferences,
} from '@arenaswap/core/types';

const recordSuccessfulSwitchForReviewPrompt = async (switchedAt: number) => {
	try {
		const stored = await browser.storage.local.get({ [reviewPromptStorageKey]: null });
		const current = normalizeReviewPromptState(stored[reviewPromptStorageKey]);
		await browser.storage.local.set({
			[reviewPromptStorageKey]: recordSuccessfulReviewPromptSwitch(current, switchedAt),
		});
	} catch (err) {
		logWarn('Failed to update review prompt state.', err);
	}
};

const readStoredSwitchTime = (value: unknown, now: number): number => (
	typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= now ? value : 0
);

const switchNotificationId = 'arenaswap-switch';
const multiviewLeftNotificationId = 'arenaswap-multiview-left';
const channelRolloverNotificationId = (tabId: number) => `arenaswap-channel-${tabId}`;
const channelPickNotificationPrefix = 'arenaswap-channel-pick-';
const channelNudgedKey = 'channelNudged';
const rememberDelayMs = 1_000;
const rememberHeartbeatMs = 10 * 60 * 1000;
const standingsRefreshMs = 30 * 60 * 1000;
const blowoutSummaryIntervalMs = 180_000;
const situationWaitMs = 2_000;
const pollJitterAtSlowestBeatMs = 2_000;
const retryJitterMs = 2_000;

const dvrBeatMs = 5_000;
const lostGameRetryMs = 6 * 60 * 60 * 1000;

const jitteredBeatMs = (beatMs: number, feedCacheMs: number) => {
	const jitterMs = Math.round((beatMs / pollMaxEagerMs) * pollJitterAtSlowestBeatMs);
	return Math.max(feedCacheMs, beatMs + randomInRange(-jitterMs, jitterMs));
};

const teamsInOrder = (game: Game) => isHomeFirst(game) ? [game.homeTeam, game.awayTeam] as const : [game.awayTeam, game.homeTeam] as const;

const routMargin = (sportType: SportType) => sportTypeConfigMap[sportType]?.closenessMargins[2];

const getOpenTabIds = async (): Promise<Set<number>> => {
	const allTabs = await browser.tabs.query({});
	return new Set(
		allTabs
			.map(tab => tab.id)
			.filter((tabId): tabId is number => tabId !== undefined)
	);
};

const getActiveTabId = async (): Promise<number | undefined> => {
	const [activeTab] = await browser.tabs.query({ active: true, lastFocusedWindow: true });
	return activeTab?.id;
};

interface tabSnapshot {
	allTabs: Browser.tabs.Tab[];
	activeTabId: number | undefined;
}

const readTabs = async (): Promise<tabSnapshot> => {
	const [allTabs, activeTabId] = await Promise.all([browser.tabs.query({}), getActiveTabId()]);
	return { allTabs, activeTabId };
};

const activeTabIdsOf = ({ allTabs, activeTabId }: tabSnapshot): Set<number> => new Set([
	...allTabs.flatMap(tab => tab.active && tab.id !== undefined ? [tab.id] : []),
	...(activeTabId === undefined ? [] : [activeTabId]),
]);

const openTabsOf = (tabs: readonly Browser.tabs.Tab[]): OpenTab[] => tabs.flatMap(tab => {
	const url = tab.url || tab.pendingUrl;
	return tab.id === undefined || !url || tab.incognito ? [] : [{ id: tab.id, url, muted: Boolean(tab.mutedInfo?.muted) }];
});

const registrationFor = (tabId: number, tab: MissingTab & { gameId: string }): TabRegistration => (
	{ tabId, gameId: tab.gameId, ...channelPrefsOf(tab) }
);

const tabIdsOf = (tabs: tabSnapshot): Set<number> => new Set(tabs.allTabs.flatMap(tab => tab.id === undefined ? [] : [tab.id]));

// Quirk: A player in full screen drops out of it once its tab stops being the active one; only a
// click can put the new tab's player back, but the window needs none, so it goes back and the game
// still fills the screen.
const bringWindowForward = async (windowId: number, watchedWindow: { id?: number; state?: string }) => {
	if (windowId !== watchedWindow.id) await browser.windows.update(windowId, { focused: true });
	if (watchedWindow.state !== 'fullscreen') return;
	const { state } = await browser.windows.get(windowId);
	if (state !== 'fullscreen') await browser.windows.update(windowId, { state: 'fullscreen' });
};

const recordFinishedTabNotice = async (freed: number, closed: number) => {
	try {
		const stored = await browser.storage.session.get({ [finishedTabNoticeKey]: null });
		const notice = mergeFinishedTabNotice(normalizeFinishedTabNotice(stored[finishedTabNoticeKey]), freed, closed);
		await browser.storage.session.set({ [finishedTabNoticeKey]: notice });
	} catch (err) {
		logWarn('Failed to record which tabs were handed back.', err);
	}
};

const countRestoredTabs = async (restored: number) => {
	if (restored === 0) return;
	const stored = (await browser.storage.session.get({ [restoredTabsNoticeKey]: 0 }))[restoredTabsNoticeKey];
	await browser.storage.session.set({ [restoredTabsNoticeKey]: restored + (typeof stored === 'number' ? stored : 0) });
};

const describeOpenWindows = (allTabs: { id?: number; windowId?: number }[]) => {
	const windowIdByTabId = new Map<number, number>();
	const tabCountByWindowId = new Map<number, number>();
	for (const tab of allTabs) {
		if (tab.id === undefined || tab.windowId === undefined) continue;
		windowIdByTabId.set(tab.id, tab.windowId);
		tabCountByWindowId.set(tab.windowId, (tabCountByWindowId.get(tab.windowId) ?? 0) + 1);
	}
	return { windowIdByTabId, tabCountByWindowId };
};

const matchupOf = (game: Game): string => {
	const [first, second] = teamsInOrder(game);
	return `${first.abbreviation} ${i18n.t('gameCard.vs')} ${second.abbreviation}`;
};

const rebuildFinished = async (game: Game): Promise<TapeFrame[] | null> => (
	rebuildableLeagues.has(game.league) && !isDemoGame(game)
		? rebuildGame(game, await fetchSummary(leagueConfigMap[game.league].espnPath, game.id, game.status))
		: null
);

const slateBeside = (onScreen: Game[], slate: Game[]): Game[] => {
	const shownIds = new Set(onScreen.map(g => g.id));
	return slate.filter(g => !shownIds.has(g.id) && !hasMissedItsWindow(g));
};

export default defineBackground(() => {
	const workerStartedAt = Date.now();
	let games: Game[] = [];
	let upcomingGames: Game[] = [];
	let retainedFinalGames: Game[] = [];
	let slateFetchedAt = 0;
	let slateMisses = 0;
	let guideSlate: Game[] = [];
	let guideSlateAt = 0;
	let guideSlateHoldMs = guideSlateTtlMs;
	let guideSlateRefused = false;
	let guideRetryAfter = 0;
	let guideSlateRequest: Promise<GuideSlate> | null = null;
	let slateShedLeagues: LeagueId[] = [];
	const leagueLastGoodAt: LeagueLastGoodAt = {};
	let gameProgress: GameProgressMap = {};
	let stuckSince: Record<string, number> = {};
	const switchableScores = (list: LiveScore[]): LiveScore[] => list.filter(score => stuckSince[score.gameId] === undefined && !dvr.isOn(score.gameId));
	let endRecords: gameEndRecords = {};
	const durationRequested = new Set<string>();
	let currentScores: LiveScore[] = [];
	let leagueLogos: LeagueLogoMap = {};
	let monoLogos: TeamMonoLogoMap = {};
	let monoLogosLoaded = false;
	let monoLogoRequest: { key: string; pending: Promise<TeamMonoLogoMap> } | null = null;
	const monoLogoAsked = new Set<LeagueId>();

	const loadStoredMonoLogos = async () => {
		if (monoLogosLoaded) return;
		try {
			const stored = (await browser.storage.local.get(monoLogoCacheKey))[monoLogoCacheKey];
			if (isMonoLogoCacheFresh(stored, Date.now())) monoLogos = { ...stored.logos, ...monoLogos };
		} catch (err) {
			logWarn('Failed to read the stored team mono logos.', err);
		}
		monoLogosLoaded = true;
	};

	const ensureMonoLogos = async (leagueIds: LeagueId[]): Promise<TeamMonoLogoMap> => {
		await loadStoredMonoLogos();

		const missing = missingMonoLogoLeagues(monoLogos, leagueIds).filter(leagueId => !monoLogoAsked.has(leagueId));
		if (missing.length === 0) return monoLogos;

		const key = missing.toSorted().join(',');
		if (monoLogoRequest?.key !== key) {
			monoLogoRequest = { key, pending: fetchTeamMonoLogos(missing) };
		}
		try {
			const fetched = await monoLogoRequest.pending;
			for (const leagueId of missing) monoLogoAsked.add(leagueId);
			if (Object.keys(fetched).length === 0) return monoLogos;
			monoLogos = { ...monoLogos, ...fetched };
			await browser.storage.local.set({ [monoLogoCacheKey]: { version: monoLogoCacheVersion, fetchedAt: Date.now(), logos: monoLogos } });
		} catch (err) {
			logWarn('Failed to fetch team mono logos.', err);
			if (monoLogoRequest?.key === key) monoLogoRequest = null;
		}
		return monoLogos;
	};
	const crestColors = createCrestColors({
		load: async () => (await browser.storage.local.get(crestColorCacheKey))[crestColorCacheKey],
		save: stored => browser.storage.local.set({ [crestColorCacheKey]: stored }),
	});
	const storeEndRecords = (next: gameEndRecords) => {
		endRecords = pruneGameEndRecords(next, Date.now());
		void browser.storage.local.set({ [gameEndTimesKey]: endRecords }).catch(err => {
			logWarn('Failed to persist game end times.', err);
		});
	};

	const noteGameEnds = (fetched: Game[]) => {
		if (demoMode) return;
		const next = recordGameEnds(endRecords, fetched, Date.now());
		if (next) storeEndRecords(next);
	};

	const fillMissingDurations = async (slateGames: Game[]) => {
		const pending = gamesNeedingDuration(slateGames, endRecords).filter(game => !durationRequested.has(game.id));
		if (pending.length === 0) return;
		for (const game of pending) durationRequested.add(game.id);

		const found = await Promise.all(pending.map(async game => {
			try {
				const minutes = await fetchGameDurationMins(game);
				const startMs = game.startTime ? new Date(game.startTime).getTime() : Number.NaN;
				return minutes && Number.isFinite(startMs) ? { id: game.id, endedAt: startMs + minutes * 60_000 } : null;
			} catch (err) {
				logWarn(`Failed to fetch the duration of ${game.id}.`, err);
				durationRequested.delete(game.id);
				return null;
			}
		}));

		const ended = found.filter(entry => entry !== null);
		if (ended.length === 0) return;
		const next = { ...endRecords };
		for (const { id, endedAt } of ended) next[id] = { ...next[id], endedAt };
		storeEndRecords(next);
		browser.runtime.sendMessage({ type: 'GUIDE_SLATE_UPDATED' } satisfies ExtensionMessage).catch(() => {});
	};

	const history = new Map<string, ScoreSnapshot[]>();
	const powerScoreHistory = new Map<string, PowerScoreSnapshot[]>();
	const streamDelay = createStreamDelay();
	const commercialBreaks = new Map<string, CommercialBreakEntry>();
	let tabRegistry: TabRegistration[] = [];
	let gameBoosts: Record<string, number> = {};
	let demoMode = false;
	let simulator: MockGameSimulator | null = null;
	let prefs: UserPreferences = createDefaultUserPreferences();
	let storedRivalries: StoredRivalries = createEmptyRivalries();
	let rivalryIndex = compileRivalryIndex(storedRivalries, prefs);
	const rebuildRivalryIndex = () => {
		rivalryIndex = compileRivalryIndex(storedRivalries, prefs);
	};
	let lastSwitchTime = 0;
	const setLastSwitchTime = (at: number): void => {
		lastSwitchTime = at;
		void browser.storage.session.set({ lastSwitchTime: at }).catch(err => {
			logWarn('Failed to persist the switch cooldown to session storage.', err);
		});
	};
	const leagueTimers = new Map<string, ReturnType<typeof setTimeout>>();
	const leagueWakeAt = new Map<LeagueId, number>();
	const keepAwake = createKeepAwake({ beat: () => browser.runtime.getPlatformInfo(), alarms: browser.alarms });
	let dvrTimer: ReturnType<typeof setInterval> | null = null;
	const refreshKeepAwake = () => keepAwake(leagueWakeAt.size > 0 ? Math.min(...leagueWakeAt.values()) : null, demoMode || dvrTimer !== null);
	const leagueFailureCounts = new Map<LeagueId, number>();
	const leagueHealthyIntervalMs = new Map<LeagueId, number>();
	const leagueNextIntervalMs = new Map<string, number>();
	const winProbHistory = new Map<string, WinProbabilityReading[]>();
	const winProbTracker = createWinProbabilityTracker();
	const liveExtras = createLiveExtras();
	const sinceYouLeft = createSinceYouLeft({
		fetchSummary: game => fetchSummary(leagueConfigMap[game.league].espnPath, game.id, game.status),
		save: stored => browser.storage.session.set({ [sinceYouLeftKey]: stored }),
	});
	const sessionRecorder = createSessionRecorder({
		append: async line => appendRecordedLine(await gzipLine(line)),
		clear: clearRecordedLines,
		save: recording => browser.storage.local.set({ [sessionRecordingKey]: recording }),
	});
	const finalScores = createFinalScores({ save: stored => browser.storage.local.set({ [finalScoresKey]: stored }) });
	const dvr = createDvr({
		save: entries => browser.storage.local.set({ [dvrKey]: entries }),
		addFrame: addTapeFrame,
		deleteTape,
	});
	const withoutDvr = (list: readonly Game[]): Game[] => list.filter(game => !dvr.isOn(game.id));
	const dvrPlayer = createDvrPlayer({ readTape, saveTape, scoreTape: tape => scoreRecording(tape) });
	const dvrFollower = createDvrFollower({
		dvr,
		isAllowed: async () => prefs.followVideo && await browser.permissions.contains(followPermissions).catch(() => false),
		tabOf: gameId => tabRegistry.find(reg => reg.gameId === gameId)?.tabId,
		isBoxed: gameId => multiview.boxes().some(box => box.gameId === gameId),
		relaysBoxes: import.meta.env.FIREFOX,
	});
	const playingOnDvr = (now = Date.now()): playingGame[] => dvr.playing(demoMode).flatMap(({ game, place }) => dvrPlayer.shownAt(game.id, place, now) ?? []);
	const dvrScores = (activeTabId: number | undefined): LiveScore[] => playingOnDvr().flatMap(({ game, score }) => (
		score && (!game.dvrPaused || gameIdsOn(activeTabId).includes(game.id)) ? [score] : []
	));
	const askedAgainAt = new Map<string, number>();
	const summaryFetchedAt = new Map<string, number>();
	const situationPlayIds = new Map<string, string>();
	const summaryPlayIds = new Map<string, string>();
	const standingsFetchedAt = new Map<LeagueId, number>();
	let winProbTimer: ReturnType<typeof setTimeout> | null = null;
	let winProbGeneration = 0;
	const pollModeTracker = createPollModeTracker();
	let demoTimer: ReturnType<typeof setInterval> | null = null;
	let inFlightRefresh: Promise<void> | null = null;
	let pendingSwitchTimer: ReturnType<typeof setTimeout> | null = null;
	let pendingSwitch: { gameId: string; tabId: number; reason?: string; waitedFor?: PlayBreakSport } | null = null;
	let heldSwitch: HeldSwitch | null = null;
	let heldSwitchTimer: ReturnType<typeof setTimeout> | null = null;
	let standbyStreamTabId: number | null = null;
	let onStandbyStream = false;
	let rememberedTabs: TabMemory | null = null;
	const polledFinals = new Map<LeagueId, Game[]>();
	const wideSlateLeagues = new Set<LeagueId>();
	const leagueByGameId = new Map<string, LeagueId>();
	let sessionWasWiped = false;
	let rememberingTabs = false;
	let rememberTimer: ReturnType<typeof setTimeout> | null = null;
	let rememberedAt = 0;
	let missingTabs: MissingTab[] = [];
	const mutedTabIds = new Set<number>();
	const appliedMute = new Map<number, boolean>();
	let muteSyncQueue: Promise<void> = Promise.resolve();
	let muteSyncsPending = 0;
	const historyStorageDefaults = { scoreHistory: {}, powerScoreHistory: {}, gameBoosts: {}, mutedTabIds: [], appliedMute: {}, scoreboardWinProbHistory: {} };

	let rememberedMutes = '';
	const persistMutedTabIds = async () => {
		try {
			await browser.storage.session.set({ mutedTabIds: [...mutedTabIds], appliedMute: Object.fromEntries(appliedMute) });
		} catch (err) {
			logWarn('Failed to persist muted tab ids.', err);
		}
		const mutes = [...mutedTabIds].toSorted((a, b) => a - b).join(',');
		if (mutes === rememberedMutes) return;
		rememberedMutes = mutes;
		rememberSoon();
	};

	const hydrateHistoryMaps = (storedScoreHistory: unknown, storedPowerScoreHistory: unknown) => {
		history.clear();
		powerScoreHistory.clear();

		if (isObjectRecord(storedScoreHistory)) {
			Object.entries(storedScoreHistory).forEach(([gameId, snapshots]) => {
				if (!Array.isArray(snapshots)) return;
				const valid = snapshots.filter(isScoreSnapshotLike);
				if (valid.length === 0) return;
				history.set(gameId, valid.slice(-maxSnapshotsPerGame));
			});
		}

		if (isObjectRecord(storedPowerScoreHistory)) {
			Object.entries(storedPowerScoreHistory).forEach(([gameId, snapshots]) => {
				if (!Array.isArray(snapshots)) return;
				const valid = snapshots.filter(isPowerScoreSnapshotLike);
				if (valid.length === 0) return;
				powerScoreHistory.set(gameId, valid.slice(-maxSnapshotsPerGame));
			});
		}
		pruneStaleHistory(Date.now());
	};

	const pruneStaleHistory = (now: number): boolean => {
		let pruned = false;
		for (const map of [history, powerScoreHistory] as Map<string, { timestamp: number }[]>[]) {
			for (const [gameId, snapshots] of map) {
				if (now - (snapshots.at(-1)?.timestamp ?? 0) <= gameEndRetentionMs) continue;
				map.delete(gameId);
				pruned = true;
			}
		}
		return pruned;
	};

	const ratesFinishedGames = () => prefs.keepFinalGames || prefs.hideFinalScores;

	const updateHistory = (currentGames: Game[]) => {
		const now = Date.now();
		currentGames.forEach(game => {
			const snapshots = history.get(game.id) ?? [];
			snapshots.push(toScoreSnapshot(game, now));
			history.set(game.id, retainSnapshots(snapshots, now - getHistoryWindowMsForGame(game), ratesFinishedGames()));
		});
	};

	const updatePowerScoreHistory = (liveGames: Game[], scores: LiveScore[], changedLeagueId: LeagueId | null) => {
		const now = Date.now();
		const liveGameById = new Map(liveGames.map(game => [game.id, game]));
		scores.forEach(score => {
			const game = liveGameById.get(score.gameId);
			if (!game) return;
			if (changedLeagueId !== null && game.league !== changedLeagueId) return;

			const snapshots = powerScoreHistory.get(score.gameId) ?? [];
			snapshots.push(toPowerScoreSnapshot(score, now));
			const previous = snapshots[snapshots.length - 2];
			if (previous?.reasons) delete previous.reasons;
			powerScoreHistory.set(score.gameId, retainSnapshots(snapshots, now - getHistoryWindowMsForGame(game), ratesFinishedGames()));
		});
	};

	const serializeScoreHistory = (): ScoreHistoryMap => Object.fromEntries(history);

	const serializePowerScoreHistory = (): PowerScoreHistoryMap => Object.fromEntries(powerScoreHistory);

	const persistHistoryToSession = () => {
		void browser.storage.session.set({
			scoreHistory: serializeScoreHistory(),
			powerScoreHistory: serializePowerScoreHistory(),
			scoreboardWinProbHistory: winProbTracker.serialize(),
		}).catch(err => {
			logWarn('Failed to persist score history to session storage.', err);
		});
	};

	const streamCutoff = (): number | null => (prefs.switchDelaySeconds > 0 ? Date.now() - (prefs.switchDelaySeconds * 1000) : null);

	const shownOnStream = () => {
		const withTimeouts = games.map(liveExtras.withTimeouts);
		const cutoff = streamCutoff();
		if (cutoff === null) return { games: withTimeouts, scores: currentScores, scoreHistory: serializeScoreHistory(), powerScoreHistory: serializePowerScoreHistory() };
		const airing = [...withTimeouts, ...keepInScope(streamDelay.finalsYetToAir(withTimeouts, cutoff))];
		return { ...streamDelay.slateAt(airing, cutoff), scoreHistory: historyUpTo(history, cutoff), powerScoreHistory: historyUpTo(powerScoreHistory, cutoff) };
	};

	const isResultHidden = (game: Game): boolean => (
		dvr.isOn(game.id) ? game.status !== 'pre' : prefs.hideFinalScores && finalScores.isHidden(game)
	);

	const labeled = (game: Game): Game => dvr.label(finalScores.withRating(game));

	const hiddenResultsBeside = (shown: readonly Game[]) => {
		const shownIds = new Set(shown.map(game => game.id));
		const elsewhere = [...knownGames(), ...[...polledFinals.values()].flat()].filter(game => !shownIds.has(game.id));
		return hiddenResultsIn([...shown, ...elsewhere], isResultHidden);
	};

	const withholdFrom = (shown: ReturnType<typeof shownOnStream>) => {
		const finishedOnDvr = new Map(dvr.finishedGames(demoMode).map(game => [game.id, game]));
		const listedIds = new Set(shown.games.map(game => game.id));
		const listed = [
			...shown.games.map(game => (game.status === 'post' ? game : finishedOnDvr.get(game.id) ?? game)),
			...[...finishedOnDvr.values()].filter(game => !listedIds.has(game.id)),
		];
		const hiddenResults = hiddenResultsBeside(listed);
		const hiddenIds = new Set(hiddenResults.gameIds);
		const playing = playingOnDvr();
		const playingById = new Map(playing.map(({ game }) => [game.id, game]));
		const withheld = { ...hiddenResults, gameIds: hiddenResults.gameIds.filter(gameId => !playingById.has(gameId)) };
		const withoutHidden = <T,>(byGame: Record<string, T>): Record<string, T> => (
			hiddenIds.size === 0 ? byGame : Object.fromEntries(Object.entries(byGame).filter(([gameId]) => !hiddenIds.has(gameId)))
		);
		return {
			games: withholdResults(listed.map(game => playingById.get(game.id) ?? labeled(game)), withheld),
			scores: [...shown.scores.filter(score => !hiddenIds.has(score.gameId)), ...playing.flatMap(({ score }) => score ?? [])],
			scoreHistory: { ...withoutHidden(shown.scoreHistory), ...Object.fromEntries(playing.map(({ game, scoreHistory }) => [game.id, scoreHistory])) },
			powerScoreHistory: { ...withoutHidden(shown.powerScoreHistory), ...Object.fromEntries(playing.map(entry => [entry.game.id, entry.powerScoreHistory])) },
			hiddenResults,
		};
	};

	const guideOnStream = (slate: GuideSlate): GuideSlate => {
		const cutoff = streamCutoff();
		const aired = cutoff === null ? slate.games : slate.games.map(game => streamDelay.frameFor(game.id, cutoff)?.game ?? game);
		const hiddenResults = hiddenResultsBeside(aired);
		const hiddenIds = new Set(hiddenResults.gameIds);
		return {
			...slate,
			games: withholdResults(aired.map(labeled), hiddenResults),
			endTimes: slate.endTimes && Object.fromEntries(Object.entries(slate.endTimes).filter(([gameId]) => !hiddenIds.has(gameId))),
		};
	};

	const catchUpToShow = () => {
		const catchUp = prefs.sinceYouLeft ? sinceYouLeft.current() : null;
		const left = catchUp && games.find(game => game.id === catchUp.gameId);
		return left && isResultHidden(left) ? null : catchUp;
	};

	const buildBackgroundState = () => ({
		...withholdFrom(shownOnStream()),
		leagueLogos,
		gameBoosts,
		onStandbyStream,
		standbyStreamTabId,
		slateShedLeagues,
		leagueLastGoodAt,
		stuckSince,
		heldSwitch: heldSwitch && { gameId: heldSwitch.gameId, sport: heldSwitch.sport },
		missingTabs: stillMissing(missingTabs, watchableGames(), tabRegistry, Date.now()),
		catchUp: catchUpToShow(),
	});

	const broadcastScoresUpdated = () => {
		browser.runtime.sendMessage({ type: 'SCORES_UPDATED', ...buildBackgroundState() } satisfies ExtensionMessage).catch(() => {});
	};

	const getGameLabel = (gameId: string): string => {
		const game = games.find(g => g.id === gameId);
		return game ? matchupOf(game) : i18n.t('notification.unknownGame');
	};

	const getManagedTabIds = (): number[] => {
		const managedTabIds = tabRegistry.map(reg => reg.tabId);
		if (prefs.standbyStreamEnabled && standbyStreamTabId !== null) {
			managedTabIds.push(standbyStreamTabId);
		}
		const multiviewTabId = multiview.tabId();
		if (multiviewTabId !== null) managedTabIds.push(multiviewTabId);
		return [...new Set(managedTabIds)];
	};

	const bossMode = createBossMode({
		tabs: browser.tabs,
		windows: browser.windows,
		getDecoyUrl: () => prefs.bossDecoyUrl,
		pause: async () => {
			prefs = { ...prefs, enabled: false };
			setLastSwitchTime(0);
			clearPendingSwitch();
			if (import.meta.env.FIREFOX) await multiview.stop();
			const stored = await loadStoredUserPreferences().catch(() => prefs);
			await persistStoredUserPreferences({ ...stored, enabled: false });
		},
		muteManagedTabs: () => syncManagedTabMuteState(prefs.enabled, undefined, true),
		saveHushed: hushed => browser.storage.session.set({ [bossHushedKey]: hushed }),
	});

	const settleMuteState = async (enabled: boolean, tabs: tabSnapshot | undefined, force: boolean) => {
		if (enabled) await bossMode.release();
		const managedTabIds = getManagedTabIds();
		if (managedTabIds.length === 0 && appliedMute.size === 0) return;

		const allTabs = tabs?.allTabs ?? await browser.tabs.query({});
		const openTabIds = new Set(allTabs.flatMap(tab => tab.id === undefined ? [] : [tab.id]));
		const mutedNow = new Map(allTabs.flatMap(tab => tab.id === undefined ? [] : [[tab.id, tab.mutedInfo?.muted] as const]));

		const managedOpenTabIds = managedTabIds.filter(tabId => openTabIds.has(tabId));
		const ourMutedTabIds = [...appliedMute].flatMap(([tabId, muted]) => muted && openTabIds.has(tabId) ? [tabId] : []);
		const releasedTabIds = ourMutedTabIds.filter(tabId => !managedOpenTabIds.includes(tabId));

		let watchedTabId: number | undefined;
		if (enabled && managedOpenTabIds.length > 0) {
			const activeTabId = tabs ? tabs.activeTabId : await getActiveTabId();
			if (activeTabId !== undefined && managedOpenTabIds.includes(activeTabId)) {
				watchedTabId = activeTabId;
			}
			if (import.meta.env.FIREFOX && watchedTabId !== undefined) watchedTabId = await tiling?.heard(watchedTabId) ?? watchedTabId;
		}

		const handChanged = (tabId: number) => (
			!force && appliedMute.has(tabId) && Boolean(mutedNow.get(tabId)) !== appliedMute.get(tabId)
		);
		const nextMuteStates = new Map<number, boolean>();
		for (const tabId of releasedTabIds) if (!handChanged(tabId)) nextMuteStates.set(tabId, false);
		for (const tabId of managedOpenTabIds) {
			if (handChanged(tabId)) continue;
			if (enabled) nextMuteStates.set(tabId, tabId !== watchedTabId);
			else if (bossMode.isHushed()) nextMuteStates.set(tabId, true);
			else if (ourMutedTabIds.includes(tabId)) nextMuteStates.set(tabId, false);
		}

		const failedTabIds = new Set<number>();
		await Promise.all(
			[...nextMuteStates].map(async ([tabId, muted]) => {
				if (mutedNow.get(tabId) === muted) return;
				try {
					await browser.tabs.update(tabId, { muted });
				} catch {
					failedTabIds.add(tabId);
				}
			})
		);

		for (const tabId of appliedMute.keys()) {
			if (!openTabIds.has(tabId)) appliedMute.delete(tabId);
			else if (!managedOpenTabIds.includes(tabId) && !failedTabIds.has(tabId)) appliedMute.delete(tabId);
		}
		for (const [tabId, muted] of nextMuteStates) {
			if (failedTabIds.has(tabId) || !managedOpenTabIds.includes(tabId)) continue;
			appliedMute.set(tabId, muted);
		}

		mutedTabIds.clear();
		for (const [tabId, muted] of appliedMute) {
			if (muted) mutedTabIds.add(tabId);
		}
		await persistMutedTabIds();
	};

	const syncManagedTabMuteState = (enabled: boolean, tabs?: tabSnapshot, force = false): Promise<void> => {
		const snapshot = muteSyncsPending === 0 ? tabs : undefined;
		muteSyncsPending += 1;
		const run = muteSyncQueue.then(() => settleMuteState(enabled, snapshot, force));
		muteSyncQueue = run.catch(() => {}).then(() => { muteSyncsPending -= 1; });
		return run;
	};

	const clearHeldSwitch = () => {
		if (heldSwitchTimer) {
			clearTimeout(heldSwitchTimer);
			heldSwitchTimer = null;
		}
		if (!heldSwitch) return;
		heldSwitch = null;
		broadcastScoresUpdated();
	};

	let holdAnnounced = false;
	const withdrawHoldNotice = () => {
		if (!holdAnnounced) return;
		holdAnnounced = false;
		void browser.notifications.clear(switchNotificationId).catch(() => {});
	};

	const clearPendingSwitch = () => {
		withdrawHoldNotice();
		clearHeldSwitch();
		if (pendingSwitchTimer) {
			clearTimeout(pendingSwitchTimer);
			pendingSwitchTimer = null;
		}
		pendingSwitch = null;
	};

	const forgetClosedTab = async (tabId: number, windowClosing = false) => {
		// Quirk: Quitting closes every window one by one, tiled ones included, so closing a tiled window
		// only counts as the user ending Multiview once the Multiview tab has outlived it. The Multiview
		// tab's own window waits as long before the tiles go home, so a quit leaves them for the restart.
		if (import.meta.env.FIREFOX && windowClosing && tabId === multiview.tabId() && await tiling?.active()) {
			await new Promise(resolve => setTimeout(resolve, tileCloseGraceMs));
		}
		if (import.meta.env.FIREFOX && windowClosing && await tiling?.holds(tabId)) {
			setTimeout(() => void stateReady.then(async () => {
				const multiviewTabId = multiview.tabId();
				if (multiviewTabId === null || !await browser.tabs.get(multiviewTabId).then(() => true, () => false)) return;
				if (!await tiling?.drop(tabId)) return;
				if (await multiview.forget(multiviewTabId, Date.now())) await browser.tabs.remove(multiviewTabId).catch(() => {});
				await syncManagedTabMuteState(prefs.enabled);
			}).catch(err => logWarn('Failed to end Multiview after its window closed.', err)), tileCloseGraceMs);
		} else if (import.meta.env.FIREFOX) {
			await tiling?.drop(tabId);
		}
		if (await multiview.forget(tabId, Date.now())) await syncManagedTabMuteState(prefs.enabled);
		if (rememberedTabs && !windowClosing) rememberedTabs = withoutHeldTab(rememberedTabs, tabId);
		const hadRegistration = tabRegistry.some(reg => reg.tabId === tabId);
		const wasStandby = standbyStreamTabId === tabId;
		const wasMuted = mutedTabIds.delete(tabId);
		appliedMute.delete(tabId);
		if (!hadRegistration && !wasStandby && !wasMuted) return;

		if (hadRegistration) tabRegistry = tabRegistry.filter(reg => reg.tabId !== tabId);
		if (wasStandby) {
			standbyStreamTabId = null;
			onStandbyStream = false;
		}
		if (pendingSwitch?.tabId === tabId || heldSwitch?.tabId === tabId) clearPendingSwitch();

		try {
			await browser.storage.session.set({ tabRegistry, standbyStreamTabId, mutedTabIds: [...mutedTabIds], appliedMute: Object.fromEntries(appliedMute) });
		} catch (err) {
			logWarn('Failed to persist state after a tab closed.', err);
		}
		if (!windowClosing) rememberSoon();
		if (hadRegistration || wasStandby) broadcastScoresUpdated();
	};

	// Quirk: MV3 tears the service worker down whenever it goes idle, so tabs close with no onRemoved
	// listener alive to hear it and the registry comes back from session storage still pointing
	// at them.
	const reconcileClosedTabs = async () => {
		const openTabIds = await getOpenTabIds();
		if (openTabIds.size === 0) return;

		const trackedTabIds = new Set([
			...tabRegistry.map(reg => reg.tabId),
			...mutedTabIds,
			...(standbyStreamTabId !== null ? [standbyStreamTabId] : []),
			...(multiview.tabId() !== null ? [multiview.tabId()!] : []),
		]);
		for (const tabId of trackedTabIds) {
			if (!openTabIds.has(tabId)) await forgetClosedTab(tabId);
		}
	};

	const shownTarget = (gameId: string, reason?: string) => {
		const onDvr = playingOnDvr().find(({ game }) => game.id === gameId);
		if (onDvr) return { game: onDvr.game, reason: onDvr.score?.reason, current: onDvr.score };
		const cutoff = streamCutoff();
		const liveGame = games.find(g => g.id === gameId);
		if (cutoff === null) return { game: liveGame, reason, current: currentScores.find(live => live.gameId === gameId && live.reason === reason) };
		const frame = streamDelay.frameFor(gameId, cutoff);
		return { game: frame?.game ?? liveGame, reason: frame?.score?.reason, current: frame?.score };
	};

	const describeSwitchTarget = (gameId: string, switchReason?: string) => {
		const { game, reason, current } = shownTarget(gameId, switchReason);
		const [first, second] = game ? teamsInOrder(game) : [];
		const score = first && second
			? `${first.abbreviation} ${first.score}–${second.score} ${second.abbreviation}`
			: getGameLabel(gameId);
		const locale = displayLocale();
		const spoken = reason ? speakReason({ reason, breakdown: current?.breakdown }, i18n.t, locale) : undefined;
		return { score, venue: game?.venueName, said: spoken ? capitalizeReason(spoken, locale) : undefined };
	};

	const announceHold = async ({ gameId, reason, sport }: HeldSwitch) => {
		if (!prefs.notificationsEnabled) return;
		const { score, said } = describeSwitchTarget(gameId, reason);
		const waiting = i18n.t(`notification.heldFor.${sport}`);
		holdAnnounced = true;
		await browser.notifications.create(switchNotificationId, {
			type: 'basic',
			iconUrl: 'icon/128.png',
			title: i18n.t('notification.heldTitle', { score }),
			message: said ? i18n.t('notification.heldWithReason', { reason: said, held: waiting }) : waiting,
		});
	};

	let landing = false;
	const landOnTab = async (tabId: number): Promise<boolean> => {
		if (await getActiveTabId() === tabId) return false;

		const [allTabs, watchedWindow] = await Promise.all([browser.tabs.query({}), browser.windows.getLastFocused()]);
		const targetTab = allTabs.find(tab => tab.id === tabId);
		if (!targetTab || !prefs.enabled) return false;

		const leftTabId = sinceYouLeft.watchedTabId();
		sinceYouLeft.switchTo(tabId);
		landing = true;
		try {
			await browser.tabs.update(tabId, { active: true });
		} catch (err) {
			sinceYouLeft.switchTo(leftTabId);
			logWarn(`Failed to switch to tab ${tabId}.`, err);
			return false;
		} finally {
			landing = false;
		}
		if (targetTab.windowId !== undefined) {
			try {
				await bringWindowForward(targetTab.windowId, watchedWindow);
			} catch (err) {
				logWarn(`Failed to bring the window for tab ${tabId} forward.`, err);
			}
		}
		return true;
	};

	const gameIdsOn = (tabId: number | undefined): string[] => (
		multiview.lineupFor(tabId)?.boxes.map(box => box.gameId) ?? tabRegistry.filter(reg => reg.tabId === tabId).map(reg => reg.gameId)
	);

	const gamesShownOn = (tabId: number | undefined): Game[] => withoutDvr(gameIdsOn(tabId).flatMap(id => shownTarget(id).game ?? []));

	const catchUpOnArrival = async (leaving: Game[], gameId: string | undefined) => {
		if (!prefs.sinceYouLeft) return null;
		await sinceYouLeft.leave(leaving.filter(game => game.id !== gameId));
		const catchUp = await sinceYouLeft.arrive(gameId && !dvr.isOn(gameId) ? shownTarget(gameId).game : undefined);
		broadcastScoresUpdated();
		return catchUp;
	};

	const noteWatchedTab = async (tabId: number) => {
		if (!prefs.sinceYouLeft) return;
		const seenTabId = import.meta.env.FIREFOX ? await tiling?.seenAs(tabId) ?? tabId : tabId;
		await sinceYouLeft.lookAt(seenTabId, gamesShownOn);
	};

	const executeSwitch = async (tabId: number, gameId?: string, reason?: string, waitedFor?: PlayBreakSport): Promise<boolean> => {
		const leavingTabId = (gameId && prefs.notificationsEnabled) || prefs.sinceYouLeft ? await getActiveTabId() : undefined;
		const delayedLeft = gameId && prefs.notificationsEnabled && leavingTabId !== undefined
			? findDelayedGameLeft(withoutDvr(games), tabRegistry.find(reg => reg.tabId === leavingTabId)?.gameId, gameId)
			: undefined;
		const leaving = gamesShownOn(leavingTabId);
		if (!await landOnTab(tabId)) return false;
		if (gameId) setLastSwitchTime(Date.now());
		await syncManagedTabMuteState(prefs.enabled, undefined, true);
		if (gameId) await recordSuccessfulSwitchForReviewPrompt(lastSwitchTime);
		const catchUp = await catchUpOnArrival(leaving, gameId);

		if (prefs.notificationsEnabled) {
			holdAnnounced = false;
			if (!gameId) {
				await browser.notifications.create(switchNotificationId, {
					type: 'basic',
					iconUrl: 'icon/128.png',
					title: i18n.t('notification.standbyTitle'),
					message: i18n.t('notification.standbyMessage'),
				});
			} else {
				const { score: scoreTitle, venue, said } = describeSwitchTarget(gameId, reason);
				const switched = venue
					? (said ? i18n.t('notification.switchedMessageWithReason', { reason: said, venue }) : i18n.t('notification.switchedMessage', { venue }))
					: (said ? i18n.t('notification.switchedMessageWithReasonNoVenue', { reason: said }) : i18n.t('notification.switchedMessageNoVenue'));
				const lead = delayedLeft
					? describeDelayLeft(delayedLeft, i18n.t)
					: waitedFor ? i18n.t(`notification.waitedFor.${waitedFor}`) : undefined;
				const afterBreak = lead ? i18n.t('notification.afterBreak', { waited: lead, message: switched }) : switched;
				const shown = shownTarget(gameId).game;
				const caughtUp = catchUp && shown ? describeCatchUp(catchUp, shown, i18n.t) : undefined;
				const message = caughtUp ? i18n.t('notification.withCatchUp', { catchUp: caughtUp, message: afterBreak }) : afterBreak;

				await browser.notifications.create(switchNotificationId, {
					type: 'basic',
					iconUrl: 'icon/128.png',
					title: i18n.t('notification.switchedTitle', { score: scoreTitle }),
					message,
				});
			}
		}
		return true;
	};

	let watchingCookies = false;
	const frameCookies = createFrameCookies({
		readCookies: site => browser.cookies.getAll({ domain: site }),
		sessionRuleIds: async () => (await browser.declarativeNetRequest.getSessionRules()).map(rule => rule.id),
		updateSessionRules: options => browser.declarativeNetRequest.updateSessionRules(options),
	});
	// Quirk: frames nested inside a box never get a site's SameSite=Lax login cookies, so a sign-in check
	// run in one (Xfinity's) lands on a sign-in page unless the Multiview tab sends them itself.
	const shareFrameCookies = async (tabId: number, urls: string[]) => {
		if (!watchingCookies) {
			browser.cookies.onChanged.addListener(({ cookie }) => frameCookies.cookieChanged(cookie.domain));
			watchingCookies = true;
		}
		return frameCookies.share(tabId, urls);
	};

	const tiling = import.meta.env.FIREFOX ? createMultiviewTiling({
		load: async () => (await browser.storage.session.get({ [multiviewTilesKey]: null }))[multiviewTilesKey]
			?? (await browser.storage.local.get({ [multiviewTilesKey]: null }))[multiviewTilesKey],
		save: async record => {
			await Promise.all([
				browser.storage.session.set({ [multiviewTilesKey]: record }),
				browser.storage.local.set({ [multiviewTilesKey]: record && withoutPrivateTiles(record) }),
			]);
		},
		loadStranded: async () => (await browser.storage.session.get({ [strandedTilesKey]: null }))[strandedTilesKey],
		saveStranded: async stranded => browser.storage.session.set({ [strandedTilesKey]: stranded }),
		placeOf: async tabId => {
			const { windowId, index, url, pinned, incognito } = await browser.tabs.get(tabId);
			return windowId === undefined ? null : { windowId, index, url, pinned, incognito };
		},
		boundsOf: async windowId => {
			const { left, top, width, height } = await browser.windows.get(windowId);
			return left === undefined || top === undefined || width === undefined || height === undefined ? null : { left, top, width, height };
		},
		watchedTabId: getActiveTabId,
		openWindow: async (tabId, rect) => (await browser.windows.create({ tabId, type: 'popup', ...rect }))?.id,
		placeWindow: async (windowId, rect) => {
			await browser.windows.update(windowId, rect);
		},
		// Quirk: Firefox unpins a tab that changes window, and ignores a move that would mix pinned and unpinned
		// tabs while still reporting success.
		moveHome: async (tabId, { windowId, index, pinned }) => {
			try {
				if (pinned) {
					await browser.tabs.move(tabId, { windowId, index: -1 });
					await browser.tabs.update(tabId, { pinned: true });
				}
				const pinnedCount = pinned ? 0 : (await browser.tabs.query({ windowId, pinned: true })).length;
				await browser.tabs.move(tabId, { windowId, index: Math.max(index, pinnedCount) });
				return (await browser.tabs.get(tabId)).windowId === windowId;
			} catch {
				return browser.tabs.get(tabId).then(() => false, () => true);
			}
		},
		gather: async tabIds => {
			// Quirk: Firefox ignores windowTypes in windows.getLastFocused and would hand back a tiled window.
			const normal = await browser.windows.getAll({ windowTypes: ['normal'] }).catch(() => []);
			const tabs = await Promise.all(tabIds.map(tabId => browser.tabs.get(tabId).catch(() => null)));
			for (const isPrivate of [false, true]) {
				const alike = tabs.flatMap(tab => (tab?.id !== undefined && Boolean(tab.incognito) === isPrivate ? [tab.id] : []));
				if (alike.length === 0) continue;
				const homes = normal.filter(window => Boolean(window.incognito) === isPrivate);
				const windowId = (homes.find(window => window.focused) ?? homes[0])?.id ?? (await browser.windows.create({ tabId: alike[0] }))?.id;
				if (windowId !== undefined) await browser.tabs.move(alike, { windowId, index: -1 });
			}
		},
		findTile: async ({ tabId, windowId, url }) => {
			const popups = await browser.windows.getAll({ populate: true, windowTypes: ['popup'] });
			const single = popups.flatMap(popup => (popup.tabs?.length === 1 && popup.tabs[0] ? [{ windowId: popup.id, tab: popup.tabs[0] }] : []));
			const same = single.find(entry => entry.windowId === windowId && entry.tab.id === tabId);
			return (same ?? single.find(entry => url !== undefined && entry.tab.url === url))?.tab.id ?? null;
		},
	}) : undefined;

	const multiview = createMultiview({
		createTab: async ({ url, windowId, index }) => (
			await browser.tabs.create({ url: browser.runtime.getURL(url as '/multiview.html'), active: false, windowId, index })
		).id,
		moveTab: async (tabId, { windowId, index }) => {
			await browser.tabs.move(tabId, { windowId, index: index ?? -1 });
		},
		removeTab: tabId => browser.tabs.remove(tabId),
		// Quirk: Firefox builds relay each game tab's own video into the page instead of framing the site
		// (wxt.config.ts), so they have no frame rules to set and tell the page which tab feeds each box.
		// A site whose video is protected can't be relayed, so the game tabs tile in windows of their own.
		allowFrames: async tabId => {
			if (import.meta.env.FIREFOX) return;
			await browser.declarativeNetRequest.updateSessionRules({
				removeRuleIds: [tabId],
				addRules: [{
					id: tabId,
					priority: 1,
					action: {
						type: 'modifyHeaders' as Browser.declarativeNetRequest.RuleActionType,
						responseHeaders: [
							{ header: 'x-frame-options', operation: 'remove' as Browser.declarativeNetRequest.HeaderOperation },
							{ header: 'content-security-policy', operation: 'remove' as Browser.declarativeNetRequest.HeaderOperation },
						],
					},
					condition: { tabIds: [tabId], resourceTypes: ['sub_frame' as Browser.declarativeNetRequest.ResourceType] },
				}],
			});
			const registered = await browser.scripting.getRegisteredContentScripts({ ids: [multiviewFrameScriptId] });
			if (registered.length > 0) return;
			const frameScript = {
				id: multiviewFrameScriptId,
				js: [multiviewFrameScriptPath.slice(1)],
				matches: ['<all_urls>'],
				allFrames: true,
				runAt: 'document_start',
				persistAcrossSessions: false,
			} satisfies Browser.scripting.RegisteredContentScript;
			// Quirk: Chrome before 119 throws on matchOriginAsFallback as an unknown property, so those
			// builds register without it and miss only the players that load into about:blank frames.
			await browser.scripting.registerContentScripts([{ ...frameScript, matchOriginAsFallback: true }])
				.catch(() => browser.scripting.registerContentScripts([frameScript]));
		},
		forbidFrames: async tabId => {
			if (import.meta.env.FIREFOX) {
				if (await tiling?.release(tabId)) void syncManagedTabMuteState(prefs.enabled);
				return;
			}
			await frameCookies.stop().catch(() => {});
			await browser.declarativeNetRequest.updateSessionRules({ removeRuleIds: [tabId] });
			await browser.scripting.unregisterContentScripts({ ids: [multiviewFrameScriptId] }).catch(() => {});
		},
		broadcast: bare => {
			const lineup = withDvrTargets(bare);
			const tabId = multiview.tabId();
			if (tabId === null) return;
			if (import.meta.env.FIREFOX) {
				const relayed = withRelayTabIds(lineup, tabRegistry);
				void tiling?.follow(relayed).then(async ({ tiled, heardChanged }) => {
					browser.runtime.sendMessage({ type: 'MULTIVIEW_UPDATED', tabId, ...(tiled ? lineup : relayed) } satisfies ExtensionMessage).catch(() => {});
					if (heardChanged) await syncManagedTabMuteState(prefs.enabled);
				}).catch(err => logWarn('Failed to tile the Multiview games.', err));
				return;
			}
			shareFrameCookies(tabId, lineup.boxes.map(box => box.url))
				.catch(err => logWarn('Failed to share sign-in cookies with the Multiview tab.', err))
				.finally(() => browser.runtime.sendMessage({ type: 'MULTIVIEW_UPDATED', tabId, ...lineup } satisfies ExtensionMessage).catch(() => {}));
		},
		reveal: async (tabId, lineup) => {
			const leaving = prefs.sinceYouLeft ? gamesShownOn(await getActiveTabId()) : [];
			if (!await (import.meta.env.FIREFOX && await tiling?.active() ? prefs.enabled && tiling?.raise() : landOnTab(tabId))) return false;
			sinceYouLeft.switchTo(tabId);
			setLastSwitchTime(Date.now());
			await syncManagedTabMuteState(prefs.enabled, undefined, true);
			if (prefs.sinceYouLeft) {
				const boxed = lineup.boxes.map(box => box.gameId);
				await sinceYouLeft.leave(leaving.filter(game => !boxed.includes(game.id)));
				await sinceYouLeft.watch(boxed);
				broadcastScoresUpdated();
			}
			if (prefs.notificationsEnabled) {
				holdAnnounced = false;
				await browser.notifications.create(switchNotificationId, {
					type: 'basic',
					iconUrl: 'icon/128.png',
					title: i18n.t('notification.multiviewTitle'),
					message: lineup.boxes.map(box => getGameLabel(box.gameId)).join(' · '),
				});
			}
			return true;
		},
		leaveTo: import.meta.env.FIREFOX
			? async (tabId, gameId) => {
				await tiling?.release();
				return executeSwitch(tabId, gameId, currentScores.find(score => score.gameId === gameId)?.reason);
			}
			: async (tabId, gameId) => {
				await dvrFollower.giveBack(gameId);
				return executeSwitch(tabId, gameId, currentScores.find(score => score.gameId === gameId)?.reason);
			},
		save: stored => browser.storage.session.set({ [multiviewStateKey]: stored }),
	});

	const withDvrTargets = (lineup: MultiviewLineup): MultiviewLineup => (import.meta.env.FIREFOX ? lineup : {
		...lineup,
		boxes: lineup.boxes.map(box => {
			const dvrTarget = dvrFollower.targetOf(box.gameId);
			return dvrTarget ? { ...box, dvrTarget } : box;
		}),
	});

	const multiviewReady = async (): Promise<boolean> => {
		if (!prefs.multiviewEnabled || !prefs.enabled) return false;
		if (!isMultiviewBuild(browser.runtime.getManifest())) return false;
		return browser.permissions.contains(multiviewPermissions).catch(() => false);
	};

	let rememberedRecord = '';
	const rememberTabsNow = async () => {
		rememberTimer = null;
		const now = Date.now();
		const tabs = openTabsOf(await browser.tabs.query({}));
		const tabIds = new Set(tabs.map(tab => tab.id));
		const gameIds = new Set(tabRegistry.filter(reg => tabIds.has(reg.tabId)).map(reg => reg.gameId));
		for (const { id, league } of knownGames()) if (gameIds.has(id)) leagueByGameId.set(id, league);
		const multiviewTabId = multiview.tabId();
		const memory = withHeldTabs(rememberTabs({
			registry: tabRegistry,
			standbyTabId: standbyStreamTabId,
			multiview: multiviewTabId === null ? null : { tabId: multiviewTabId, stored: multiview.snapshot(gameIds) },
			mutedTabIds,
			tabs,
			leagueOf: gameId => leagueByGameId.get(gameId),
			now,
		}), rememberedTabs);
		const record = JSON.stringify({ ...memory, seenAt: 0 });
		if (record === rememberedRecord && now - rememberedAt < rememberHeartbeatMs) return;
		await browser.storage.local.set({ [tabMemoryKey]: memory });
		rememberedRecord = record;
		rememberedAt = now;
	};

	const rememberSoon = () => {
		if (!rememberingTabs || rememberTimer) return;
		rememberTimer = setTimeout(() => {
			void rememberTabsNow().catch(err => logWarn('Failed to remember which tabs ArenaSwap manages.', err));
		}, rememberDelayMs);
	};

	const persistTabState = () => browser.storage.session.set({
		tabRegistry,
		standbyStreamTabId,
		[missingTabsKey]: missingTabs,
		mutedTabIds: [...mutedTabIds],
		appliedMute: Object.fromEntries(appliedMute),
	});

	const settleTabChange = async () => {
		await persistTabState();
		await syncManagedTabMuteState(prefs.enabled);
		rememberSoon();
		broadcastScoresUpdated();
	};

	const hasAnswered = (league?: LeagueId): boolean => prefs.enabledLeagues
		.filter(id => league === undefined || id === league)
		.every(id => polledFinals.has(id) && wideSlateLeagues.has(id));

	const settleRestore = async () => {
		if (rememberedTabs) return;
		await browser.storage.session.set({ [sessionAliveKey]: true }).catch(() => {});
	};

	const restoreRememberedTabs = async () => {
		if (!rememberedTabs || demoMode) return;
		const slate = await channelSlate();
		const open = openTabsOf(await browser.tabs.query({}));
		if (!rememberedTabs) return;
		const plan = planRestore({
			memory: rememberedTabs,
			open,
			games: [...slate, ...[...polledFinals.values()].flat(), ...playingOnDvr().map(({ game }) => game)],
			registry: tabRegistry,
			standbyTabId: standbyStreamTabId,
			multiviewTabId: multiview.tabId(),
			hasAnswered,
			now: Date.now(),
		});
		rememberedTabs = plan.held;
		tabRegistry = [...tabRegistry, ...plan.registry];
		if (plan.standbyTabId !== null) standbyStreamTabId = plan.standbyTabId;
		for (const tabId of plan.mutedTabIds) {
			appliedMute.set(tabId, true);
			mutedTabIds.add(tabId);
		}
		missingTabs = [...missingTabs, ...plan.missing];
		if (plan.multiview) {
			const resumed = await multiviewReady() && await multiview.resume(plan.multiview.stored, plan.multiview.tabId, Date.now());
			if (!resumed) await browser.tabs.remove(plan.multiview.tabId).catch(() => {});
		}
		const restored = plan.registry.length + (plan.standbyTabId === null ? 0 : 1);
		if (restored === 0 && plan.missing.length === 0 && plan.held) return;
		await countRestoredTabs(restored);
		await settleTabChange();
		await settleRestore();
	};

	const claimRestoredTab = async (tab: OpenTab) => {
		await tabsRestored;
		if (missingTabs.length === 0 || standbyStreamTabId === tab.id || tabRegistry.some(reg => reg.tabId === tab.id)) return;
		missingTabs = stillMissing(missingTabs, watchableGames(), tabRegistry, Date.now(), hasAnswered());
		const claim = claimLateTab(missingTabs, tab);
		if (!claim) return;
		missingTabs = claim.rest;
		const { entry } = claim;
		if (entry.gameId === undefined) {
			standbyStreamTabId ??= tab.id;
		} else {
			tabRegistry = [...tabRegistry, registrationFor(tab.id, { ...entry, gameId: entry.gameId })];
		}
		await settleTabChange();
	};

	const reopenMissingTabs = async () => {
		await tabsRestored;
		const reopening = stillMissing(missingTabs, watchableGames(), tabRegistry, Date.now());
		missingTabs = stillMissing(missingTabs, watchableGames(), tabRegistry, Date.now(), hasAnswered()).filter(entry => !reopening.includes(entry));
		for (const entry of reopening) {
			const tab = await browser.tabs.create({ url: entry.url, active: false }).catch(err => {
				logWarn(`Failed to reopen ${entry.url}.`, err);
				return undefined;
			});
			if (tab?.id === undefined) continue;
			if (entry.gameId === undefined) {
				standbyStreamTabId ??= tab.id;
			} else {
				tabRegistry = [...tabRegistry, registrationFor(tab.id, { ...entry, gameId: entry.gameId })];
			}
		}
		clearPendingSwitch();
		await settleTabChange();
	};

	const canBox = (gameId: string): boolean => !dvr.isOn(gameId) || dvrFollower.canBox(gameId);

	const runMultiview = async (pass: switchPass, activeTabId: number, openTabIds: Set<number>): Promise<multiviewOutcome> => {
		if (!await multiviewReady()) {
			if (multiview.tabId() !== null) await multiview.stop();
			return { active: false, settled: false };
		}
		const tabsById = new Map((pass.tabs?.allTabs ?? []).flatMap(tab => tab.id === undefined ? [] : [[tab.id, tab] as const]));
		const watched = tabsById.get(activeTabId);
		const multiviewBefore = multiview.tabId();
		const outcome = await multiview.update({
			candidates: tabRegistry
				.filter(reg => openTabIds.has(reg.tabId) && canBox(reg.gameId))
				.map(reg => ({ ...reg, url: tabsById.get(reg.tabId)?.url })),
			scores: pass.scores.filter(({ gameId }) => stuckSince[gameId] === undefined && canBox(gameId)),
			games: pass.liveGames.filter(({ id }) => canBox(id)),
			prefs,
			activeTabId,
			besideTab: watched && watched.id !== multiview.tabId() ? { windowId: watched.windowId, index: watched.index } : undefined,
			lastSwitchTime,
			now: pass.now,
		});
		const openedTabId = multiview.tabId();
		if (openedTabId !== multiviewBefore || outcome.settled) rememberSoon();
		if (!outcome.settled && openedTabId !== null && !tabsById.has(openedTabId)) {
			await syncManagedTabMuteState(prefs.enabled);
			return { ...outcome, settled: outcome.active };
		}
		return outcome;
	};

	const resolveSwitchTarget = (openTabIds: Set<number>, activeTabId: number) => {
		const leavingStandby = prefs.standbyStreamEnabled && activeTabId === usableStandbyTabId(standbyStreamTabId, openTabIds, tabRegistry);
		const scores = [...switchableScores(currentScores), ...dvrScores(activeTabId)];
		return chooseSwitchTarget({
			registry: tabRegistry.filter(reg => openTabIds.has(reg.tabId)),
			scores: leavingStandby ? scores.filter(score => clearsStandby(score, prefs.standbyStreamThreshold)) : scores,
			activeTabId,
			sensitivity: prefs.sensitivity,
			cooldownSeconds: prefs.cooldownSeconds,
			lastSwitchTime,
			now: Date.now(),
		});
	};

	const runPendingSwitch = async () => {
		const queuedSwitch = pendingSwitch;
		pendingSwitchTimer = null;
		pendingSwitch = null;
		if (!queuedSwitch || !prefs.enabled) return;

		const activeTabId = await getActiveTabId();
		if (activeTabId === undefined) return;

		const openTabIds = await getOpenTabIds();

		if (prefs.standbyStreamEnabled && usableStandbyTabId(standbyStreamTabId, openTabIds, tabRegistry) !== null) {
			const registeredGameIds = new Set(
				tabRegistry.filter(reg => openTabIds.has(reg.tabId)).map(reg => reg.gameId)
			);
			const registeredScores = [...switchableScores(currentScores), ...dvrScores(activeTabId)].filter(s => registeredGameIds.has(s.gameId));
			if (registeredScores.length > 0 && everyGameBelowStandby(registeredScores, prefs.standbyStreamThreshold)) return;
		}

		const target = resolveSwitchTarget(openTabIds, activeTabId);
		if (!target) return;

		await executeSwitch(target.tabId, target.gameId, target.reason, queuedSwitch.waitedFor);
	};

	const executePendingSwitch = async () => {
		try {
			await runPendingSwitch();
		} finally {
			withdrawHoldNotice();
		}
	};

	const queuePendingSwitch = (gameId: string, tabId: number, reason?: string, waitedFor?: PlayBreakSport) => {
		if (pendingSwitchTimer || pendingSwitch) return;

		pendingSwitch = { gameId, tabId, reason, waitedFor };
		pendingSwitchTimer = setTimeout(() => {
			executePendingSwitch().catch(err => logWarn('The queued switch hit a snag.', err));
		}, prefs.switchDelaySeconds * 1000);
	};

	const releaseHeldSwitch = (waitedFor?: PlayBreakSport) => {
		const held = heldSwitch;
		clearHeldSwitch();
		if (held) queuePendingSwitch(held.gameId, held.tabId, held.reason, waitedFor);
	};

	const collegeDirectories: Partial<Record<CollegeLeagueId, ConferenceDirectory>> = {};

	const favoriteTeamIdsIn = (leagueId: LeagueId): string[] => prefs.favoriteTeamIds
		.map(parseFavoriteTeamKey)
		.filter((key): key is NonNullable<typeof key> => key?.leagueId === leagueId)
		.map(key => key.teamId);

	const collegeFetchKey = (): string => JSON.stringify([
		prefs.collegeFilters,
		prefs.favoriteTeamIds.filter(key => isCollegeLeagueId(parseFavoriteTeamKey(key)?.leagueId)),
	]);

	const warmCollegeDirectories = async (): Promise<void> => {
		const needed = prefs.enabledLeagues.filter(isCollegeLeagueId).filter(leagueId => needsConferenceDirectory(
			leagueId,
			resolveCollegeFilter(prefs.collegeFilters, leagueId),
			favoriteTeamIdsIn(leagueId).length > 0,
		));
		await Promise.all(needed.map(async leagueId => {
			try {
				collegeDirectories[leagueId] = await loadConferenceDirectory(leagueId);
			} catch (err) {
				logWarn(`Could not load the ${leagueId} conference list.`, err);
			}
		}));
	};

	const fetchScopeKey = (): string => JSON.stringify([prefs.enabledLeagues.toSorted(), collegeFetchKey()]);

	const keepCollegeGames = (list: Game[]): Game[] => {
		const favoriteTeamIds = new Set(prefs.favoriteTeamIds);
		return filterCollegeGames(list, prefs.collegeFilters, collegeDirectories, game => isFavoriteTeamGame(game, favoriteTeamIds));
	};

	const keepInScope = (list: Game[]): Game[] => {
		const enabledLeagues = new Set(prefs.enabledLeagues);
		return keepCollegeGames(list.filter(game => enabledLeagues.has(game.league)));
	};

	const collegeGroupsFor = (leagueId: LeagueId): string[] => (
		isCollegeLeagueId(leagueId)
			? collegeFetchGroups(leagueId, resolveCollegeFilter(prefs.collegeFilters, leagueId), collegeDirectories[leagueId], favoriteTeamIdsIn(leagueId))
			: []
	);

	const fetchFilteredGames = async (leagues: LeagueId[], options: Parameters<typeof fetchGamesWithLeagueLogos>[1]) => {
		const groupsByLeague = Object.fromEntries(leagues.filter(isCollegeLeagueId).map(leagueId => [leagueId, collegeGroupsFor(leagueId)]));
		const result = await fetchGamesWithLeagueLogos(leagues, { ...options, groupsByLeague });
		const painted = await crestColors.paint(keepCollegeGames(result.games));
		const leaguesOnSlate = [...new Set(painted.map(game => game.league))];
		if (leaguesOnSlate.length === 0) return { ...result, games: painted };
		await loadStoredMonoLogos();
		void ensureMonoLogos(leaguesOnSlate);
		return { ...result, games: paintOnColorLogos(painted, monoLogos) };
	};

	const noteWideSlate = (shedLeagues: readonly LeagueId[]) => {
		for (const id of prefs.enabledLeagues) if (!shedLeagues.includes(id)) wideSlateLeagues.add(id);
	};

	const refreshSlate = async () => {
		await loadSlate();
		const isWaiting = prefs.showUpcomingGames && prefs.enabledLeagues.some(id => !wideSlateLeagues.has(id));
		slateMisses = isWaiting ? slateMisses + 1 : 0;
		if (isWaiting) slateFetchedAt = Date.now() - slateRefreshMs + Math.min(guideSlateRetryMs * 2 ** (slateMisses - 1), guideSlateTtlMs);
	};

	const loadSlate = async () => {
		slateFetchedAt = Date.now();
		if (!prefs.showUpcomingGames && !prefs.keepFinalGames) {
			upcomingGames = [];
			retainedFinalGames = [];
			return;
		}
		try {
			const askedFor = fetchScopeKey();
			const result = await fetchFilteredGames(prefs.enabledLeagues, {
				includeUpcoming: true,
				upcomingDays: prefs.upcomingGamesDays,
				includeFinal: prefs.keepFinalGames,
			});
			if (fetchScopeKey() !== askedFor) return;
			if (prefs.enabledLeagues.length > 0 && result.shedLeagues.length === prefs.enabledLeagues.length) {
				logWarn(`ESPN shed the whole slate (${result.shedLeagues.length} leagues); keeping what we have.`);
				return;
			}
			const heldFor = (list: Game[]): Game[] => keepRefusedLeagues(list, result.shedLeagues);
			if (prefs.showUpcomingGames) noteWideSlate(result.shedLeagues);

			upcomingGames = prefs.showUpcomingGames
				? [...heldFor(upcomingGames).filter(g => !hasMissedItsWindow(g)), ...result.games.filter(g => g.status === 'pre')]
				: [];
			retainedFinalGames = prefs.keepFinalGames
				? [
					...heldFor(retainedFinalGames).filter(game => isWithinFinalRetention(game)),
					...result.games.filter(g => g.status === 'post'),
				]
				: [];
		} catch (err) {
			logWarn('Failed to fetch the slate.', err);
		}
	};

	const refreshStaleSlate = async () => {
		if (Date.now() - slateFetchedAt < slateRefreshMs) return;
		await refreshSlate();
		const live = games.filter(g => g.status === 'in');
		games = [...live, ...slateBeside(live, [...upcomingGames, ...liveRetainedFinals()])];
	};

	const holdGuideSlate = (outcome: guideSlateOutcome) => {
		guideSlateRefused = outcome.refused;
		if (!outcome.write) {
			guideRetryAfter = Date.now() + outcome.holdMs;
			return;
		}
		guideSlate = outcome.games;
		guideSlateAt = Date.now();
		guideSlateHoldMs = outcome.holdMs;
		guideRetryAfter = 0;
	};

	const fetchGuideSlate = async (): Promise<GuideSlate> => {
		try {
			const askedFor = fetchScopeKey();
			const result = await fetchFilteredGames(prefs.enabledLeagues, {
				includeUpcoming: true,
				upcomingDays: Math.max(prefs.upcomingGamesDays, guideMinUpcomingDays),
				includeFinal: true,
			});
			if (fetchScopeKey() !== askedFor) return await fetchGuideSlate();
			const outcome = resolveGuideSlate(guideSlate, result.games, prefs.enabledLeagues, result.shedLeagues);
			holdGuideSlate(outcome);
			noteWideSlate(result.shedLeagues);
			noteGameEnds(result.games);
			void fillMissingDurations(result.games);
			return {
				games: outcome.games,
				refused: outcome.refused,
				leagueLogos: result.leagueLogos,
				monoLogos: await ensureMonoLogos(prefs.enabledLeagues),
				gameBoosts,
				endTimes: gameEndTimes(endRecords),
			};
		} catch (err) {
			logWarn('Failed to fetch the guide slate.', err);
			const outcome = resolveGuideSlateFailure(guideSlate);
			holdGuideSlate(outcome);
			return { games: outcome.games, refused: outcome.refused, leagueLogos, monoLogos, gameBoosts, endTimes: gameEndTimes(endRecords) };
		}
	};

	const mergeGuideSlate = (fresh: Game[]) => {
		if (guideSlateAt === 0) return;
		const freshIds = new Set(fresh.map(g => g.id));
		guideSlate = [...guideSlate.filter(g => !freshIds.has(g.id) && !hasMissedItsWindow(g)), ...fresh];
	};

	const liveRetainedFinals = (): Game[] => (
		prefs.keepFinalGames ? retainedFinalGames.filter(g => isWithinFinalRetention(g)) : []
	);

	const pollFetchOptions = { includeUpcoming: false, includeFinal: true } as const;

	const displayableGames = (fetched: Game[]): Game[] => (
		prefs.keepFinalGames ? fetched : fetched.filter(game => game.status !== 'post')
	);

	const knownGames = (): Game[] => {
		const byId = new Map<string, Game>();
		for (const game of [...guideSlate, ...upcomingGames, ...games]) byId.set(game.id, game);
		return [...byId.values()];
	};

	const watchableGames = (): Game[] => [...knownGames(), ...playingOnDvr().map(({ game }) => game)];

	const channelSlate = async (): Promise<Game[]> => {
		const guideHeld = guideSlateAt !== 0 && Date.now() - guideSlateAt < guideSlateHoldMs;
		if (!prefs.showUpcomingGames && !guideHeld && Date.now() >= guideRetryAfter) {
			guideSlateRequest ??= fetchGuideSlate().finally(() => { guideSlateRequest = null; });
			await guideSlateRequest;
		}
		return knownGames();
	};

	const announceChannelRollover = async ({ tabId, fromGame, toGame, network }: ChannelRollover) => {
		if (!prefs.notificationsEnabled) return;
		await browser.notifications.create(channelRolloverNotificationId(tabId), {
			type: 'basic',
			iconUrl: 'icon/128.png',
			title: network
				? i18n.t('notification.channelRolloverTitle', { matchup: matchupOf(toGame), network })
				: i18n.t('notification.channelRolloverTitleAnyNetwork', { matchup: matchupOf(toGame) }),
			message: i18n.t('notification.channelRolloverMessage', { finished: matchupOf(fromGame) }),
		});
	};

	const rollChannelTabs = async (finishedGames: Game[], openTabIds: Set<number>) => {
		const registeredIds = new Set(tabRegistry.map(reg => reg.gameId));
		if (!finishedGames.some(game => registeredIds.has(game.id) && game.tvNetworks?.length)) return;

		const slate = await channelSlate();
		const rollovers = resolveChannelRollovers({
			registry: tabRegistry,
			finishedGames,
			games: slate,
			openTabIds,
			now: Date.now(),
		});
		if (rollovers.length === 0) return;

		const rolledTabIds = new Set(rollovers.map(rollover => rollover.tabId));
		tabRegistry = applyChannelRollovers(tabRegistry, rollovers);
		if ((pendingSwitch && rolledTabIds.has(pendingSwitch.tabId)) || (heldSwitch && rolledTabIds.has(heldSwitch.tabId))) clearPendingSwitch();
		try {
			await browser.storage.session.set({ tabRegistry });
		} catch (err) {
			logWarn('Failed to persist the registry after moving channel tabs.', err);
		}
		rememberSoon();
		const announce = async () => {
			for (const rollover of rollovers) {
				try {
					await announceChannelRollover(rollover);
				} catch (err) {
					logWarn(`Failed to announce the channel move for tab ${rollover.tabId}.`, err);
				}
			}
		};
		if (prefs.switchDelaySeconds > 0) setTimeout(() => void announce(), prefs.switchDelaySeconds * 1000);
		else await announce();
	};

	const nudgeChannelPicks = async (liveGames: Game[]) => {
		if (!prefs.notificationsEnabled || demoMode) return;
		const registered = new Set(tabRegistry.map(reg => reg.gameId));
		const closing = liveGames.filter(game => registered.has(game.id) && game.tvNetworks?.length && computeGameProgress(game) >= finalStretchProgress);
		if (closing.length === 0) return;

		const stored = await browser.storage.session.get({ [channelNudgedKey]: [] });
		const remembered = stored[channelNudgedKey];
		const nudged = new Set(Array.isArray(remembered) ? remembered.filter((id): id is string => typeof id === 'string') : []);
		const nudges = channelNudges(tabRegistry, closing, await channelSlate(), nudged);
		if (nudges.length === 0) return;

		const locale = displayLocale();
		for (const { game, slot } of nudges) {
			nudged.add(game.id);
			const time = new Date(slot.startsAt).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
			try {
				await browser.notifications.create(`${channelPickNotificationPrefix}${game.id}`, {
					type: 'basic',
					iconUrl: 'icon/128.png',
					title: slot.network
						? i18n.t('notification.channelPickTitle', { network: slot.network })
						: i18n.t('notification.channelPickTitleAnyNetwork'),
					message: i18n.t('notification.channelPickMessage', { matchup: matchupOf(game), time }),
				});
			} catch (err) {
				logWarn(`Failed to ask for the next game on the channel after ${game.id}.`, err);
			}
		}
		await browser.storage.session.set({ [channelNudgedKey]: [...nudged] });
	};

	const settleFinishedTabs = async (finishedGames: Game[], tabs: tabSnapshot) => {
		if (demoMode) return;
		const finishedGameIds = new Set(finishedGames.map(game => game.id));
		if (!tabRegistry.some(reg => finishedGameIds.has(reg.gameId))) return;

		await rollChannelTabs(finishedGames, tabIdsOf(tabs));
		await releaseFinishedTabs(finishedGames, tabs);
	};

	const releaseFinishedTabs = async (finishedGames: Game[], tabs: tabSnapshot) => {
		if (demoMode || prefs.finishedTabAction === 'keep') return;
		const resolutions = resolveFinishedTabs({
			registry: tabRegistry,
			action: prefs.finishedTabAction,
			finishedGameIds: new Set(finishedGames.map(game => game.id)),
			openTabIds: tabIdsOf(tabs),
			activeTabIds: activeTabIdsOf(tabs),
			...describeOpenWindows(tabs.allTabs),
		});
		if (resolutions.length === 0) return;

		const releasedTabIds = new Set(resolutions.map(resolution => resolution.tabId));
		tabRegistry = tabRegistry.filter(reg => !releasedTabIds.has(reg.tabId));
		if ((pendingSwitch && releasedTabIds.has(pendingSwitch.tabId)) || (heldSwitch && releasedTabIds.has(heldSwitch.tabId))) clearPendingSwitch();

		let closed = 0;
		for (const resolution of resolutions.filter(entry => entry.close)) {
			try {
				await browser.tabs.remove(resolution.tabId);
				closed++;
			} catch (err) {
				logWarn(`Failed to close tab ${resolution.tabId} after its game finished.`, err);
			}
		}

		try {
			await browser.storage.session.set({ tabRegistry });
		} catch (err) {
			logWarn('Failed to persist the registry after handing tabs back.', err);
		}
		rememberSoon();
		await recordFinishedTabNotice(resolutions.length - closed, closed);
	};

	const scoreRecording = (tape: readonly TapeFrame[]) => {
		const slateRivalries = rivalriesOnSlate(tape.slice(0, 1).map(frame => frame.game), prefs, rivalryIndex);
		return scoreTape(tape, input => liveScoreFor(input, prefs, gameBoosts[input.game.id] ?? 0, rivalryIndex.favorites, slateRivalries));
	};

	const rateMissedGame = async (game: Game) => {
		const tape = await rebuildFinished(game) ?? [];
		const samples = scoreRecording(tape).flatMap(({ at, score }) => (score ? [{ timestamp: at, total: score.total }] : []));
		await finalScores.rateRebuilt(game.id, samples, Date.now());
		announceHidingChange();
	};

	const lookUpAgain = (game: GameLookup): Promise<Game | undefined> => (
		fetchGameAgain(game, isCollegeLeagueId(game.league) ? collegeGroupsFor(game.league) : undefined)
	);

	const findFinished = async (wanted: GameLookup): Promise<Game | undefined> => {
		const known = [...dvr.finishedGames(demoMode), ...games, ...retainedFinalGames, ...guideSlate, ...[...polledFinals.values()].flat()]
			.find(game => game.id === wanted.id && game.status === 'post');
		if (known || demoMode) return known;
		const found = await lookUpAgain(wanted);
		return found?.status === 'post' ? found : undefined;
	};

	const checkDvr = async (wanted: GameLookup): Promise<boolean> => {
		const game = await findFinished(wanted);
		return game !== undefined && dvrPlayer.canPlay(game.id, () => rebuildFinished(game));
	};

	const startDvr = async (wanted: GameLookup) => {
		const known = [...knownGames(), ...retainedFinalGames].find(({ id }) => id === wanted.id);
		const game = known ?? (demoMode ? undefined : await lookUpAgain(wanted));
		if (!game) return;
		await dvr.start(game, Date.now());
		clearPendingSwitch();
		announceHidingChange();
	};

	const keepDvrTime = () => {
		const now = Date.now();
		const isRunning = dvr.playing(demoMode).some(({ game, place }) => !place.paused || dvrFollower.mayResume(game.id, now));
		if (isRunning && dvrTimer === null) dvrTimer = setInterval(() => void advanceDvr().catch(err => logWarn('The DVR games hit a snag.', err)), dvrBeatMs);
		if (!isRunning && dvrTimer !== null) {
			clearInterval(dvrTimer);
			dvrTimer = null;
		}
		refreshKeepAwake();
	};

	const followVideos = () => dvrFollower.followAll(dvr.playing(demoMode).map(({ game }) => game.id));

	const settleDvrChange = async () => {
		await followVideos();
		keepDvrTime();
		announceHidingChange();
		await syncManagedTabMuteState(prefs.enabled);
	};

	const loadPlayingTapes = async () => {
		for (const { game } of dvr.playing(demoMode)) {
			const loaded = await dvrPlayer.load(game.id, () => rebuildFinished(game)).catch(err => {
				logWarn(`Failed to load the DVR recording of ${game.id}.`, err);
				return false;
			});
			if (!loaded) await dvr.place(game.id, undefined);
		}
		await settleDvrChange();
	};

	const pauseTabGames = async () => {
		const now = Date.now();
		for (const { gameId } of rememberedTabs?.games ?? []) {
			const place = dvr.placeOf(gameId);
			if (place) await dvr.place(gameId, { tapeAt: positionOf(place, rememberedTabs!.seenAt), realAt: now, paused: true });
		}
	};

	const playDvr = async (wanted: GameLookup, moment: DvrMoment): Promise<boolean> => {
		const gameId = wanted.id;
		const game = await findFinished(wanted);
		if (!game) return false;
		const loaded = await dvrPlayer.load(gameId, () => rebuildFinished(game)).catch(err => {
			logWarn(`Failed to put ${gameId} back together for DVR.`, err);
			return false;
		});
		const tapeAt = loaded ? dvrPlayer.timeAt(gameId, moment) : null;
		if (tapeAt === null) return false;
		const now = Date.now();
		await dvr.start(game, now);
		await dvr.place(gameId, { tapeAt, realAt: now, paused: false });
		clearPendingSwitch();
		await settleDvrChange();
		return true;
	};

	const moveDvr = async (gameId: string, move: DvrMove) => {
		const place = dvr.placeOf(gameId);
		if (!place) return;
		const now = Date.now();
		const position = positionOf(place, now);
		const { video, ...unanchored } = place;
		const tapeAt = 'moment' in move ? dvrPlayer.timeAt(gameId, move.moment) ?? position
			: 'seekSeconds' in move ? dvrPlayer.clampTo(gameId, position + move.seekSeconds * 1000)
				: position;
		await dvr.place(gameId, { ...unanchored, ...('moment' in move ? {} : { video }), tapeAt, realAt: now, paused: 'paused' in move ? move.paused : place.paused });
		await settleDvrChange();
	};

	const showScore = async (gameId: string) => {
		dvrFollower.forget(gameId);
		dvrPlayer.forget(gameId);
		await dvr.markWatched(gameId, Date.now());
		await finalScores.markSeen(gameId, Date.now());
		await settleDvrChange();
	};

	const finishDvrGames = async (now: number) => {
		const finished = dvr.playing(demoMode).filter(({ game, place }) => dvrPlayer.isOver(game.id, place, now)).map(({ game }) => game);
		if (finished.length === 0) return;
		for (const game of finished) await showScore(game.id);
		await releaseFinishedTabs(finished, await readTabs());
	};

	let shownDvrFrames = '';
	const advanceDvr = async () => {
		await followVideos();
		keepDvrTime();
		const now = Date.now();
		await finishDvrGames(now);
		const shown = JSON.stringify(playingOnDvr(now).map(({ game, score }) => [game, score?.total]));
		if (shown === shownDvrFrames) return;
		shownDvrFrames = shown;
		await reconsider();
	};

	const reconsider = async () => {
		const now = Date.now();
		const tabs = getManagedTabIds().length > 0 ? await readTabs() : undefined;
		const openGames = withoutDvr(games.filter(game => game.status === 'in'));
		const switched = await evaluateSwitch({ ...withPlayingOnDvr(openGames, switchableScores(currentScores), tabs), freshGames: [], now, allowTabSwitch: true, tabs });
		broadcastScoresUpdated();
		if (!switched) await syncManagedTabMuteState(prefs.enabled, tabs);
	};

	const findLostGame = async (game: Game) => {
		askedAgainAt.set(game.id, Date.now());
		const found = await lookUpAgain(game);
		if (!found) return;
		await dvr.note([found], Date.now());
		announceHidingChange();
	};

	const nextMissedGame = () => {
		if (demoMode) return undefined;
		const now = Date.now();
		const lost = dvr.lostGames([...knownGames(), ...[...polledFinals.values()].flat()], now)
			.find(game => now - (askedAgainAt.get(game.id) ?? 0) >= lostGameRetryMs);
		if (lost) return () => findLostGame(lost);
		const finals = [...dvr.finishedGames(false), ...(ratesFinishedGames() ? games.filter(game => game.status === 'post') : [])];
		const unrated = finals.find(game => rebuildableLeagues.has(game.league) && finalScores.needsRating(game, now));
		return unrated && (() => rateMissedGame(unrated));
	};

	const missedGames = createMissedGames({ nextJob: nextMissedGame });

	const notePolledFinals = (leagueIds: readonly LeagueId[], finals: readonly Game[]) => {
		for (const leagueId of leagueIds) polledFinals.set(leagueId, finals.filter(game => game.league === leagueId));
	};

	const absorbFinalGames = (fresh: Game[]) => {
		if (!prefs.keepFinalGames) return;
		const byId = new Map(retainedFinalGames.map(game => [game.id, game]));
		fresh.filter(game => game.status === 'post').forEach(game => byId.set(game.id, game));
		retainedFinalGames = [...byId.values()].filter(game => isWithinFinalRetention(game));
	};

	const afterFetch = async (changedLeagueId: LeagueId | null, allowTabSwitch: boolean, finishedGames: Game[] = [], observed = true) => {
		const liveGames = games.filter(g => g.status === 'in');
		const freshGames = !observed ? [] : changedLeagueId ? liveGames.filter(g => g.league === changedLeagueId) : liveGames;

		if (observed) sessionRecorder.recordPoll({ polledLeague: changedLeagueId, enabledLeagues: prefs.enabledLeagues, games, finals: finishedGames });

		const now = Date.now();
		await dvr.note([...games, ...finishedGames], now).catch(err => logWarn('Failed to keep up with the DVR games.', err));
		if (now - rememberedAt > rememberHeartbeatMs) rememberSoon();
		for (const game of freshGames) {
			commercialBreaks.set(game.id, nextCommercialBreak(game, commercialBreaks.get(game.id), { now, powerPlay: liveExtras.contextFor(game, now).powerPlay }));
		}
		const liveIds = new Set(liveGames.map(g => g.id));
		for (const gameId of commercialBreaks.keys()) if (!liveIds.has(gameId)) commercialBreaks.delete(gameId);

		liveExtras.setFantasyScoring(prefs.fantasyScoring);
		winProbTracker.record(freshGames);
		const slateRivalries = rivalriesOnSlate(liveGames, prefs, rivalryIndex);
		const scores = liveGames.map(g => liveScoreFor(
			{
				game: g,
				history: history.get(g.id) ?? [],
				onBreak: commercialBreaks.get(g.id)?.kind !== undefined,
				winProbability: winProbTracker.historyOf(g.id) ?? winProbHistory.get(g.id) ?? [],
				now,
				extras: liveExtras.contextFor(g, now),
			},
			prefs,
			gameBoosts[g.id] ?? 0,
			rivalryIndex.favorites,
			slateRivalries,
		));
		const justEnded = finishedGames.filter(game => currentScores.some(score => score.gameId === game.id));
		currentScores = scores;
		streamDelay.record(games.map(liveExtras.withTimeouts), scores, now, finishedGames);
		if (justEnded.length > 0 && prefs.switchDelaySeconds > 0) setTimeout(broadcastScoresUpdated, prefs.switchDelaySeconds * 1000);
		gameProgress = trackProgress(gameProgress, liveGames, now);
		stuckSince = stuckSinceOf(liveGames, gameProgress, now);
		updateHistory(freshGames);
		updatePowerScoreHistory(liveGames, scores, changedLeagueId);
		for (const game of finishedGames) await finalScores.rate(game, powerScoreHistory.get(game.id) ?? [], now).catch(err => logWarn('Failed to store a whole-game PowerScore.', err));
		const pruned = pruneStaleHistory(now);

		if (rememberingTabs) {
			await restoreRememberedTabs().catch(err => {
				logWarn('Failed to give restored tabs their games back.', err);
			});
		}
		const tabs = getManagedTabIds().length > 0 || mutedTabIds.size > 0 ? await readTabs() : undefined;
		if (tabs?.activeTabId !== undefined && !landing) await noteWatchedTab(tabs.activeTabId);
		if (tabs) {
			const watched = new Set(gamesShownOn(tabs.activeTabId).map(game => game.id));
			for (const game of justEnded) if (watched.has(game.id)) await finalScores.markSeen(game.id, now).catch(err => logWarn('Failed to remember a score was seen.', err));
			await settleFinishedTabs(withoutDvr(finishedGames), tabs);
		}
		const openGames = withoutDvr(liveGames);
		await nudgeChannelPicks(openGames);
		const switched = await evaluateSwitch({ ...withPlayingOnDvr(openGames, switchableScores(scores), tabs), freshGames, now, allowTabSwitch, tabs });

		if (changedLeagueId === null || freshGames.length > 0 || pruned) persistHistoryToSession();
		broadcastScoresUpdated();
		if (!switched) await syncManagedTabMuteState(prefs.enabled, tabs);
		missedGames.wake();
	};

	interface switchPass {
		liveGames: Game[];
		scores: LiveScore[];
		freshGames: Game[];
		now: number;
		allowTabSwitch: boolean;
		tabs: tabSnapshot | undefined;
	}

	const withPlayingOnDvr = (liveGames: Game[], scores: LiveScore[], tabs: tabSnapshot | undefined): Pick<switchPass, 'liveGames' | 'scores'> => ({
		liveGames: [...liveGames, ...playingOnDvr().map(({ game }) => game)],
		scores: [...scores, ...dvrScores(tabs?.activeTabId)],
	});

	const evaluateSwitch = async (pass: switchPass): Promise<boolean> => {
		const { liveGames, scores, freshGames, now, allowTabSwitch, tabs } = pass;
		if (!allowTabSwitch || !prefs.enabled || liveGames.length === 0) {
			if (!prefs.enabled || liveGames.length === 0) {
				clearPendingSwitch();
				if (multiview.tabId() !== null) await multiview.stop();
			}
			return false;
		}

		if (!tabs || tabs.activeTabId === undefined) return false;
		const activeTabId = import.meta.env.FIREFOX ? await tiling?.seenAs(tabs.activeTabId) ?? tabs.activeTabId : tabs.activeTabId;

		const openTabIds = tabIdsOf(tabs);
		const liveRegistry = tabRegistry.filter(reg => openTabIds.has(reg.tabId));
		const registeredGameIds = new Set(liveRegistry.map(reg => reg.gameId));
		const registeredScores = scores.filter(s => registeredGameIds.has(s.gameId));
		if (registeredScores.length === 0) {
			if (multiview.tabId() !== null) await multiview.stop();
			return false;
		}

		const multiviewResult = await runMultiview(pass, activeTabId, openTabIds);
		if (multiviewResult.active || multiviewResult.settled) {
			clearPendingSwitch();
			return multiviewResult.settled;
		}

		const usableStandbyId = usableStandbyTabId(standbyStreamTabId, openTabIds, tabRegistry);
		if (usableStandbyId === null) onStandbyStream = false;
		const standbyDecision = computeStandbyStreamDecision({
			standbyStreamEnabled: prefs.standbyStreamEnabled,
			standbyStreamTabId: usableStandbyId,
			standbyStreamThreshold: prefs.standbyStreamThreshold,
			registeredScores,
			onStandbyStream,
			activeTabIsStandby: usableStandbyId !== null && activeTabId === usableStandbyId,
		});

		if (standbyDecision === 'switchToStandby') {
			clearPendingSwitch();
			const inCooldown = prefs.cooldownSeconds > 0 && Date.now() - lastSwitchTime <= prefs.cooldownSeconds * 1000;
			if (inCooldown) return false;
			onStandbyStream = true;
			return executeSwitch(usableStandbyId!);
		}
		if (standbyDecision === 'stayOnStandby') {
			clearPendingSwitch();
			return false;
		}
		if (standbyDecision === 'resume') onStandbyStream = false;

		const watchedGameId = liveRegistry.find(reg => reg.tabId === activeTabId)?.gameId;
		if (heldSwitch) {
			const verdict = checkHeldSwitch(heldSwitch, liveGames.find(g => g.id === heldSwitch!.leavingGameId), commercialBreaks.get(heldSwitch.leavingGameId), {
				now,
				observed: freshGames.some(g => g.id === heldSwitch!.leavingGameId),
				watching: watchedGameId === heldSwitch.leavingGameId,
				arriving: liveGames.find(g => g.id === heldSwitch!.gameId),
			});
			if (verdict.release) releaseHeldSwitch(verdict.waitedFor);
			else heldSwitch = verdict.held;
			return false;
		}
		if (pendingSwitch) return false;

		const target = resolveSwitchTarget(openTabIds, activeTabId);
		if (!target) return false;

		const leaving = prefs.contentAwareSwitching && !demoMode && !(watchedGameId && dvr.isOn(watchedGameId)) ? liveGames.find(g => g.id === watchedGameId) : undefined;
		const held = leaving ? holdSwitch(target, leaving, commercialBreaks.get(leaving.id), now, liveGames.find(g => g.id === target.gameId)) : null;
		if (held) {
			heldSwitch = held;
			heldSwitchTimer = setTimeout(() => releaseHeldSwitch(), held.holdUntil - now);
			await announceHold(held);
			return false;
		}

		if (prefs.switchDelaySeconds > 0 && !dvr.isOn(target.gameId)) {
			queuePendingSwitch(target.gameId, target.tabId, target.reason);
			return false;
		}
		return executeSwitch(target.tabId, target.gameId, target.reason);
	};

	const tick = async (allowTabSwitch = true) => {
		const enabledLeagues = prefs.enabledLeagues;
		let finishedGames: Game[] = [];
		if (demoMode && simulator) {
			games = simulator.tick();
			finishedGames = games.filter(g => g.status === 'post');
			const demoLeagues = [...new Set(games.map(game => game.league))];
			for (const id of demoLeagues) leagueLastGoodAt[id] = Date.now();
			leagueLogos = demoLeagues.reduce<LeagueLogoMap>((acc, leagueId) => {
				acc[leagueId] = resolveLeagueLogoUrl(leagueId);
				return acc;
			}, {});
		} else {
			await refreshStaleSlate();
			let fetched: Game[];
			try {
				const fetchResult = await fetchFilteredGames(enabledLeagues, pollFetchOptions);
				if (enabledLeagues.length > 0 && fetchResult.shedLeagues.length === enabledLeagues.length) {
					logError(`ESPN shed all ${enabledLeagues.length} leagues; keeping the previous games.`);
					slateShedLeagues = fetchResult.shedLeagues;
					return;
				}
				slateShedLeagues = fetchResult.shedLeagues;
				for (const id of enabledLeagues) if (!slateShedLeagues.includes(id)) leagueLastGoodAt[id] = Date.now();
				fetched = fetchResult.games;
				leagueLogos = fetchResult.leagueLogos;
			} catch (err) {
				logError('Failed to fetch games.', err);
				return;
			}
			absorbFinalGames(fetched);
			noteGameEnds(fetched);
			mergeGuideSlate(fetched);
			finishedGames = fetched.filter(g => g.status === 'post');
			notePolledFinals(enabledLeagues.filter(id => !slateShedLeagues.includes(id)), finishedGames);
			const heldLive = games.filter(g => slateShedLeagues.includes(g.league) && g.status === 'in');
			games = displayableGames(fetched);
			games = [...games, ...heldLive, ...slateBeside([...fetched, ...heldLive], [...upcomingGames, ...liveRetainedFinals()])];
		}

		await afterFetch(null, allowTabSwitch, finishedGames);
	};

	const tickLeague = async (leagueId: LeagueId, allowTabSwitch: boolean) => {
		let fetchSucceeded = false;
		let finishedGames: Game[] = [];
		await refreshStaleSlate();
		try {
			const fetchResult = await fetchFilteredGames([leagueId], pollFetchOptions);
			if (!prefs.enabledLeagues.includes(leagueId)) return;
			if (fetchResult.shedLeagues.length > 0) throw new Error(`ESPN shed the ${leagueId} scoreboard.`);
			absorbFinalGames(fetchResult.games);
			noteGameEnds(fetchResult.games);
			mergeGuideSlate(fetchResult.games);
			finishedGames = fetchResult.games.filter(g => g.status === 'post');
			notePolledFinals([leagueId], finishedGames);
			const freshGameIds = new Set(fetchResult.games.map(g => g.id));
			const otherGames = games.filter(g => g.league !== leagueId && g.status !== 'post');
			const leagueUpcoming = upcomingGames.filter(g => g.league === leagueId && !freshGameIds.has(g.id) && !hasMissedItsWindow(g));
			const retainedFinals = liveRetainedFinals().filter(g => !freshGameIds.has(g.id));
			games = [...otherGames, ...displayableGames(fetchResult.games), ...leagueUpcoming, ...retainedFinals];
			leagueLogos = { ...leagueLogos, ...fetchResult.leagueLogos };
			const hasLiveGames = fetchResult.games.some(g => g.status === 'in');
			const nextStartMs = earliestUpcomingStartMs(games.filter(g => g.league === leagueId));
			pollModeTracker.recordPollResult(leagueId, hasLiveGames, nextStartMs);
			leagueLastGoodAt[leagueId] = Date.now();
			fetchSucceeded = true;
		} catch (err) {
			logWarn(`Failed to fetch ${leagueId} games.`, err);
		}

		if (!prefs.enabledLeagues.includes(leagueId)) return;

		slateShedLeagues = fetchSucceeded
			? slateShedLeagues.filter(id => id !== leagueId)
			: [...new Set([...slateShedLeagues, leagueId])];

		if (!demoMode && prefs.enabledLeagues.includes(leagueId)) {
			if (fetchSucceeded && pollModeTracker.needsLookahead(leagueId)) {
				try {
					pollModeTracker.recordLookahead(leagueId, await fetchNextScheduledStart(leagueId, { groups: collegeGroupsFor(leagueId) }));
				} catch (err) {
					logWarn(`Failed to look ahead for ${leagueId}.`, err);
				}
			}

			const mode = pollModeTracker.getMode(leagueId);
			let nextInterval: number;
			const liveLeagueGames = games.filter(g => g.league === leagueId && g.status === 'in');
			const liveInHand = mode === 'eager' && liveLeagueGames.length > 0;
			if (mode === 'hebetudinous') {
				nextInterval = computeHebetudinousIntervalMs(pollModeTracker.getNextStartMs(leagueId) ?? null);
			} else if (mode === 'dormant' || (!fetchSucceeded && !liveInHand)) {
				nextInterval = pollDormantMinMs + randomInRange(0, pollDormantMaxMs - pollDormantMinMs);
			} else {
				const refreshMs = scoreboardRefreshMs(leagueId);
				const base = computeLeagueIntervalMs(liveLeagueGames, currentScores, refreshMs);
				nextInterval = jitteredBeatMs(base, refreshMs);
			}
			if (fetchSucceeded) {
				leagueFailureCounts.delete(leagueId);
				leagueHealthyIntervalMs.set(leagueId, nextInterval);
			} else {
				const failures = (leagueFailureCounts.get(leagueId) ?? 0) + 1;
				leagueFailureCounts.set(leagueId, failures);
				const retryCeilingMs = liveInHand ? nextInterval : Math.max(nextInterval, leagueHealthyIntervalMs.get(leagueId) ?? 0);
				nextInterval = computeRetryDelayMs(failures, retryCeilingMs, randomInRange(-retryJitterMs, retryJitterMs));
			}
			if (fetchSucceeded && mode !== 'eager') {
				const kickoff = kickoffDelayMs(games.filter(g => g.league === leagueId), Date.now());
				if (kickoff !== null) nextInterval = Math.min(nextInterval, Math.max(kickoff, 1_000));
			}
			leagueNextIntervalMs.set(leagueId, nextInterval);
			const nextStartMs = pollModeTracker.getNextStartMs(leagueId);
			const wakeAt = mode !== 'hebetudinous' ? Date.now() + nextInterval : typeof nextStartMs === 'number' ? nextStartMs - pollHebetudinousHorizonMs : null;
			scheduleLeagueTick(leagueId, nextInterval, wakeAt);
		}

		await refreshSituations(games.filter(g => g.league === leagueId && g.status === 'in'));
		await afterFetch(leagueId, allowTabSwitch, finishedGames);
	};

	const scheduleLeagueTick = (leagueId: LeagueId, delayMs: number, wakeAt: number | null = Date.now() + delayMs) => {
		const existing = leagueTimers.get(leagueId);
		if (existing !== undefined) clearTimeout(existing);
		leagueTimers.set(leagueId, setTimeout(() => {
			leagueWakeAt.delete(leagueId);
			tickLeague(leagueId, true).catch(err => logWarn(`The ${leagueId} poll hit a snag.`, err));
		}, delayMs));
		if (wakeAt === null) leagueWakeAt.delete(leagueId);
		else leagueWakeAt.set(leagueId, wakeAt);
		refreshKeepAwake();
	};

	const stopLeaguePolling = () => {
		for (const timer of leagueTimers.values()) clearTimeout(timer);
		leagueTimers.clear();
		leagueWakeAt.clear();
		refreshKeepAwake();
	};

	const startLeaguePolling = () => {
		stopLeaguePolling();
		pollModeTracker.reset();
		leagueFailureCounts.clear();
		leagueHealthyIntervalMs.clear();
		for (const leagueId of prefs.enabledLeagues) {
			scheduleLeagueTick(leagueId, randomInRange(0, pollIntervalMs));
		}
	};

	const pollEveryLeagueNow = async () => {
		stopLeaguePolling();
		await Promise.all(prefs.enabledLeagues.map(leagueId => tickLeague(leagueId, false)
			.catch(err => logWarn(`The ${leagueId} poll hit a snag.`, err))));
	};

	const refreshScores = async (allowTabSwitch = true): Promise<void> => {
		if (inFlightRefresh) return inFlightRefresh;
		inFlightRefresh = tick(allowTabSwitch).finally(() => {
			inFlightRefresh = null;
		});
		return inFlightRefresh;
	};

	const refreshSituations = async (leagueGames: Game[]): Promise<void> => {
		if (demoMode) return;
		const blowoutMargin = routMargin('hockey') ?? 3;
		const wanted = leagueGames.filter(game => !isPlayFrozen(game) && (
			(game.sportType === 'basketball' && (game.lastPlayId === undefined || situationPlayIds.get(game.id) !== game.lastPlayId))
			|| (game.league === 'nhl' && Math.abs(game.homeTeam.score - game.awayTeam.score) <= blowoutMargin)));
		if (wanted.length === 0) return;
		const askedAt = Date.now();
		const replies = Promise.all(wanted.map(game => fetchCompetitionSituation(game)
			.then(situation => {
				liveExtras.ingestSituation(game.id, situation, askedAt);
				sessionRecorder.recordSituation(game, situation);
				if (game.lastPlayId !== undefined) situationPlayIds.set(game.id, game.lastPlayId);
			})
			.catch((err: unknown) => logWarn(`Failed to fetch the situation for ${game.id}.`, err))));
		let giveUp: ReturnType<typeof setTimeout> | undefined;
		await Promise.race([replies, new Promise<void>(resolve => { giveUp = setTimeout(resolve, situationWaitMs); })]);
		clearTimeout(giveUp);
	};

	const refreshStandings = (liveGames: Game[]) => {
		const now = Date.now();
		const leagues = new Set(liveGames.filter(game => !game.isPostseason).map(game => game.league).filter(fetchesLeagueStandings));
		for (const league of leagues) {
			if (now - (standingsFetchedAt.get(league) ?? 0) < standingsRefreshMs) continue;
			standingsFetchedAt.set(league, now);
			fetchLeagueStandings(league)
				.then(standings => {
					liveExtras.ingestStandings(league, leagueConfigMap[league].sportType, standings);
					sessionRecorder.recordStandings(league, standings);
				})
				.catch((err: unknown) => logWarn(`Failed to fetch ${league} standings.`, err));
		}
	};

	const summaryDue = (game: Game, now: number): boolean => {
		const blowout = Math.abs(game.homeTeam.score - game.awayTeam.score) > (routMargin(game.sportType) ?? Infinity);
		return !blowout || liveExtras.hasRosteredPlayer(game) || now - (summaryFetchedAt.get(game.id) ?? 0) >= blowoutSummaryIntervalMs;
	};

	const summaryMoved = (game: Game): boolean => game.lastPlayId === undefined || summaryPlayIds.get(game.id) !== game.lastPlayId;

	const refreshWinProbabilities = async (): Promise<void> => {
		const liveGames = games.filter(g => g.status === 'in');

		const liveIds = new Set(liveGames.map(g => g.id));
		for (const gameId of winProbHistory.keys()) {
			if (!liveIds.has(gameId)) winProbHistory.delete(gameId);
		}
		for (const playIds of [situationPlayIds, summaryPlayIds]) {
			for (const gameId of playIds.keys()) if (!liveIds.has(gameId)) playIds.delete(gameId);
		}
		if (games.length > 0) {
			winProbTracker.retainOnly(liveIds);
			sinceYouLeft.retainOnly(liveIds);
		}
		for (const gameId of summaryFetchedAt.keys()) {
			if (liveIds.has(gameId)) continue;
			summaryFetchedAt.delete(gameId);
			liveExtras.forget(gameId);
		}

		if (liveGames.length === 0) return;
		refreshStandings(liveGames);
		liveExtras.setRoster(await loadFantasyRoster().catch(() => []));

		const now = Date.now();
		const summaryNeeded = (game: Game) => summaryStillNeeded(game, {
			hasScoreboardReadings: winProbTracker.historyOf(game.id) !== undefined && game.homeWinProbability !== undefined,
			hasSummaryLine: winProbHistory.has(game.id),
			hasRosteredPlayer: liveExtras.hasRosteredPlayer(game),
		});
		await Promise.all(liveGames.filter(game => summaryNeeded(game) && summaryDue(game, now) && summaryMoved(game)).map(async game => {
			summaryFetchedAt.set(game.id, now);
			try {
				const line = await fetchWinProbability(game, { onSummary: summary => {
					liveExtras.ingestSummary(game, summary, Date.now());
					sinceYouLeft.ingestSummary(game, summary);
					sessionRecorder.recordSummary(game, summary);
				} });
				if (line.length > 0) {
					if (game.lastPlayId !== undefined) summaryPlayIds.set(game.id, game.lastPlayId);
					winProbHistory.set(game.id, line);
					winProbTracker.adopt(game.id, line);
				}
			} catch (err) {
				logWarn(`Failed to fetch win probability for ${game.id}.`, err);
			}
		}));
	};

	let winProbSweep: Promise<void> | null = null;
	const sweepWinProbabilities = (): Promise<void> => {
		winProbSweep ??= refreshWinProbabilities().finally(() => { winProbSweep = null; });
		return winProbSweep;
	};

	const stopWinProbabilityPolling = () => {
		winProbGeneration++;
		if (winProbTimer !== null) clearTimeout(winProbTimer);
		winProbTimer = null;
	};

	const scheduleWinProbabilityPolling = () => {
		stopWinProbabilityPolling();
		const generation = winProbGeneration;
		const run = async () => {
			await sweepWinProbabilities();
			if (generation !== winProbGeneration) return;
			winProbTimer = setTimeout(() => void run(), winProbPollIntervalMs);
		};
		winProbTimer = setTimeout(() => void run(), winProbPollIntervalMs);
	};

	const stateReady = followSyncedProfile().catch(() => {}).then(() => Promise.all([
		loadStoredUserPreferences(),
		browser.storage.session.get({ tabRegistry: [], standbyStreamTabId: null, lastSwitchTime: 0, [bossHushedKey]: false, [multiviewStateKey]: null, [sessionAliveKey]: false, [missingTabsKey]: [], [sinceYouLeftKey]: null, ...historyStorageDefaults }),
		browser.storage.local.get({ demoMode: false, [gameEndTimesKey]: {}, [tabMemoryKey]: null, [sessionRecordingKey]: null, [finalScoresKey]: null, [dvrKey]: null }),
		loadFantasyRoster().catch(() => []),
		loadRivalries().catch(() => createEmptyRivalries()),
	])).then(([storedPrefs, sessionResult, demoResult, roster, rivalries]) => {
		prefs = storedPrefs;
		storedRivalries = rivalries;
		rebuildRivalryIndex();
		liveExtras.setRoster(roster);
		tabRegistry = sessionResult.tabRegistry as TabRegistration[];
		standbyStreamTabId = (sessionResult.standbyStreamTabId as number | null) ?? null;
		sessionWasWiped = sessionResult[sessionAliveKey] !== true;
		missingTabs = normalizeMissingTabs(sessionResult[missingTabsKey]);
		sinceYouLeft.restore(sessionResult[sinceYouLeftKey]);
		const memory = readTabMemory(demoResult[tabMemoryKey]);
		for (const { gameId, league } of memory?.games ?? []) if (league) leagueByGameId.set(gameId, league);
		if (sessionWasWiped) rememberedTabs = memory;
		lastSwitchTime = readStoredSwitchTime(sessionResult.lastSwitchTime, Date.now());
		bossMode.restore(sessionResult[bossHushedKey]);
		multiview.restore(sessionResult[multiviewStateKey]);
		gameBoosts = normalizeGameBoosts(sessionResult.gameBoosts);
		if (Array.isArray(sessionResult.mutedTabIds)) {
			for (const tabId of sessionResult.mutedTabIds) {
				if (typeof tabId === 'number' && Number.isFinite(tabId)) appliedMute.set(tabId, true);
			}
		}
		if (isObjectRecord(sessionResult.appliedMute)) {
			for (const [key, muted] of Object.entries(sessionResult.appliedMute)) {
				const tabId = Number(key);
				if (Number.isFinite(tabId) && typeof muted === 'boolean') appliedMute.set(tabId, muted);
			}
		}
		for (const [tabId, muted] of appliedMute) {
			if (muted) mutedTabIds.add(tabId);
		}
		hydrateHistoryMaps(sessionResult.scoreHistory, sessionResult.powerScoreHistory);
		winProbTracker.hydrate(sessionResult.scoreboardWinProbHistory);
		demoMode = demoResult.demoMode as boolean;
		endRecords = readGameEndRecords(demoResult[gameEndTimesKey]);
		sessionRecorder.restore(demoResult[sessionRecordingKey]);
		finalScores.restore(demoResult[finalScoresKey]);
		dvr.restore(demoResult[dvrKey]);
		if (demoMode) simulator = new MockGameSimulator();
	}).catch(err => {
		logError('Failed to load persisted state; falling back to defaults.', err);
	});

	const tabsRestored = stateReady.then(async () => {
		await reconcileClosedTabs().catch(err => {
			logWarn('Failed to reconcile the tab registry against open tabs.', err);
		});
		if (import.meta.env.FIREFOX) await tiling?.settle(multiview.tabId(), sessionWasWiped);
		if (sessionWasWiped) await pauseTabGames();
		await loadPlayingTapes().catch(err => logWarn('Failed to pick the DVR games back up.', err));
		await warmCollegeDirectories();
		await refreshSlate().catch(() => {});
		await refreshScores(false).catch(err => {
			logError('Initial score refresh failed; starting polling anyway.', err);
		});
		await restoreRememberedTabs().catch(err => {
			logWarn('Failed to give restored tabs their games back.', err);
		});
		await settleRestore();
		rememberingTabs = true;
		await rememberTabsNow().catch(err => logWarn('Failed to remember which tabs ArenaSwap manages.', err));
	});

	tabsRestored.then(async () => {
		if (demoMode) {
			if (!demoTimer) {
				demoTimer = setInterval(() => void refreshScores(true), pollIntervalMs);
			}
			refreshKeepAwake();
			return;
		}

		startLeaguePolling();
		scheduleWinProbabilityPolling();
		await sweepWinProbabilities();
		await afterFetch(null, false, [], false);
	});

	interface prefsChange {
		slateChanged: boolean;
		hidingChanged: boolean;
		fetchScopeChanged: boolean;
	}

	const adoptPrefs = (next: UserPreferences): prefsChange => {
		const previous = prefs;
		dvrPlayer.rescore();
		const previousCollegeKey = collegeFetchKey();
		prefs = next;
		rebuildRivalryIndex();
		if (!prefs.standbyStreamEnabled) onStandbyStream = false;
		if (previous.enabled && !prefs.enabled) setLastSwitchTime(0);
		if (previous.sinceYouLeft && !prefs.sinceYouLeft) void sinceYouLeft.forgetAll();
		const previousLeagues = new Set(previous.enabledLeagues);
		const newLeagues = new Set(prefs.enabledLeagues);
		const leaguesChanged = previousLeagues.size !== newLeagues.size ||
			[...previousLeagues].some(leagueId => !newLeagues.has(leagueId));
		return {
			slateChanged: prefs.showUpcomingGames !== previous.showUpcomingGames ||
				prefs.keepFinalGames !== previous.keepFinalGames ||
				(prefs.showUpcomingGames && prefs.upcomingGamesDays !== previous.upcomingGamesDays),
			hidingChanged: prefs.hideFinalScores !== previous.hideFinalScores,
			fetchScopeChanged: (leaguesChanged || collegeFetchKey() !== previousCollegeKey) && !demoMode,
		};
	};

	const announceHidingChange = () => {
		broadcastScoresUpdated();
		browser.runtime.sendMessage({ type: 'GUIDE_SLATE_UPDATED' } satisfies ExtensionMessage).catch(() => {});
	};

	const applyPrefsChange = async ({ slateChanged, hidingChanged, fetchScopeChanged }: prefsChange) => {
		if (hidingChanged) announceHidingChange();
		if (!slateChanged && !fetchScopeChanged) return;
		if (demoMode) return refreshScores(false);
		if (fetchScopeChanged) {
			await warmCollegeDirectories();
			guideSlate = keepInScope(guideSlate);
			guideSlateAt = 0;
			guideRetryAfter = 0;
		}
		await refreshSlate();
		if (fetchScopeChanged) {
			upcomingGames = keepInScope(upcomingGames);
			retainedFinalGames = keepInScope(retainedFinalGames);
		}
		const enabledLeagues = new Set(prefs.enabledLeagues);
		const live = fetchScopeChanged
			? keepInScope(games.filter(g => g.status === 'in'))
			: games.filter(g => g.status === 'in');
		games = [...live, ...slateBeside(live, [...upcomingGames, ...liveRetainedFinals()])];
		if (fetchScopeChanged) {
			slateShedLeagues = slateShedLeagues.filter(leagueId => enabledLeagues.has(leagueId));
			const keptIds = new Set(games.map(g => g.id));
			currentScores = currentScores.filter(score => keptIds.has(score.gameId));
		}
		broadcastScoresUpdated();
		if (fetchScopeChanged) {
			startLeaguePolling();
			void sweepWinProbabilities();
		}
	};

	browser.storage.sync.onChanged.addListener(changes => {
		if (!(activeProfileSyncKey in changes)) return;
		void stateReady.then(async () => {
			await followSyncedProfile();
			const [stored, roster] = await Promise.all([loadStoredUserPreferences(), loadFantasyRoster().catch(() => [])]);
			liveExtras.setRoster(roster);
			const change = adoptPrefs(stored);
			clearPendingSwitch();
			await syncManagedTabMuteState(prefs.enabled);
			await applyPrefsChange(change);
		}).catch(err => logWarn('Could not follow the synced profile.', err));
	});

	browser.storage.sync.onChanged.addListener(changes => {
		if (!('prefs' in changes) || activeProfileSyncKey in changes) return;
		void stateReady.then(async () => {
			const stored = await loadStoredUserPreferences();
			if (JSON.stringify(stored) === JSON.stringify(prefs)) return;
			const change = adoptPrefs(stored);
			clearPendingSwitch();
			await syncManagedTabMuteState(prefs.enabled);
			await applyPrefsChange(change);
		}).catch(err => logWarn('Could not apply the synced settings.', err));
	});

	browser.storage.onChanged.addListener(changes => {
		if (!(rivalriesStorageKey in changes)) return;
		void stateReady.then(async () => {
			storedRivalries = await loadRivalries();
			rebuildRivalryIndex();
			dvrPlayer.rescore();
		}).catch(err => logWarn('Could not load the rivalries.', err));
	});

	browser.runtime.onMessage.addListener((msg: ExtensionMessage, sender: { tab?: { id?: number } }) => {
		if (msg.type === 'MULTIVIEW_FRAME_STATUS') return;
		if (msg.type === 'DVR_BOX_VIDEO') {
			const { gameId, time, duration, paused } = msg;
			return stateReady.then(async () => {
				if (!multiview.lineupFor(sender.tab?.id)?.boxes.some(box => box.gameId === gameId)) return;
				if (await dvrFollower.noteBoxVideo(gameId, { src: '', time, duration, paused })) await advanceDvr();
			});
		}
		if (msg.type === 'DVR_BOX_STUCK') {
			return stateReady.then(async () => {
				dvrFollower.noteStuck(msg.gameId);
				await reconsider();
			});
		}
		if (import.meta.env.FIREFOX && msg.type === 'GET_MULTIVIEW') {
			return stateReady.then(async () => {
				const lineup = multiview.lineupFor(sender.tab?.id);
				return lineup && (await tiling?.active() ? lineup : withRelayTabIds(lineup, tabRegistry));
			});
		}
		if (import.meta.env.FIREFOX && msg.type === 'MULTIVIEW_READY') {
			const tabId = sender.tab?.id;
			if (tabId === undefined) return;
			return stateReady.then(async () => {
				const tiledIds = await tiling?.active() ? multiview.lineupFor(tabId)?.boxes.map(box => box.gameId) : undefined;
				await multiview.markReady(tabId, tiledIds ?? msg.gameIds);
			});
		}
		if (import.meta.env.FIREFOX && msg.type === 'MULTIVIEW_TILE') {
			const tabId = sender.tab?.id;
			if (tabId === undefined) return;
			return stateReady.then(async () => {
				const lineup = prefs.enabled ? multiview.lineupFor(tabId) : null;
				if (!lineup || !await tiling?.start(tabId, withRelayTabIds(lineup, tabRegistry))) return;
				browser.runtime.sendMessage({ type: 'MULTIVIEW_UPDATED', tabId, ...lineup } satisfies ExtensionMessage).catch(() => {});
				await multiview.markReady(tabId, lineup.boxes.map(box => box.gameId));
				await syncManagedTabMuteState(prefs.enabled);
			});
		}
		if (msg.type === 'GET_MULTIVIEW') {
			return stateReady.then(() => {
				const lineup = multiview.lineupFor(sender.tab?.id);
				return lineup && withDvrTargets(lineup);
			});
		}
		if (msg.type === 'MULTIVIEW_READY') {
			const tabId = sender.tab?.id;
			if (tabId === undefined) return;
			return stateReady.then(() => multiview.markReady(tabId, msg.gameIds));
		}
		if (msg.type === 'GET_STATE') {
			if (msg.forceRefresh === true || games.length === 0) {
				return stateReady
					.then(async () => {
						let stored = prefs;
						try {
							stored = await loadStoredUserPreferences();
						} catch {}
						await applyPrefsChange(adoptPrefs(stored));
						await refreshScores(false);
						return buildBackgroundState();
					});
			}
			return Promise.resolve(buildBackgroundState());
		}
		if (msg.type === 'UPDATE_PREFS') {
			return stateReady.then(async () => {
				const change = adoptPrefs(normalizeUserPreferences(msg.prefs));
				clearPendingSwitch();
				if (multiview.tabId() !== null && !await multiviewReady()) await multiview.stop();
				await syncManagedTabMuteState(prefs.enabled);
				await applyPrefsChange(change);
			});
		}
		if (msg.type === 'UPDATE_REGISTRY') {
			return stateReady.then(async () => {
				const tabs = await browser.tabs.query({});
				const openTabIds = new Set(tabs.map(tab => tab.id));
				const privateTabIds = new Set(tabs.filter(tab => tab.incognito).map(tab => tab.id));
				const outsidePrivate = (registry: TabRegistration[]) => registry.filter(reg => !privateTabIds.has(reg.tabId));
				const previous = tabRegistry;
				tabRegistry = msg.tabRegistry.filter(reg => openTabIds.has(reg.tabId));
				void recordWatchedGames(newlyAssignedGames(outsidePrivate(previous), outsidePrivate(tabRegistry), games));
				clearPendingSwitch();
				await browser.storage.session.set({ tabRegistry });
				await syncManagedTabMuteState(prefs.enabled);
				rememberSoon();
				if (dvr.playing(demoMode).length > 0) await settleDvrChange();
			});
		}
		if (msg.type === 'BOSS_BUTTON') return stateReady.then(() => bossMode.press());
		if (msg.type === 'SET_GAME_BOOST') {
			return stateReady.then(async () => {
				const boost = clampBoostPoints(Number(msg.boost));
				if (boost === 0) {
					delete gameBoosts[msg.gameId];
				} else {
					gameBoosts[msg.gameId] = boost;
				}
				await browser.storage.session.set({ gameBoosts });
				dvrPlayer.rescore();
				await afterFetch(null, false, [], false);
			});
		}
		if (msg.type === 'SET_DEMO_MODE') {
			return stateReady.then(async () => {
				clearPendingSwitch();
				demoMode = msg.enabled;
				streamDelay.clear();
				if (demoMode) {
					simulator = new MockGameSimulator();
					stopLeaguePolling();
					stopWinProbabilityPolling();
					winProbHistory.clear();
					winProbTracker.clear();
					summaryPlayIds.clear();
					situationPlayIds.clear();
					if (!demoTimer) {
						demoTimer = setInterval(() => void refreshScores(true), pollIntervalMs);
					}
				} else {
					simulator = null;
					if (demoTimer) { clearInterval(demoTimer); demoTimer = null; }
					startLeaguePolling();
					scheduleWinProbabilityPolling();
				}
				await browser.storage.local.set({ demoMode });
				await refreshScores(false);
				await loadPlayingTapes();
			});
		}
		if (msg.type === 'SET_STANDBY_STREAM_TAB') {
			return stateReady.then(async () => {
				if (tabRegistry.some(reg => reg.tabId === msg.tabId)) return;
				clearPendingSwitch();
				standbyStreamTabId = msg.tabId;
				onStandbyStream = false;
				if (msg.tabId !== null) missingTabs = missingTabs.filter(entry => entry.gameId !== undefined);
				await browser.storage.session.set({ standbyStreamTabId, [missingTabsKey]: missingTabs });
				await syncManagedTabMuteState(prefs.enabled);
				rememberSoon();
				broadcastScoresUpdated();
			});
		}
		if (msg.type === 'REOPEN_MISSING_TABS') return stateReady.then(reopenMissingTabs);
		if (msg.type === 'CATCH_UP_SEEN') return stateReady.then(() => sinceYouLeft.seen(msg.gameId));
		if (msg.type === 'SHOW_SCORE') {
			return stateReady.then(() => showScore(msg.gameId));
		}
		if (msg.type === 'START_DVR') {
			return stateReady.then(() => startDvr(msg.game)).catch(err => logWarn(`Failed to start DVR on ${msg.game.id}.`, err));
		}
		if (msg.type === 'CANCEL_DVR') {
			return stateReady.then(async () => {
				dvrPlayer.forget(msg.gameId);
				await dvr.stop(msg.gameId);
				announceHidingChange();
			});
		}
		if (msg.type === 'CHECK_DVR') {
			return stateReady.then(() => checkDvr(msg.game)).catch(err => {
				logWarn(`Failed to check ${msg.game.id} for DVR.`, err);
				return false;
			});
		}
		if (msg.type === 'PLAY_DVR') {
			return stateReady.then(() => playDvr(msg.game, msg.moment)).catch(err => {
				logWarn(`Failed to play ${msg.game.id} on DVR.`, err);
				return false;
			});
		}
		if (msg.type === 'MOVE_DVR') return stateReady.then(() => moveDvr(msg.gameId, msg.move));
		if (msg.type === 'DISMISS_MISSING_TABS') {
			return stateReady.then(async () => {
				missingTabs = [];
				await browser.storage.session.set({ [missingTabsKey]: missingTabs });
				broadcastScoresUpdated();
			});
		}
		if (msg.type === 'GET_DEBUG_STATE') {
			return stateReady.then((): DebugState => {
				const gameLabels: Record<string, string> = {};
				for (const g of games) {
					gameLabels[g.id] = `${g.awayTeam.abbreviation}·${g.homeTeam.abbreviation}`;
				}
				return {
					pollModes: Object.fromEntries(
						prefs.enabledLeagues.map(leagueId => [leagueId, pollModeTracker.getMode(leagueId)])
					),
					leagueIntervals: Object.fromEntries(leagueNextIntervalMs.entries()),
					demoMode,
					lastSwitchTime,
					pendingSwitch,
					heldSwitch: heldSwitch && { gameId: heldSwitch.gameId, tabId: heldSwitch.tabId, leavingGameId: heldSwitch.leavingGameId, holdUntil: heldSwitch.holdUntil },
					liveGameCount: games.filter(g => g.status === 'in').length,
					upcomingGameCount: games.filter(g => g.status === 'pre').length,
					totalGameCount: games.length,
					tabRegistry,
					onStandbyStream,
					standbyStreamTabId,
					commercialBreaks: Object.fromEntries(commercialBreaks.entries()),
					scores: currentScores,
					gameLabels,
					enabledLeagues: prefs.enabledLeagues,
					sensitivity: prefs.sensitivity,
					cooldownSeconds: prefs.cooldownSeconds,
					switchDelaySeconds: prefs.switchDelaySeconds,
					contentAwareSwitching: prefs.contentAwareSwitching,
					workerStartedAt,
					leagueLastGoodAt,
					leagueFailures: Object.fromEntries(leagueFailureCounts),
					recording: sessionRecorder.current(),
				};
			});
		}

		if (msg.type === 'SET_SESSION_RECORDING') {
			return stateReady.then(() => (msg.enabled ? sessionRecorder.start() : sessionRecorder.stop()));
		}

		if (msg.type === 'REFRESH_SCOREBOARDS') {
			return stateReady.then(() => (demoMode ? refreshScores(false) : pollEveryLeagueNow()));
		}

		if (msg.type === 'GET_GUIDE_SLATE') {
			const readGuideSlate = async (): Promise<GuideSlate> => {
				if (demoMode && simulator) return { games, leagueLogos, monoLogos: {}, gameBoosts, endTimes: {} };

				if (guideSlateRequest) return guideSlateRequest;

				const slateHeld = guideSlateAt !== 0 && Date.now() - guideSlateAt < guideSlateHoldMs;
				if (!msg.force && (slateHeld || Date.now() < guideRetryAfter)) {
					void fillMissingDurations(guideSlate);
					return { games: guideSlate, refused: guideSlateRefused && guideSlate.length === 0, leagueLogos, monoLogos: await ensureMonoLogos(prefs.enabledLeagues), gameBoosts, endTimes: gameEndTimes(endRecords) };
				}

				guideSlateRequest ??= fetchGuideSlate().finally(() => { guideSlateRequest = null; });
				return guideSlateRequest;
			};
			return stateReady.then(readGuideSlate).then(guideOnStream);
		}
	});

	// Quirk: An alarm only fires on a worker that had stopped, and starting it again is the point.
	browser.alarms.onAlarm.addListener(() => {});

	// Quirk: Firefox starts an event page at browser startup only when it listens for onStartup, and
	// restoring the tabs the browser brought back cannot wait for some later event to wake it.
	browser.runtime.onStartup.addListener(() => {});

	browser.commands.onCommand.addListener(command => {
		if (command !== bossCommandName) return;
		void stateReady.then(() => bossMode.press()).catch(err => logWarn('The boss button hit a snag.', err));
	});

	const noteActivatedTab = async (tabId: number) => {
		if (!prefs.sinceYouLeft || landing || await getActiveTabId() !== tabId) return;
		await noteWatchedTab(tabId);
	};

	browser.tabs.onActivated.addListener(({ tabId }) => {
		if (import.meta.env.FIREFOX) {
			void stateReady.then(async () => {
				if (await tiling?.holds(tabId)) return syncManagedTabMuteState(prefs.enabled);
				if (prefs.enabled) await tiling?.raiseFor(tabId);
				if (tabRegistry.some(reg => reg.tabId === tabId)) setLastSwitchTime(Date.now());
				await noteActivatedTab(tabId);
				return syncManagedTabMuteState(prefs.enabled);
			}).catch(err => logWarn('Failed to settle mute state after a tab switch.', err));
			return;
		}
		void stateReady.then(async () => {
			if (tabRegistry.some(reg => reg.tabId === tabId)) setLastSwitchTime(Date.now());
			await noteActivatedTab(tabId);
			return syncManagedTabMuteState(prefs.enabled);
		}).catch(err => logWarn('Failed to settle mute state after a tab switch.', err));
	});

	// Quirk: Clicking the Multiview window brings it up over the tiled windows, which then have to be opened again.
	if (import.meta.env.FIREFOX) {
		browser.windows.onFocusChanged.addListener(windowId => {
			if (windowId === browser.windows.WINDOW_ID_NONE) return;
			void stateReady.then(async () => {
				if (prefs.enabled && await tiling?.raiseFor(await getActiveTabId())) await syncManagedTabMuteState(prefs.enabled);
			}).catch(err => logWarn('Failed to bring the tiled games back up.', err));
		});
	}

	browser.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
		const { url } = changeInfo;
		if (!url) return;
		void stateReady.then(async () => {
			if (import.meta.env.FIREFOX) await tiling?.gatherLate(url);
			if (getManagedTabIds().includes(tabId)) rememberSoon();
			else if (!tab?.incognito) void claimRestoredTab({ id: tabId, url, muted: Boolean(tab?.mutedInfo?.muted) }).catch(err => logWarn('Failed to match a restored tab.', err));
			if (multiview.tabId() !== tabId || !leftMultiviewPage(url, browser.runtime.getURL(multiviewPagePath))) return;
			if (!await multiview.hijacked(tabId, Date.now())) return;
			await syncManagedTabMuteState(prefs.enabled);
			const host = (() => { try { return new URL(url).host; } catch { return ''; } })();
			await browser.notifications.create(multiviewLeftNotificationId, {
				type: 'basic',
				iconUrl: 'icon/128.png',
				title: i18n.t('notification.multiviewLeftTitle'),
				message: host ? i18n.t('notification.multiviewLeftMessage', { host }) : i18n.t('notification.multiviewLeftMessageNoHost'),
			});
		}).catch(err => logWarn('Failed to handle the Multiview tab leaving its page.', err));
	});

	browser.notifications.onClicked.addListener(notificationId => {
		if (!notificationId.startsWith(channelPickNotificationPrefix)) return;
		const gameId = notificationId.slice(channelPickNotificationPrefix.length);
		browser.action?.openPopup?.().catch(err => logWarn('The browser would not open the popup from a notification.', err));
		browser.storage.session.set({ [channelPickDetailKey]: { gameId, at: Date.now() } })
			.catch(err => logWarn('Failed to remember which game to open.', err));
	});

	// Quirk: a window closing as the browser quits closes its tabs one by one, and forgetting them
	// would leave nothing to restore, so their removal waits for the next remembered change.
	browser.tabs.onRemoved.addListener((tabId, removeInfo) => {
		void stateReady.then(() => forgetClosedTab(tabId, removeInfo?.isWindowClosing === true));
	});

	browser.tabs.onCreated.addListener(tab => {
		const [opened] = openTabsOf([tab]);
		if (!opened) return;
		void stateReady.then(async () => {
			if (import.meta.env.FIREFOX) await tiling?.gatherLate(opened.url);
			await claimRestoredTab(opened);
		}).catch(err => logWarn('Failed to match a restored tab.', err));
	});
}) as unknown;
