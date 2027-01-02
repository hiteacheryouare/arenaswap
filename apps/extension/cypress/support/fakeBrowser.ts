import type { BackgroundState, ExtensionMessage, GuideSlate, TabRegistration, UserPreferences } from '@arenaswap/core/types';

export interface fakeTab { id: number; title: string; url: string }

export interface fakeBrowserOptions {
	messages: Record<string, { message: string }>;
	state?: Partial<BackgroundState>;
	local?: Record<string, unknown>;
	session?: Record<string, unknown>;
	sync?: Record<string, unknown>;
	tabs?: fakeTab[];
	guideSlate?: GuideSlate;
}

export interface fakeBackground {
	state: BackgroundState;
	prefs: UserPreferences | null;
	registry: TabRegistration[];
	demoMode: boolean;
	standbyStreamTabId: number | null;
	sent: ExtensionMessage[];
	openedUrls: string[];
	guideSlate: GuideSlate;
	storage: { local: Map<string, unknown>; session: Map<string, unknown>; sync: Map<string, unknown> };
	pushScores: (patch?: Partial<BackgroundState>) => void;
}

const fakeManifestVersion = '2.0.0';

const emptyState = (): BackgroundState => ({
	games: [],
	scores: [],
	leagueLogos: {},
	scoreHistory: {},
	powerScoreHistory: {},
	gameBoosts: {},
	onStandbyStream: false,
	standbyStreamTabId: null,
	slateShedLeagues: [],
	leagueLastGoodAt: {},
	stuckSince: {},
	heldSwitch: null,
	missingTabs: [],
	catchUp: null,
	hiddenResults: { gameIds: [], teamKeys: [] },
});

// Quirk: browser.storage.*.get takes either null (everything) or a defaults object, and resolves the
// defaults for keys that were never written.
const readStorage = (store: Map<string, unknown>, query: unknown): Record<string, unknown> => {
	if (query === null || query === undefined) return Object.fromEntries(store);
	if (typeof query === 'string') return { [query]: store.get(query) };
	if (Array.isArray(query)) return Object.fromEntries(query.map(key => [key, store.get(String(key))]));
	return Object.fromEntries(
		Object.entries(query as Record<string, unknown>)
			.map(([key, fallback]) => [key, store.has(key) ? store.get(key) : fallback]),
	);
};

// Quirk: Chrome's i18n runtime substitutes positionally ($1, $2) and returns '' for a missing key, which
// is how a typo'd key shows up as a blank in the UI instead of throwing.
const translate = (
	messages: Record<string, { message: string }>,
	key: string,
	substitutions?: string | string[],
): string => {
	const entry = messages[key];
	if (!entry) return '';
	const subs = substitutions === undefined ? [] : ([] as string[]).concat(substitutions);
	return entry.message.replace(/\$(\d)/g, (_, index: string) => subs[Number(index) - 1] ?? '');
};

export const installFakeBrowser = (win: Window, options: fakeBrowserOptions): fakeBackground => {
	const listeners = new Set<(message: unknown) => void>();

	const background: fakeBackground = {
		state: { ...emptyState(), ...options.state },
		prefs: null,
		registry: [],
		demoMode: false,
		standbyStreamTabId: null,
		sent: [],
		openedUrls: [],
		guideSlate: options.guideSlate ?? { games: [], leagueLogos: {}, monoLogos: {}, gameBoosts: {}, endTimes: {} },
		storage: {
			local:   new Map(Object.entries({ releaseNotesSeenVersion: fakeManifestVersion, ...options.local })),
			session: new Map(Object.entries(options.session ?? {})),
			sync:    new Map(Object.entries(options.sync ?? {})),
		},
		pushScores: patch => {
			background.state = { ...background.state, ...patch };
			const message = { type: 'SCORES_UPDATED', ...background.state } satisfies ExtensionMessage;
			for (const listener of listeners) listener(message);
		},
	};

	const handleMessage = (message: ExtensionMessage): unknown => {
		switch (message.type) {
			case 'GET_STATE':
				return background.state;

			case 'UPDATE_PREFS':
				background.prefs = message.prefs;
				return undefined;

			case 'UPDATE_REGISTRY':
				background.registry = message.tabRegistry;
				return undefined;

			case 'SET_GAME_BOOST':
				background.state.gameBoosts[message.gameId] = message.boost;
				return undefined;

			case 'SET_DEMO_MODE':
				background.demoMode = message.enabled;
				return undefined;

			case 'SET_STANDBY_STREAM_TAB':
				background.standbyStreamTabId = message.tabId;
				return undefined;

			case 'REOPEN_MISSING_TABS':
				background.openedUrls.push(...background.state.missingTabs.map(tab => tab.url));
				background.pushScores({ missingTabs: [] });
				return undefined;

			case 'DISMISS_MISSING_TABS':
				background.pushScores({ missingTabs: [] });
				return undefined;

			case 'CATCH_UP_SEEN':
				if (background.state.catchUp?.gameId === message.gameId) background.pushScores({ catchUp: null });
				return undefined;

			case 'GET_GUIDE_SLATE':
				return background.guideSlate;

			case 'GET_DEBUG_STATE':
				return null;

			case 'GET_MULTIVIEW':
				return null;

			case 'CHECK_DVR':
				return true;

			case 'SHOW_SCORE':
			case 'START_DVR':
			case 'CANCEL_DVR':
			case 'PLAY_DVR':
			case 'MOVE_DVR':
			case 'BOSS_BUTTON':
			case 'REFRESH_SCOREBOARDS':
			case 'SET_SESSION_RECORDING':
			case 'SCORES_UPDATED':
			case 'GUIDE_SLATE_UPDATED':
			case 'MULTIVIEW_UPDATED':
			case 'MULTIVIEW_READY':
			case 'MULTIVIEW_FRAME_STATUS':
			case 'DVR_BOX_VIDEO':
			case 'DVR_BOX_STUCK':
			case 'MULTIVIEW_MUTE':
			case 'MULTIVIEW_TILE':
				return undefined;

			default: {
				const unhandled: never = message;
				return unhandled;
			}
		}
	};

	const area = (store: Map<string, unknown>) => ({
		get: (query?: unknown) => Promise.resolve(readStorage(store, query ?? null)),
		set: (values: Record<string, unknown>) => {
			for (const [key, value] of Object.entries(values)) store.set(key, value);
			return Promise.resolve();
		},
		remove: (key: string) => { store.delete(key); return Promise.resolve(); },
		clear: () => { store.clear(); return Promise.resolve(); },
		onChanged: { addListener: () => {}, removeListener: () => {} },
	});

	const fake = {
		runtime: {
			// Quirk: WXT's shim picks globalThis.browser only when runtime.id is truthy.
			id: 'arenaswap-e2e',
			getManifest: () => ({ version: fakeManifestVersion, manifest_version: 3 }),
			getURL: (path: string) => `chrome-extension://arenaswap-e2e${path}`,
			sendMessage: (message: ExtensionMessage) => {
				background.sent.push(message);
				return Promise.resolve(handleMessage(message));
			},
			onMessage: {
				addListener: (listener: (message: unknown) => void) => { listeners.add(listener); },
				removeListener: (listener: (message: unknown) => void) => { listeners.delete(listener); },
			},
		},
		storage: {
			local:   area(background.storage.local),
			session: area(background.storage.session),
			sync:    area(background.storage.sync),
		},
		tabs: {
			query: () => Promise.resolve(options.tabs ?? []),
			create: ({ url }: { url: string }) => {
				background.openedUrls.push(url);
				return Promise.resolve({ id: 9000 + background.openedUrls.length, url, title: url });
			},
		},
		commands: { getAll: () => Promise.resolve([]) },
		permissions: { contains: () => Promise.resolve(false), request: () => Promise.resolve(false) },
		i18n: {
			getUILanguage: () => 'en-US',
			getMessage: (key: string, substitutions?: string | string[]) =>
				translate(options.messages, key, substitutions),
		},
	};

	(win as unknown as { browser: unknown }).browser = fake;
	(win as unknown as { chrome: unknown }).chrome = fake;
	return background;
};
