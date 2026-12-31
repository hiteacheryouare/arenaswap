import { startTransition, useEffect, useMemo, useRef, useState, ViewTransition } from 'react';
import useSWR from 'swr';
import { createDefaultUserPreferences, createFavoriteTeamKey, isTeamListed, normalizeUserPreferences, withCollegeFilter, withTeamPackFollowed, withTeamPackUnfollowed } from '@arenaswap/core/constants';
import { createEmptyRivalries, normalizeRivalries, rivalriesFitSync } from '@arenaswap/core';
import type { FantasyRosterEntry, StoredRivalries } from '@arenaswap/core';
import type { CollegeFilter, CollegeLeagueId, ExtensionMessage, Game, LeagueId, LeagueLogoMap, MissingTab, PowerScoreSnapshot, ScoreSnapshot, SignalName, SportType, TabRegistration, TeamPack, TeamPackList, UserPreferences } from '@arenaswap/core/types';
import type { Browser } from 'wxt/browser';
import { bracketKindOf } from '@arenaswap/sideline';
import GameDetailView from './components/gameDetailView';
import BracketView from './components/bracket/bracketView';
import MainView from './components/mainView';
import OnboardingView from './components/onboarding/onboardingView';
import SetupView from './components/setupView';
import WalkthroughView from './components/walkthrough/walkthroughView';
import ToastContainer from './components/toastContainer';
import { formatTabLabel, popupView } from './popupHelpers';
import { fetchState, normalizeBackgroundState } from '../../utils/backgroundState';
import { withFavoriteTeamToggled, withLeagueMoved, withLeagueOrderReset, withLeagueToggled, withRivalTeamToggled, withSportToggled } from '../../utils/prefsUpdates';
import useWatchedTeams from './useWatchedTeams';
import { i18n } from '#i18n';
import { TranslationContext } from '@arenaswap/ui/src/components/i18nContext';
import { StaleLeaguesProvider } from '@arenaswap/ui/src/components/staleLeagueNote';
import useFavoriteScoreConfetti from './useFavoriteScoreConfetti';
import { popupConfettiStage } from './popupConfettiStage';
import useOpenReveal from './useOpenReveal';
import useLeagueLogoCache from './useLeagueLogoCache';
import useToast from './useToast';
import useMorphArrival from './useMorphArrival';
import useSlideDirection from './useSlideDirection';
import useBossShortcut from './useBossShortcut';
import useMultiviewToggle from './useMultiviewToggle';
import SuggestView from './components/suggestView';
import {
	applyTabSuggestions,
	dismissSuggestions,
	isSuggestableUrl,
	normalizeDismissedSuggestions,
	suggestTabAssignments,
	tabSuggestionDismissalsKey,
	type SuggestionTab,
	type TabSuggestion,
} from '../../utils/tabSuggestions';
import { finishedTabNoticeKey, normalizeFinishedTabNotice } from '../../utils/finishedTabs';
import { restoredTabsNoticeKey } from '../../utils/tabMemory';
import { channelPickDetailKey, readChannelPickDetail } from '../../utils/channelRollover';
import { deviceFlagDefaults } from '../../utils/deviceFlags';
import { loadStoredUserPreferencesWithPresence, saveUserPrefs } from '../../utils/prefsStorage';
import { loadFantasyRoster, saveFantasyRoster } from '../../utils/fantasyRosterStorage';
import { loadRivalries, saveRivalries } from '../../utils/rivalriesStorage';
import {
	createProfile,
	defaultProfileId,
	activeProfileSyncKey,
	abandonProfile,
	defaultProfileName,
	deleteProfile,
	followSyncedProfile,
	renameProfile,
	switchProfile,
	type profileList,
} from '../../utils/profiles';
import { toggleModeSignal, withFantasyRule, withLeagueMode, withoutFantasySport } from '../../utils/scoringPrefs';
import { nextTemperatureUnit } from '../../utils/temperatureUnitCycle';
import { useTheme } from '../../utils/theme';
import { uiLanguage } from '../../utils/uiLanguage';
import { isDemoSeason, resolveDecorationDate, type demoSeason } from '../../utils/holidayDecorations';
import type { ReviewPromptState } from '../../utils/reviewPrompt';
import {
	getReviewPromptUrl,
	markReviewPromptDismissed,
	markReviewPromptReviewed,
	normalizeReviewPromptState,
	reviewPromptStorageKey,
	shouldShowReviewPrompt,
} from '../../utils/reviewPrompt';
import { checkReleaseNotes, releaseLineLabel, releaseNotesPath, releaseNotesSeenVersionKey } from '../../utils/releaseNotesPrompt';
import { websitePage } from '../../utils/aboutLinks';

const noSnapshots: ScoreSnapshot[] = [];
const noPowerScoreSnapshots: PowerScoreSnapshot[] = [];
const noMissingTabs: MissingTab[] = [];

const sendMissingTabs = (type: 'REOPEN_MISSING_TABS' | 'DISMISS_MISSING_TABS') => browser.runtime.sendMessage({ type } satisfies ExtensionMessage)
	.catch(() => {});
const rivalriesSaveDelayMs = 400;
const currentVersion = browser.runtime.getManifest().version;

const onSetGameBoost = (gameId: string, boost: number) => {
	void browser.runtime.sendMessage({ type: 'SET_GAME_BOOST', gameId, boost } satisfies ExtensionMessage);
};

const openGuide = () => {
	void browser.tabs.create({ url: browser.runtime.getURL('/guide.html') });
};

const defaultProfiles: profileList = { profiles: [{ id: defaultProfileId, name: defaultProfileName }], activeId: defaultProfileId };

const activeProfileName = (list: profileList) => list.profiles.find(profile => profile.id === list.activeId)?.name ?? '';

const isScoreUpdateMessage = (value: unknown): value is { type: 'SCORES_UPDATED' } => (
	typeof value === 'object'
	&& value !== null
	&& 'type' in value
	&& (value as { type?: unknown }).type === 'SCORES_UPDATED'
);

export default () => {
	const [view, setView] = useState<popupView>('main');
	const [navigated, setNavigated] = useState(false);
	if (!navigated && view !== 'main') setNavigated(true);
	const [bracketOrigin, setBracketOrigin] = useState<{ game: Game; focusGameId: string } | null>(null);
	const [detailFromBracket, setDetailFromBracket] = useState(false);
	const viewSlide = useSlideDirection(view === 'main' ? 0 : view === 'bracket' ? 2 : view === 'detail' && detailFromBracket ? 3 : 1);
	const morphArrival = useMorphArrival(view);
	const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
	const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
	const [searchQuery, setSearchQuery] = useState<string | null>(null);
	const mainScrollOffset = useRef(0);
	const [prefs, setPrefs] = useState<UserPreferences>(createDefaultUserPreferences());
	const prefsRef = useRef<UserPreferences>(createDefaultUserPreferences());
	const [prefsLoaded, setPrefsLoaded] = useState(false);
	const [fantasyRoster, setFantasyRoster] = useState<FantasyRosterEntry[]>([]);
	const fantasyRosterRef = useRef<FantasyRosterEntry[]>([]);
	const [rivalries, setRivalries] = useState<StoredRivalries>(createEmptyRivalries);
	const rivalriesRef = useRef<StoredRivalries>(createEmptyRivalries());
	const rivalriesSaveTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const rivalriesUnsavedRef = useRef(false);
	const [registry, setRegistry] = useState<TabRegistration[]>([]);
	const [pendingDetailId, setPendingDetailId] = useState<string | null>(null);
	const [openTabs, setOpenTabs] = useState<Browser.tabs.Tab[]>([]);
	const [demoMode, setDemoMode] = useState(false);
	const [demoSeason, setDemoSeason] = useState<demoSeason>('real');
	const [onboardingDone, setOnboardingDone] = useState<boolean | null>(null);
	const [walkthroughActive, setWalkthroughActive] = useState(false);
	const [profiles, setProfiles] = useState<profileList>(defaultProfiles);
	const [profilesBusy, setProfilesBusy] = useState(false);
	const [freshProfileSetup, setFreshProfileSetup] = useState(false);
	const freshProfileReturnIdRef = useRef<string | null>(null);
	const [standbyOnboardingDone, setStandbyOnboardingDone] = useState(false);
	const [multiviewOnboardingDone, setMultiviewOnboardingDone] = useState(false);
	const [standbyStreamTabId, setStandbyStreamTabId] = useState<number | null>(null);
	const [standbyTabElsewhere, setStandbyTabElsewhere] = useState<Browser.tabs.Tab | null>(null);
	const [dismissedSuggestions, setDismissedSuggestions] = useState<string[]>([]);
	const [reviewPromptState, setReviewPromptState] = useState<ReviewPromptState>(normalizeReviewPromptState(null));
	const [showReleaseNotes, setShowReleaseNotes] = useState(false);
	const [settled, setSettled] = useState(false);
	const theme = useTheme(prefsLoaded ? prefs.theme : null);
	const settledRef = useRef(false);
	const saveQueueRef = useRef<Promise<unknown>>(Promise.resolve());
	const { toasts, showToast, dismissToast, pauseToast, resumeToast } = useToast();
	const bossShortcut = useBossShortcut();

	const { data, error, isLoading, mutate } = useSWR('bg-state', () => fetchState(false), {
		revalidateOnFocus: false,
		revalidateOnReconnect: false,
		revalidateIfStale: false,
	});

	const listOnScreen = onboardingDone === true && view === 'main' && !isLoading && settled;
	const { revealMode, revealCut, revealSkipping } = useOpenReveal({ listOnScreen, prefsLoaded, openRevealEnabled: prefs.openRevealEnabled });
	const { allLeagueLogoCache, leagueSchedules } = useLeagueLogoCache();

	const games = useMemo(() => data?.games ?? [], [data?.games]);

	const slateUnvouchable = games.length === 0 && (data?.slateShedLeagues?.length ?? 0) > 0;

	const suggestions = useMemo(() => suggestTabAssignments({
		tabs: openTabs.flatMap<SuggestionTab>(tab => tab.id === undefined || !tab.url
			? []
			: [{ id: tab.id, title: tab.title ?? '', url: tab.url }]),
		games,
		registry,
		dismissed: dismissedSuggestions,
		standbyStreamTabId,
	}), [openTabs, games, registry, dismissedSuggestions, standbyStreamTabId]);
	const scores = useMemo(() => data?.scores ?? [], [data?.scores]);
	const leagueLogos = useMemo<LeagueLogoMap>(
		() => ({ ...allLeagueLogoCache, ...data?.leagueLogos }),
		[allLeagueLogoCache, data?.leagueLogos]
	);
	const scoreHistory = useMemo(() => data?.scoreHistory ?? {}, [data?.scoreHistory]);
	const powerScoreHistory = useMemo(() => data?.powerScoreHistory ?? {}, [data?.powerScoreHistory]);
	const gameBoosts = useMemo(() => data?.gameBoosts ?? {}, [data?.gameBoosts]);
	const onStandbyStream = data?.onStandbyStream ?? false;
	const heldSwitch = data?.heldSwitch ?? null;
	const favoriteTeamIds = useMemo(() => new Set(prefs.favoriteTeamIds), [prefs.favoriteTeamIds]);
	const rivalTeamIds = useMemo(() => new Set(prefs.rivalTeamIds), [prefs.rivalTeamIds]);
	const confettiCanvasRef = useFavoriteScoreConfetti({ games, favoriteTeamIds, stage: popupConfettiStage, onMainView: view === 'main' });

	useEffect(() => {
		const init = async () => {
			setProfiles(await followSyncedProfile().catch(() => defaultProfiles));
			const [{ prefs: normalizedPrefs, hasStored: hasStoredPrefs }, localResult, storedRoster, storedRivalries] = await Promise.all([
				loadStoredUserPreferencesWithPresence(),
				browser.storage.local.get({ ...deviceFlagDefaults, [reviewPromptStorageKey]: null, [releaseNotesSeenVersionKey]: null }),
				loadFantasyRoster().catch(() => []),
				loadRivalries().catch(() => createEmptyRivalries()),
			]);
			prefsRef.current = normalizedPrefs;
			fantasyRosterRef.current = storedRoster;
			setFantasyRoster(storedRoster);
			rivalriesRef.current = storedRivalries;
			setRivalries(storedRivalries);
			setPrefs(normalizedPrefs);
			setPrefsLoaded(true);
			setDemoMode(localResult.demoMode as boolean);
			setDemoSeason(isDemoSeason(localResult.demoSeason) ? localResult.demoSeason : 'real');
			setStandbyOnboardingDone(localResult.standbyOnboardingDone as boolean);
			setMultiviewOnboardingDone(localResult.multiviewOnboardingDone === true);
			setReviewPromptState(normalizeReviewPromptState(localResult[reviewPromptStorageKey]));

			const onboardingFlag = localResult.onboardingCompleted === true;
			const releaseNotes = checkReleaseNotes(localResult[releaseNotesSeenVersionKey], currentVersion, onboardingFlag);
			if (releaseNotes === 'show') setShowReleaseNotes(true);
			if (releaseNotes === 'record') void browser.storage.local.set({ [releaseNotesSeenVersionKey]: currentVersion });

			if (!onboardingFlag && hasStoredPrefs) {
				void browser.storage.local.set({ onboardingCompleted: true });
				setOnboardingDone(true);
			} else {
				setOnboardingDone(onboardingFlag);
			}
		};

		void init();

		browser.storage.session.get({
			tabRegistry: [],
			standbyStreamTabId: null,
			[tabSuggestionDismissalsKey]: [],
			[finishedTabNoticeKey]: null,
			[restoredTabsNoticeKey]: null,
			[channelPickDetailKey]: null,
		}).then(result => {
			setRegistry(result.tabRegistry as TabRegistration[]);
			setPendingDetailId(readChannelPickDetail(result[channelPickDetailKey], Date.now()));
			setStandbyStreamTabId((result.standbyStreamTabId as number | null) ?? null);
			setDismissedSuggestions(normalizeDismissedSuggestions(result[tabSuggestionDismissalsKey]));

			const restored = result[restoredTabsNoticeKey];
			if (typeof restored === 'number' && restored > 0) {
				showToast(i18n.t('restore.toast', restored), 'info');
				void browser.storage.session.remove(restoredTabsNoticeKey);
			}

			const finishedTabs = normalizeFinishedTabNotice(result[finishedTabNoticeKey]);
			if (!finishedTabs) return;
			if (finishedTabs.freed > 0) showToast(i18n.t('finishedTabs.toastFreed', finishedTabs.freed), 'info');
			if (finishedTabs.closed > 0) showToast(i18n.t('finishedTabs.toastClosed', finishedTabs.closed), 'info');
			void browser.storage.session.remove(finishedTabNoticeKey);
		});

		void browser.tabs.query({ currentWindow: true }).then(tabs => {
			setOpenTabs(tabs.filter(tab => tab.url && isSuggestableUrl(tab.url)));
		});

		const lookupStandbyElsewhere = async () => {
			const { standbyStreamTabId: savedId } = await browser.storage.session.get({ standbyStreamTabId: null });
			if (typeof savedId !== 'number') return;
			const tab = await browser.tabs.get(savedId).catch(() => null);
			if (tab) setStandbyTabElsewhere(tab);
		};
		void lookupStandbyElsewhere();

		const settleTimer = setTimeout(() => {
			if (!settledRef.current) { settledRef.current = true; setSettled(true); }
		}, 5000);

		const handleMessage = (msg: unknown) => {
			if (!isScoreUpdateMessage(msg)) return;
			mutate(normalizeBackgroundState(msg), { revalidate: false });
			if (!settledRef.current) { settledRef.current = true; setSettled(true); }
		};
		browser.runtime.onMessage.addListener(handleMessage);
		const handleSessionChange = (changes: Record<string, { newValue?: unknown }>) => {
			if (changes.tabRegistry) setRegistry((changes.tabRegistry.newValue as TabRegistration[] | undefined) ?? []);
			if (changes.standbyStreamTabId) setStandbyStreamTabId((changes.standbyStreamTabId.newValue as number | null | undefined) ?? null);
			if (changes[channelPickDetailKey]?.newValue) setPendingDetailId(readChannelPickDetail(changes[channelPickDetailKey].newValue, Date.now()));
		};
		browser.storage.session.onChanged.addListener(handleSessionChange);
		return () => {
			clearTimeout(settleTimer);
			browser.runtime.onMessage.removeListener(handleMessage);
			browser.storage.session.onChanged.removeListener(handleSessionChange);
		};
	}, [mutate, showToast]);

	useEffect(() => {
		if (data && !settledRef.current) { settledRef.current = true; setSettled(true); }
	}, [data]);

	useEffect(() => {
		if (view !== 'detail' || !selectedGameId) return;
		const selectedGameExists = games.some(game => game.id === selectedGameId);
		if (selectedGameExists) return;
		startTransition(() => {
			setSelectedGameId(null);
			setDetailFromBracket(false);
			setView('main');
		});
	}, [games, selectedGameId, view]);

	const afterPendingSaves = () => saveQueueRef.current.catch(() => {});

	const queueSave = <T,>(task: () => Promise<T>) => {
		const queued = afterPendingSaves().then(task);
		saveQueueRef.current = queued;
		return queued;
	};

	const persistPrefs = (nextPrefs: UserPreferences | ((currentPrefs: UserPreferences) => UserPreferences)) => {
		const rawNextPrefs = typeof nextPrefs === 'function' ? nextPrefs(prefsRef.current) : nextPrefs;
		const normalized = normalizeUserPreferences(rawNextPrefs);
		prefsRef.current = normalized;
		setPrefs(normalized);
		const syncPromise = queueSave(() => saveUserPrefs(normalized));
		void syncPromise.catch(() => {});
	};

	const watchedTeams = useWatchedTeams();
	const multiviewToggle = useMultiviewToggle(
		prefs.multiviewEnabled,
		enabled => persistPrefs(currentPrefs => ({ ...currentPrefs, multiviewEnabled: enabled })),
	);

	const pressBossButton = () => {
		const paused = { ...prefsRef.current, enabled: false };
		prefsRef.current = paused;
		setPrefs(paused);
		afterPendingSaves()
			.then(() => browser.runtime.sendMessage({ type: 'BOSS_BUTTON' } satisfies ExtensionMessage))
			.catch(() => {})
			.finally(() => window.close());
	};

	const onOnboardingSave = (leagues: LeagueId[], favorites: string[], teamPacks: TeamPack[] = []) => {
		persistPrefs(currentPrefs => ({ ...currentPrefs, enabledLeagues: leagues, favoriteTeamIds: favorites, teamPacks }));
		void browser.storage.local.set({ onboardingCompleted: true });
	};

	const onOnboardingComplete = (leagues: LeagueId[], favorites: string[], teamPacks: TeamPack[] = []) => {
		onOnboardingSave(leagues, favorites, teamPacks);
		showToast(i18n.t('app.welcomeToast'), 'success');
		settledRef.current = false;
		setSettled(false);
		setOnboardingDone(true);
		void (async () => {
			await afterPendingSaves();
			const refreshed = await fetchState(true);
			mutate(refreshed, { revalidate: false });
			if (!settledRef.current) { settledRef.current = true; setSettled(true); }
		})();
	};

	const adoptLiveSetup = async () => {
		const [nextPrefs, nextRoster, nextRivalries] = await Promise.all([
			loadStoredUserPreferencesWithPresence(),
			loadFantasyRoster().catch(() => []),
			loadRivalries().catch(() => createEmptyRivalries()),
		]);
		prefsRef.current = nextPrefs.prefs;
		fantasyRosterRef.current = nextRoster;
		rivalriesRef.current = nextRivalries;
		setPrefs(nextPrefs.prefs);
		setFantasyRoster(nextRoster);
		setRivalries(nextRivalries);
		settingsOnOpenRef.current = settingsSnapshot();
	};

	const runProfileChange = (change: () => Promise<profileList>, toast?: (list: profileList) => string) => {
		flushRivalries();
		setProfilesBusy(true);
		const done = queueSave(async () => {
			const list = await change();
			setProfiles(list);
			await adoptLiveSetup();
			if (toast) showToast(toast(list), 'success');
		});
		void done.catch(() => showToast(i18n.t('profiles.changeFailed'), 'error')).finally(() => setProfilesBusy(false));
		return done;
	};

	const profileActions = {
		onSwitch: (id: string) => {
			void runProfileChange(() => switchProfile(id), list => i18n.t('profiles.switchedToast', { name: activeProfileName(list) }));
		},
		onCreate: (name: string, fresh: boolean) => {
			const previousId = profiles.activeId;
			const blank = fresh ? { prefs: { ...createDefaultUserPreferences(uiLanguage()), theme: prefsRef.current.theme }, fantasyRoster: [], rivalries: createEmptyRivalries() } : undefined;
			void runProfileChange(() => createProfile(name, blank), fresh ? undefined : list => i18n.t('profiles.switchedToast', { name: activeProfileName(list) }))
				.then(() => {
					if (!fresh) return;
					freshProfileReturnIdRef.current = previousId;
					setFreshProfileSetup(true);
				}, () => {});
		},
		onRename: (id: string, name: string) => {
			void runProfileChange(() => renameProfile(id, name));
		},
		onDelete: (id: string) => {
			void runProfileChange(() => deleteProfile(id));
		},
	};

	const followRemoteSwitchRef = useRef(() => {});
	followRemoteSwitchRef.current = () => { void runProfileChange(followSyncedProfile); };
	useEffect(() => {
		const onSyncChanged = (changes: Record<string, unknown>) => {
			if (activeProfileSyncKey in changes) followRemoteSwitchRef.current();
		};
		browser.storage.sync.onChanged.addListener(onSyncChanged);
		return () => browser.storage.sync.onChanged.removeListener(onSyncChanged);
	}, []);

	const onFreshProfileLeave = () => {
		const returnToId = freshProfileReturnIdRef.current;
		freshProfileReturnIdRef.current = null;
		setFreshProfileSetup(false);
		if (returnToId) void runProfileChange(() => abandonProfile(profiles.activeId, returnToId));
	};

	const onFreshProfileComplete = (leagues: LeagueId[], favorites: string[], teamPacks: TeamPack[] = []) => {
		persistPrefs(currentPrefs => ({ ...currentPrefs, enabledLeagues: leagues, favoriteTeamIds: favorites, teamPacks }));
		settingsOnOpenRef.current = settingsSnapshot();
		freshProfileReturnIdRef.current = null;
		setFreshProfileSetup(false);
		showToast(i18n.t('profiles.switchedToast', { name: activeProfileName(profiles) }), 'success');
		closeSetup();
	};

	const onToggleLeague = (leagueId: LeagueId) => {
		persistPrefs(currentPrefs => withLeagueToggled(currentPrefs, leagueId));
	};

	const onToggleSport = (sport: SportType, selectAll: boolean) => {
		persistPrefs(currentPrefs => withSportToggled(currentPrefs, sport, selectAll));
	};

	const onReorderLeague = (fromIndex: number, toIndex: number) => {
		persistPrefs(currentPrefs => withLeagueMoved(currentPrefs, fromIndex, toIndex));
	};

	const onResetLeagueOrder = () => {
		persistPrefs(currentPrefs => withLeagueOrderReset(currentPrefs));
	};

	const onCollegeFilterChange = (leagueId: CollegeLeagueId, filter: CollegeFilter) => {
		persistPrefs(currentPrefs => ({
			...currentPrefs,
			collegeFilters: withCollegeFilter(currentPrefs.collegeFilters, leagueId, filter),
		}));
	};

	const onToggleSignal = (signal: SignalName) => {
		persistPrefs(currentPrefs => toggleModeSignal(currentPrefs, 'classic', signal));
	};

	const onFantasyRosterChange = (update: (current: FantasyRosterEntry[]) => FantasyRosterEntry[]) => {
		const next = update(fantasyRosterRef.current);
		fantasyRosterRef.current = next;
		setFantasyRoster(next);
		queueSave(() => saveFantasyRoster(next));
	};

	const flushRivalries = () => {
		clearTimeout(rivalriesSaveTimerRef.current);
		if (!rivalriesUnsavedRef.current) return;
		rivalriesUnsavedRef.current = false;
		const next = rivalriesRef.current;
		void queueSave(() => saveRivalries(next))
			.then(result => { if (!result.ok) showToast(i18n.t('rivalries.tooBig'), 'error'); })
			.catch(() => {});
	};

	const onRivalriesChange = (update: (current: StoredRivalries) => StoredRivalries) => {
		const next = normalizeRivalries(update(rivalriesRef.current));
		if (!rivalriesFitSync(next)) {
			showToast(i18n.t('rivalries.tooBig'), 'error');
			return;
		}
		rivalriesRef.current = next;
		setRivalries(next);
		rivalriesUnsavedRef.current = true;
		clearTimeout(rivalriesSaveTimerRef.current);
		rivalriesSaveTimerRef.current = setTimeout(flushRivalries, rivalriesSaveDelayMs);
	};

	const flushRivalriesRef = useRef(flushRivalries);
	flushRivalriesRef.current = flushRivalries;
	useEffect(() => {
		const flush = () => flushRivalriesRef.current();
		window.addEventListener('pagehide', flush);
		return () => window.removeEventListener('pagehide', flush);
	}, []);

	const onRegistryChange = (updated: TabRegistration[]) => {
		setRegistry(updated);
		void browser.storage.session.set({ tabRegistry: updated });
		void browser.runtime.sendMessage({ type: 'UPDATE_REGISTRY', tabRegistry: updated } satisfies ExtensionMessage);
	};

	const retireShownSuggestions = () => {
		const updated = dismissSuggestions(dismissedSuggestions, suggestions);
		setDismissedSuggestions(updated);
		void browser.storage.session.set({ [tabSuggestionDismissalsKey]: updated });
	};

	const onApplySuggestions = (accepted: TabSuggestion[]) => {
		onRegistryChange(applyTabSuggestions(registry, accepted));
		retireShownSuggestions();
		setView('main');
		showToast(i18n.t('suggest.toastApplied', accepted.length), 'success');
	};

	const onDismissSuggestions = () => {
		retireShownSuggestions();
		setView('main');
	};

	const toggleFavoriteTeam = (leagueId: LeagueId, teamId: string) => {
		if (isTeamListed(new Set(prefsRef.current.favoriteTeamIds), leagueId, teamId)) watchedTeams.pass([createFavoriteTeamKey(leagueId, teamId)]);
		persistPrefs(currentPrefs => withFavoriteTeamToggled(currentPrefs, leagueId, teamId));
	};

	const toggleRivalTeam = (leagueId: LeagueId, teamId: string) => {
		persistPrefs(currentPrefs => withRivalTeamToggled(currentPrefs, leagueId, teamId));
	};

	const followCity = (list: TeamPackList, marketId: string) => {
		persistPrefs(currentPrefs => withTeamPackFollowed(currentPrefs, list, marketId));
	};

	const unfollowCity = (marketId: string) => {
		const listed = prefsRef.current.favoriteTeamIds;
		persistPrefs(currentPrefs => withTeamPackUnfollowed(currentPrefs, marketId));
		const kept = new Set(prefsRef.current.favoriteTeamIds);
		watchedTeams.pass(listed.filter(key => !kept.has(key)));
	};

	const onSetStandbyTab = (tabId: number | null) => {
		setStandbyStreamTabId(tabId);
		void browser.runtime.sendMessage({ type: 'SET_STANDBY_STREAM_TAB', tabId } satisfies ExtensionMessage);
	};

	const onStandbyOnboardingDone = () => {
		setStandbyOnboardingDone(true);
		void browser.storage.local.set({ standbyOnboardingDone: true });
	};

	const onMultiviewOnboardingDone = () => {
		setMultiviewOnboardingDone(true);
		void browser.storage.local.set({ multiviewOnboardingDone: true });
	};

	const settingsSnapshot = () => JSON.stringify([prefsRef.current, demoMode, demoSeason, standbyStreamTabId, fantasyRosterRef.current, rivalriesRef.current]);
	const settingsOnOpenRef = useRef('');

	const openSetup = () => {
		settingsOnOpenRef.current = settingsSnapshot();
		setView('setup');
	};

	const closeSetup = () => {
		flushRivalries();
		setView('main');
		if (settingsSnapshot() !== settingsOnOpenRef.current) showToast(i18n.t('app.settingsSavedToast'), 'success');
		void (async () => {
			await afterPendingSaves();
			const refreshed = await fetchState(true);
			mutate(refreshed, { revalidate: false });
		})();
	};

	const openGameDetail = (gameId: string) => {
		startTransition(() => {
			setSelectedGameId(gameId);
			setDetailFromBracket(false);
			setView('detail');
		});
	};

	const openBracket = (game: Game) => {
		setBracketOrigin({ game, focusGameId: game.id });
		setDetailFromBracket(false);
		setView('bracket');
	};

	const openGameFromBracket = (gameId: string) => {
		setBracketOrigin(origin => origin && { ...origin, focusGameId: gameId });
		setSelectedGameId(gameId);
		setDetailFromBracket(true);
		setView('detail');
	};

	const closeBracket = () => {
		if (bracketOrigin) setSelectedGameId(bracketOrigin.game.id);
		setView('detail');
	};

	useEffect(() => {
		if (!pendingDetailId || !games.some(game => game.id === pendingDetailId)) return;
		setPendingDetailId(null);
		void browser.storage.session.remove(channelPickDetailKey);
		startTransition(() => {
			setSelectedGameId(pendingDetailId);
			setDetailFromBracket(false);
			setView('detail');
		});
	}, [games, pendingDetailId]);

	const closeGameDetail = () => {
		if (detailFromBracket && bracketOrigin) {
			setDetailFromBracket(false);
			setView('bracket');
			return;
		}
		startTransition(() => setView('main'));
	};

	const persistReviewPromptState = (nextState: ReviewPromptState) => {
		setReviewPromptState(nextState);
		void browser.storage.local.set({ [reviewPromptStorageKey]: nextState });
	};

	const dismissReviewPrompt = () => {
		persistReviewPromptState(markReviewPromptDismissed(reviewPromptState));
	};

	const leaveReview = () => {
		persistReviewPromptState(markReviewPromptReviewed(reviewPromptState));
		void browser.tabs.create({
			url: getReviewPromptUrl(browser.runtime.id, navigator.userAgent),
		});
	};

	const retireReleaseNotes = () => {
		setShowReleaseNotes(false);
		void browser.storage.local.set({ [releaseNotesSeenVersionKey]: currentVersion });
	};

	const readReleaseNotes = () => {
		retireReleaseNotes();
		void browser.tabs.create({ url: websitePage(uiLanguage() ?? 'en', releaseNotesPath(currentVersion)) });
	};

	const selectedGame = selectedGameId ? games.find(game => game.id === selectedGameId) : undefined;
	const selectedScore = selectedGameId ? scores.find(score => score.gameId === selectedGameId) : undefined;
	const selectedScoreHistory = (selectedGameId && scoreHistory[selectedGameId]) || noSnapshots;
	const selectedPowerScoreHistory = (selectedGameId && powerScoreHistory[selectedGameId]) || noPowerScoreSnapshots;
	const selectedHasBracket = selectedGame ? bracketKindOf(selectedGame) !== null : false;

	if (onboardingDone === null) return <div className='popup-root' />;

	if (onboardingDone === false) {
		return (
			<TranslationContext.Provider value={i18n.t}>
				<OnboardingView
					leagueLogos={leagueLogos}
					onComplete={onOnboardingComplete}
					onSave={onOnboardingSave}
					onStartWalkthrough={(leagues, favorites, teamPacks) => {
						onOnboardingComplete(leagues, favorites, teamPacks);
						setWalkthroughActive(true);
					}}
				/>
			</TranslationContext.Provider>
		);
	}

	if (freshProfileSetup) {
		return (
			<TranslationContext.Provider value={i18n.t}>
				<OnboardingView
					leagueLogos={leagueLogos}
					startStep={2}
					onComplete={onFreshProfileComplete}
					onLeave={onFreshProfileLeave}
				/>
			</TranslationContext.Provider>
		);
	}

	if (walkthroughActive) {
		return (
			<TranslationContext.Provider value={i18n.t}>
				<WalkthroughView onComplete={() => setWalkthroughActive(false)} leagues={prefs.enabledLeagues} scoringMode={prefs.scoringMode} />
			</TranslationContext.Provider>
		);
	}

	return (
		<TranslationContext.Provider value={i18n.t}>
		<StaleLeaguesProvider shedLeagues={data?.slateShedLeagues} lastGoodAt={data?.leagueLastGoodAt} stuckSince={data?.stuckSince}>
		<div className='popup-root'>
			<canvas ref={confettiCanvasRef} className='popup-confetti-canvas' aria-hidden='true' />
			<ToastContainer toasts={toasts} onDismiss={dismissToast} onPause={pauseToast} onResume={resumeToast} />
			<ViewTransition key={view} name='popup-view' default='none' share='auto'>
				<div className={`popup-view-shell${navigated ? '' : ' is-opening-view'}${viewSlide === 'back' ? ' is-returning' : ''}${morphArrival ? ' is-morph-arrival' : ''}`}>
					{view === 'setup' && (
						<SetupView
							prefs={prefs}
							watchedTeams={watchedTeams.snapshot}
							onPassTeams={watchedTeams.pass}
							prefsLoaded={prefsLoaded}
							demoMode={demoMode}
							demoSeason={demoSeason}
							leagueLogos={leagueLogos}
							leagueSchedules={leagueSchedules}
							favoriteTeamIds={favoriteTeamIds}
							standbyStreamTabId={standbyStreamTabId}
							standbyTabElsewhere={standbyTabElsewhere}
							standbyOnboardingDone={standbyOnboardingDone}
							openTabs={openTabs}
							registry={registry}
							formatTabLabel={tab => formatTabLabel(tab, openTabs)}
							onClose={closeSetup}
							onSensitivityChange={val => persistPrefs(currentPrefs => ({ ...currentPrefs, sensitivity: val as UserPreferences['sensitivity'] }))}
							onCooldownChange={val => persistPrefs(currentPrefs => ({ ...currentPrefs, cooldownSeconds: val }))}
							onStreamDelayChange={val => persistPrefs(currentPrefs => ({ ...currentPrefs, switchDelaySeconds: val }))}
							onToggleContentAwareSwitching={() => persistPrefs(currentPrefs => ({ ...currentPrefs, contentAwareSwitching: !currentPrefs.contentAwareSwitching }))}
							onFavoriteTeamBonusChange={val => persistPrefs(currentPrefs => ({ ...currentPrefs, favoriteTeamBonusPoints: val }))}
							onToggleFavoriteTeam={toggleFavoriteTeam}
							rivalTeamIds={rivalTeamIds}
							onToggleRivalTeam={toggleRivalTeam}
							onFollowCity={followCity}
							onUnfollowCity={unfollowCity}
							onToggleLeague={onToggleLeague}
							onToggleSport={onToggleSport}
							onReorderLeague={onReorderLeague}
							onResetLeagueOrder={onResetLeagueOrder}
							onCollegeFilterChange={onCollegeFilterChange}
							onToggleGroupByLeague={() => persistPrefs(currentPrefs => ({ ...currentPrefs, groupByLeague: !currentPrefs.groupByLeague }))}
							onToggleShowUpcoming={() => persistPrefs(currentPrefs => ({ ...currentPrefs, showUpcomingGames: !currentPrefs.showUpcomingGames }))}
							onToggleKeepFinalGames={() => persistPrefs(currentPrefs => ({ ...currentPrefs, keepFinalGames: !currentPrefs.keepFinalGames }))}
							onFinishedTabActionChange={action => persistPrefs(currentPrefs => ({ ...currentPrefs, finishedTabAction: action }))}
							onThemeChange={choice => persistPrefs(currentPrefs => ({ ...currentPrefs, theme: choice }))}
							onUpcomingGamesDaysChange={val => persistPrefs(currentPrefs => ({ ...currentPrefs, upcomingGamesDays: val }))}
							onToggleProTips={() => persistPrefs(currentPrefs => ({ ...currentPrefs, proTipsEnabled: !currentPrefs.proTipsEnabled }))}
							onToggleNotifications={() => persistPrefs(currentPrefs => ({ ...currentPrefs, notificationsEnabled: !currentPrefs.notificationsEnabled }))}
							onToggleSinceYouLeft={() => persistPrefs(currentPrefs => ({ ...currentPrefs, sinceYouLeft: !currentPrefs.sinceYouLeft }))}
							bossShortcut={bossShortcut}
							onBossDecoyChange={url => persistPrefs(currentPrefs => ({ ...currentPrefs, bossDecoyUrl: url }))}
							onToggleDemo={() => {
								const next = !demoMode;
								setDemoMode(next);
								void browser.runtime.sendMessage({ type: 'SET_DEMO_MODE', enabled: next } satisfies ExtensionMessage);
							}}
							onDemoSeasonChange={season => {
								setDemoSeason(season);
								void browser.storage.local.set({ demoSeason: season });
							}}
							onToggleStandbyStream={() => persistPrefs(currentPrefs => ({ ...currentPrefs, standbyStreamEnabled: !currentPrefs.standbyStreamEnabled }))}
							onStandbyThresholdChange={val => persistPrefs(currentPrefs => ({ ...currentPrefs, standbyStreamThreshold: val }))}
							onSetStandbyTab={onSetStandbyTab}
							onStandbyOnboardingDone={onStandbyOnboardingDone}
							multiviewAvailable={multiviewToggle.available}
							multiviewOn={multiviewToggle.on}
							multiviewOnboardingDone={multiviewOnboardingDone}
							onMultiviewOnboardingDone={onMultiviewOnboardingDone}
							onToggleMultiview={multiviewToggle.toggle}
							onMultiviewThresholdChange={val => persistPrefs(currentPrefs => ({ ...currentPrefs, multiviewThreshold: val }))}
							onMultiviewGamesChange={choice => persistPrefs(currentPrefs => ({ ...currentPrefs, multiviewGames: choice }))}
							onMultiviewMaxBoxesChange={val => persistPrefs(currentPrefs => ({ ...currentPrefs, multiviewMaxBoxes: val }))}
							onToggleBetting={() => persistPrefs(currentPrefs => ({ ...currentPrefs, bettingEnabled: !currentPrefs.bettingEnabled }))}
							onToggleTemperatureUnit={() => persistPrefs(currentPrefs => ({ ...currentPrefs, temperatureUnit: nextTemperatureUnit(currentPrefs.temperatureUnit, currentPrefs.romerUnlocked) }))}
							onUnlockRomer={() => persistPrefs(currentPrefs => ({ ...currentPrefs, romerUnlocked: true, temperatureUnit: 'Ro' }))}
							onToggleOpenReveal={() => persistPrefs(currentPrefs => ({ ...currentPrefs, openRevealEnabled: !currentPrefs.openRevealEnabled }))}
							onToggleHolidayDecorations={() => persistPrefs(currentPrefs => ({ ...currentPrefs, holidayDecorationsEnabled: !currentPrefs.holidayDecorationsEnabled }))}
							onToggleHolidaySnow={() => persistPrefs(currentPrefs => ({ ...currentPrefs, holidaySnowEnabled: !currentPrefs.holidaySnowEnabled }))}
							onToggleHolidayLights={() => persistPrefs(currentPrefs => ({ ...currentPrefs, holidayLightsEnabled: !currentPrefs.holidayLightsEnabled }))}
							onToggleHolidayLeaves={() => persistPrefs(currentPrefs => ({ ...currentPrefs, holidayLeavesEnabled: !currentPrefs.holidayLeavesEnabled }))}
							onToggleHolidayChristmas={() => persistPrefs(currentPrefs => ({ ...currentPrefs, holidayChristmasEnabled: !currentPrefs.holidayChristmasEnabled }))}
							onToggleHolidayBunting={() => persistPrefs(currentPrefs => ({ ...currentPrefs, holidayBuntingEnabled: !currentPrefs.holidayBuntingEnabled }))}
							onToggleHolidayFireworks={() => persistPrefs(currentPrefs => ({ ...currentPrefs, holidayFireworksEnabled: !currentPrefs.holidayFireworksEnabled }))}
							onToggleHolidayBowls={() => persistPrefs(currentPrefs => ({ ...currentPrefs, holidayBowlsEnabled: !currentPrefs.holidayBowlsEnabled }))}
							onPostseasonBoostChange={val => persistPrefs(currentPrefs => ({ ...currentPrefs, postseasonBoostPoints: val }))}
							onRivalryBoostChange={val => persistPrefs(currentPrefs => ({ ...currentPrefs, rivalryBoostPoints: val }))}
							rivalries={rivalries}
							onRivalriesChange={onRivalriesChange}
							onToggleSignal={onToggleSignal}
							onToggleModeSignal={(mode, signal) => persistPrefs(currentPrefs => toggleModeSignal(currentPrefs, mode, signal))}
							onScoringModeChange={mode => persistPrefs(currentPrefs => ({ ...currentPrefs, scoringMode: mode }))}
							onLeagueModeChange={(league, mode) => persistPrefs(currentPrefs => ({ ...currentPrefs, leagueModes: withLeagueMode(currentPrefs.leagueModes, league, mode) }))}
							onFantasyBlendChange={value => persistPrefs(currentPrefs => ({ ...currentPrefs, fantasyBlend: value }))}
							onFantasyRuleChange={(sport, rule, points) => persistPrefs(currentPrefs => ({ ...currentPrefs, fantasyScoring: withFantasyRule(currentPrefs.fantasyScoring, sport, rule, points) }))}
							onFantasyRulesReset={sport => persistPrefs(currentPrefs => ({ ...currentPrefs, fantasyScoring: withoutFantasySport(currentPrefs.fantasyScoring, sport) }))}
							fantasyRoster={fantasyRoster}
							onFantasyRosterChange={onFantasyRosterChange}
							profiles={profiles}
							profilesBusy={profilesBusy}
							profileActions={profileActions}
							onLeaveReview={leaveReview}
						/>
					)}
					{view === 'main' && (
						<MainView
							prefs={prefs}
							prefsLoaded={prefsLoaded}
							isLoading={isLoading || !settled}
							hasError={Boolean(error && !data) || slateUnvouchable}
							onRefresh={() => mutate(() => fetchState(true), { revalidate: false })}
							games={games}
							scores={scores}
							leagueLogos={leagueLogos}
							leagueSchedules={leagueSchedules}
							registry={registry}
							favoriteTeamIds={favoriteTeamIds}
							gameBoosts={gameBoosts}
							openTabs={openTabs}
							standbyStreamTabId={standbyStreamTabId}
							onStandbyStream={onStandbyStream}
							heldSwitch={heldSwitch}
							onOpenGameDetail={openGameDetail}
							onOpenSetup={openSetup}
							suggestionCount={suggestions.length}
							onReviewSuggestions={() => setView('suggest')}
							onDismissSuggestions={onDismissSuggestions}
							onStartWalkthrough={() => setWalkthroughActive(true)}
							onOpenGuide={openGuide}
							showReviewPrompt={shouldShowReviewPrompt(reviewPromptState)}
							onToggleEnabled={() => persistPrefs(currentPrefs => ({ ...currentPrefs, enabled: !currentPrefs.enabled }))}
							onBossButton={pressBossButton}
							bossShortcut={bossShortcut}
							onDismissReviewPrompt={dismissReviewPrompt}
							missingTabs={data?.missingTabs ?? noMissingTabs}
							onReopenMissingTabs={() => void sendMissingTabs('REOPEN_MISSING_TABS')}
							onDismissMissingTabs={() => void sendMissingTabs('DISMISS_MISSING_TABS')}
							onLeaveReview={leaveReview}
							releaseNotesVersion={showReleaseNotes ? releaseLineLabel(currentVersion) : null}
							onDismissReleaseNotes={retireReleaseNotes}
							onReadReleaseNotes={readReleaseNotes}
							onToggleFavoriteTeam={toggleFavoriteTeam}
							onRegistryChange={onRegistryChange}
							formatTabLabel={tab => formatTabLabel(tab, openTabs)}
							scrollOffsetRef={mainScrollOffset}
							selectedDayKey={selectedDayKey}
							onSelectDay={setSelectedDayKey}
							searchQuery={searchQuery}
							onSearchQueryChange={setSearchQuery}
							revealMode={revealMode}
							revealCut={revealCut}
							revealSkipping={revealSkipping}
						/>
					)}
					{view === 'suggest' && (
						<SuggestView
							suggestions={suggestions}
							games={games}
							openTabs={openTabs}
							formatTabLabel={tab => formatTabLabel(tab, openTabs)}
							onApply={onApplySuggestions}
							onBack={() => setView('main')}
						/>
					)}
					{view === 'detail' && selectedGame && (
						<GameDetailView
							game={selectedGame}
							excitementResult={selectedScore}
							scoreHistory={selectedScoreHistory}
							powerScoreHistory={selectedPowerScoreHistory}
							proTipsEnabled={prefs.proTipsEnabled}
							gameBoosts={gameBoosts}
							bettingPrefs={{
								bettingEnabled: prefs.bettingEnabled,
							}}
							weatherPrefs={{
								temperatureUnit: prefs.temperatureUnit,
							}}
							decorationPrefs={{
								holidayDecorationsEnabled: prefs.holidayDecorationsEnabled,
								holidaySnowEnabled: prefs.holidaySnowEnabled,
								holidayLightsEnabled: prefs.holidayLightsEnabled,
								holidayLeavesEnabled: prefs.holidayLeavesEnabled,
								holidayChristmasEnabled: prefs.holidayChristmasEnabled,
								holidayBuntingEnabled: prefs.holidayBuntingEnabled,
								holidayFireworksEnabled: prefs.holidayFireworksEnabled,
								holidayBowlsEnabled: prefs.holidayBowlsEnabled,
							}}
							decorationDate={resolveDecorationDate(new Date(), demoMode ? demoSeason : 'real')}
							lastUpdatedAt={data?.leagueLastGoodAt[selectedGame.league]}
							disabledSignals={prefs.disabledSignals}
							fantasyRoster={fantasyRoster}
							favoriteTeamIds={favoriteTeamIds}
							openTabs={openTabs}
							games={games}
							registry={registry}
							standbyStreamTabId={standbyStreamTabId}
							onToggleFavoriteTeam={toggleFavoriteTeam}
							onRegistryChange={onRegistryChange}
							formatTabLabel={tab => formatTabLabel(tab, openTabs)}
							onSetGameBoost={onSetGameBoost}
							onBack={closeGameDetail}
							onOpenBracket={selectedHasBracket ? () => openBracket(selectedGame) : undefined}
							theme={theme}
							catchUp={data?.catchUp}
						/>
					)}
					{view === 'bracket' && bracketOrigin && (
						<BracketView
							game={bracketOrigin.game}
							focusGameId={bracketOrigin.focusGameId}
							games={games}
							favoriteTeamIds={favoriteTeamIds}
							leagueLogos={leagueLogos}
							theme={theme}
							onOpenGame={openGameFromBracket}
							onClose={closeBracket}
						/>
					)}
					{view === 'detail' && !selectedGame && (
						<div className='popup-container d-flex flex-column justify-content-center align-items-center gap-3'>
							<div className='fw-bold fg-body'>{i18n.t('app.gameDetailsUnavailable')}</div>
							<button type='button' className='btn btn-sm btn-solid theme-primary' onClick={closeGameDetail}>{i18n.t('app.backToGames')}</button>
						</div>
					)}
				</div>
			</ViewTransition>
		</div>
		</StaleLeaguesProvider>
		</TranslationContext.Provider>
	);
};
