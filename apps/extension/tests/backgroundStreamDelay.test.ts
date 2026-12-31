import { createDefaultUserPreferences, normalizeUserPreferences } from '@arenaswap/core/constants';
import type { BackgroundState, Game, GuideSlate, LeagueId, TabRegistration, UserPreferences } from '@arenaswap/core/types';

jest.mock('@porkyproductions/hat', () => ({
	randomInRange: jest.fn().mockImplementation((_min: number, max: number) => max),
}));

jest.mock('@arenaswap/sideline', () => ({
	...jest.requireActual('@arenaswap/sideline'),
	fetchGamesWithLeagueLogos: jest.fn(),
	fetchNextScheduledStart: jest.fn().mockResolvedValue(null),
	fetchWinProbability: jest.fn().mockResolvedValue([]),
	fetchCompetitionSituation: jest.fn().mockResolvedValue({}),
	fetchTeamMonoLogos: jest.fn().mockResolvedValue({}),
}));

const flushPromises = () => new Promise<void>(r => setImmediate(r));
const drain = async (rounds = 16) => {
	for (let i = 0; i < rounds; i++) await flushPromises();
};

const bootAt = 1_000_000;
const awayScoresAt = bootAt + 20_000;
const registry: TabRegistration[] = [{ gameId: 'watched', tabId: 2 }, { gameId: 'other', tabId: 3 }];

let tabsUpdate: jest.Mock;
let notify: jest.Mock;
let runtimeSend: jest.Mock;
let onMessageHandler!: (msg: unknown) => unknown;

const nba = (id: string, home: number, away: number, period: number, clockSeconds: number): Game => ({
	id,
	league: 'nba' as LeagueId,
	sportType: 'basketball',
	status: 'in',
	homeTeam: { id: `${id}-h`, name: 'Home', abbreviation: 'HOM', score: home },
	awayTeam: { id: `${id}-a`, name: 'Away', abbreviation: 'AWY', score: away },
	period,
	clockSeconds,
	lastPlayId: String(Math.floor(Date.now() / 1000)),
	lastPlayType: 'Jump Shot',
});

const serveGames = () => {
	const fetchMock = (require('@arenaswap/sideline') as { fetchGamesWithLeagueLogos: jest.Mock }).fetchGamesWithLeagueLogos;
	fetchMock.mockImplementation(() => {
		const scored = Date.now() >= awayScoresAt;
		const running = Math.floor((Date.now() - bootAt) / 1000);
		return Promise.resolve({
			games: [nba('watched', 40, 38, 2, 600 - running), nba('other', 100, scored ? 102 : 99, 4, scored ? 160 : 180)],
			leagueLogos: {},
			shedLeagues: [],
		});
	});
};

const store = (initial: Record<string, unknown>) => ({
	get: jest.fn().mockImplementation((request: unknown) => {
		if (typeof request === 'string') return Promise.resolve(request in initial ? { [request]: initial[request] } : {});
		return Promise.resolve(Object.fromEntries(Object.entries(request as Record<string, unknown>).map(([key, fallback]) => [key, key in initial ? initial[key] : fallback])));
	}),
	set: jest.fn().mockImplementation((patch: Record<string, unknown>) => {
		Object.assign(initial, patch);
		return Promise.resolve();
	}),
});

const finalAt = bootAt + 60_000;

const serveAFinish = () => {
	const fetchMock = (require('@arenaswap/sideline') as { fetchGamesWithLeagueLogos: jest.Mock }).fetchGamesWithLeagueLogos;
	fetchMock.mockImplementation((_leagues: LeagueId[], { includeFinal }: { includeFinal: boolean }) => {
		const isOver = Date.now() >= finalAt;
		const other = nba('other', 100, isOver ? 101 : 99, 4, isOver ? 0 : 20);
		return Promise.resolve({
			games: [nba('watched', 40, 38, 2, 600), ...(isOver ? (includeFinal ? [{ ...other, status: 'post' as const }] : []) : [other])],
			leagueLogos: {},
			shedLeagues: [],
		});
	});
};

const startWorker = async (prefs: Partial<UserPreferences>) => {
	jest.resetModules();
	jest.useFakeTimers({ doNotFake: ['setImmediate'] });
	jest.setSystemTime(bootAt);

	tabsUpdate = jest.fn().mockResolvedValue(undefined);
	runtimeSend = jest.fn().mockResolvedValue(undefined);
	notify = jest.fn().mockResolvedValue(undefined);

	(globalThis as { defineBackground?: unknown }).defineBackground = (fn: () => void) => fn();
	(globalThis as { browser?: unknown }).browser = {
		storage: {
			onChanged: { addListener: () => {} },
			sync: { ...store({ prefs: normalizeUserPreferences({ ...createDefaultUserPreferences(), ...prefs }) }), onChanged: { addListener: () => {} } },
			session: store({ tabRegistry: registry }),
			local: store({ demoMode: false }),
		},
		runtime: {
			getPlatformInfo: jest.fn().mockResolvedValue({}),
			sendMessage: runtimeSend,
			onStartup: { addListener: () => {} },
			onMessage: { addListener: (h: (msg: unknown) => unknown) => { onMessageHandler = h; } },
		},
		tabs: {
			query: jest.fn().mockImplementation((query: { active?: boolean }) => Promise.resolve(query.active ? [{ id: 2 }] : [1, 2, 3].map(id => ({ id, windowId: 1 })))),
			update: tabsUpdate,
			create: jest.fn().mockResolvedValue(undefined),
			remove: jest.fn().mockResolvedValue(undefined),
			onActivated: { addListener: () => {} },
			onCreated: { addListener: () => {} },
			onRemoved: { addListener: () => {} },
			onUpdated: { addListener: () => {} },
		},
		windows: {
			update: jest.fn().mockResolvedValue(undefined),
			get: jest.fn().mockResolvedValue({ id: 1, state: 'normal' }),
			getLastFocused: jest.fn().mockResolvedValue({ id: 1, state: 'normal' }),
		},
		commands: { onCommand: { addListener: () => {} } },
		alarms: { create: jest.fn(), clear: jest.fn(), onAlarm: { addListener: () => {} } },
		notifications: { onClicked: { addListener: jest.fn() }, create: notify, clear: jest.fn().mockResolvedValue(true) },
		i18n: { getUILanguage: () => 'en' },
	};

	serveGames();
	require('../entrypoints/background');
	await drain();
};

const advanceTo = async (at: number) => {
	while (Date.now() < at) {
		jest.advanceTimersByTime(1_000);
		await drain(4);
	}
	await drain(40);
};

const popupState = async () => {
	const state = onMessageHandler({ type: 'GET_STATE' }) as Promise<BackgroundState>;
	await drain();
	return state;
};

const otherGame = (state: BackgroundState) => state.games.find(game => game.id === 'other')!;
const switchedToOther = () => tabsUpdate.mock.calls.some(([tabId, change]) => tabId === 3 && change.active === true);
const switchTitle = (): string | undefined => notify.mock.calls.map(([, options]) => options.title as string).find(title => title.startsWith('Switched'));

const switching: Partial<UserPreferences> = {
	enabled: true,
	enabledLeagues: ['nba' as LeagueId],
	sensitivity: 7,
	cooldownSeconds: 0,
	notificationsEnabled: true,
	contentAwareSwitching: false,
};

afterEach(() => {
	jest.useRealTimers();
});

describe('a stream 30 seconds behind', () => {
	const streamBehind = { ...switching, switchDelaySeconds: 30 };

	test('keeps the popup on the score your stream shows until the basket reaches it', async () => {
		await startWorker(streamBehind);

		await advanceTo(awayScoresAt + 15_000);
		const beforeItAirs = await popupState();
		expect(otherGame(beforeItAirs).awayTeam.score).toBe(99);
		expect(otherGame(beforeItAirs).clockSeconds).toBe(180);
		expect(beforeItAirs.scoreHistory.other!.every(point => point.awayScore === 99)).toBe(true);
		expect(beforeItAirs.scores.some(score => score.gameId === 'other')).toBe(true);

		await advanceTo(awayScoresAt + 50_000);
		const afterItAirs = await popupState();
		expect(otherGame(afterItAirs).awayTeam.score).toBe(102);
		expect(afterItAirs.scoreHistory.other!.at(-1)?.awayScore).toBe(102);
	});

	test('names the score from the moment it decided to switch, not the basket that came after', async () => {
		await startWorker(streamBehind);

		while (!switchedToOther() && Date.now() < bootAt + 120_000) await advanceTo(Date.now() + 1_000);
		expect(switchedToOther()).toBe(true);
		expect(Date.now()).toBeGreaterThan(awayScoresAt + 10_000);
		expect(switchTitle()).toBe('Switched → AWY 99–100 HOM');
	});
});

describe('a game that ends while a stream is 180 seconds behind', () => {
	const farBehind = { ...switching, enabled: false, switchDelaySeconds: 180, keepFinalGames: false };
	const guideSlate = async () => {
		const slate = onMessageHandler({ type: 'GET_GUIDE_SLATE' }) as Promise<GuideSlate>;
		await drain();
		return (await slate).games.find(game => game.id === 'other');
	};
	const lastBroadcast = (): BackgroundState => runtimeSend.mock.calls.map(([msg]) => msg).filter(msg => msg.type === 'SCORES_UPDATED').at(-1);

	test('stays live in the popup and the Guide until the final reaches the stream, then leaves', async () => {
		await startWorker(farBehind);
		serveAFinish();
		await guideSlate();
		await advanceTo(finalAt + 60_000);
		expect(otherGame(await popupState())).toMatchObject({ status: 'in', awayTeam: { score: 99 } });
		expect((await popupState()).scores.some(score => score.gameId === 'other')).toBe(true);
		expect(await guideSlate()).toMatchObject({ status: 'in', awayTeam: { score: 99 } });

		await advanceTo(finalAt + 180_000 + 25_000);
		expect(otherGame(await popupState())).toBeUndefined();
		expect(otherGame(lastBroadcast())).toBeUndefined();
		expect(await guideSlate()).toMatchObject({ status: 'post', awayTeam: { score: 101 } });
	});
});

describe('with the stream delay Off', () => {
	test('shows the basket as soon as our sources have it', async () => {
		await startWorker({ ...switching, enabled: false, switchDelaySeconds: 0 });

		await advanceTo(awayScoresAt + 15_000);
		expect(otherGame(await popupState()).awayTeam.score).toBe(102);
	});
});
