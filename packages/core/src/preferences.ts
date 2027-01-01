import { allLeagueIds, builtInModes, defaultFantasyScoring, scoreMaxTotal } from 'powerscore';
import type { FantasyRule, FantasySport } from 'powerscore';
import { normalizeCollegeFilters } from './college';
import { normalizeDecorationPrefs } from './decorationPrefs';
import { createFavoriteTeamKey, isLeagueId, isTeamListed, parseFavoriteTeamKey } from './leagues';
import { defaultSwitchPrefs, normalizeSwitchPrefs } from './switchPrefs';
import { normalizeTeamPacks, reconcileTeamPacks } from './teamPacks';
import type { BuiltInModeId, FinishedTabAction, ScoringModeChoice, SignalName, ThemePreference, UserPreferences } from './types';

export const defaultSensitivity = 4 as const;
export const defaultCooldownSecs = 45;
export const defaultSwitchDelaySecs = 0;
export const defaultMultiviewThreshold = 55;
export const defaultStandbyStreamThreshold = 15;
export const scoreThresholdStep = 5;
export const multiviewMaxBoxesMin = 2;
export const multiviewMaxBoxesMax = 8;
export const defaultMultiviewMaxBoxes = 4;
export const defaultFavoriteTeamBonusPoints = 12;
export const defaultPostseasonBoostPoints = 8;
export const defaultRivalryBoostPoints = 8;
export const defaultFantasyBlend = 60;
export const defaultUpcomingGamesDays = 7;
export const upcomingGamesDaysMin = 1;
export const upcomingGamesDaysMax = 14;

export const guideMinUpcomingDays = 3;

export const sensitivityThresholds: Record<number, number> = {
	1: 37,
	2: 27,
	3: 18,
	4: 11,
	5: 6,
	6: 3,
	7: 1
};

export const allSignalNames: readonly SignalName[] = ['closeness', 'lateGame', 'momentum', 'leadChanges', 'comeback'] as const;

const isSensitivityValue = (value: unknown): value is UserPreferences['sensitivity'] => (
	typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 7
);

export const secondsSliderSteps: readonly number[] = [0, 15, 30, 45, 60, 90, 120, 180];
export const streamDelaySliderSteps: readonly number[] = [0, 5, 10, 15, 20, 30, 45, 60, 90, 120, 180];

const snapToSliderStep = (value: number, steps: readonly number[]): number => (
	steps.reduce((nearest, step) => (
		Math.abs(step - value) < Math.abs(nearest - value) ? step : nearest
	))
);

const normalizeSecondsPreference = (value: unknown, fallback: number, steps = secondsSliderSteps): number => (
	typeof value === 'number' && Number.isFinite(value)
		? snapToSliderStep(value, steps)
		: fallback
);

const normalizeScoreThreshold = (value: unknown, fallback: number): number => (
	typeof value === 'number' && Number.isFinite(value)
		? Math.max(0, Math.min(scoreMaxTotal, Math.round(value / scoreThresholdStep) * scoreThresholdStep))
		: fallback
);

export const boostPointsMax = scoreMaxTotal;

export const clampBoostPoints = (value: number): number => (
	Number.isFinite(value) ? Math.max(0, Math.min(boostPointsMax, Math.round(value))) : 0
);

const normalizeBoostPreference = (value: unknown, fallback: number): number => (
	typeof value === 'number' && Number.isFinite(value) ? clampBoostPoints(value) : fallback
);

const normalizeFavoriteTeamIds = (value: unknown): string[] => {
	if (!Array.isArray(value)) return [];

	const deduped: string[] = [];
	const seen = new Set<string>();

	for (const candidate of value) {
		if (typeof candidate !== 'string') continue;
		const parsedFavoriteTeamKey = parseFavoriteTeamKey(candidate);
		if (!parsedFavoriteTeamKey) continue;

		const favoriteTeamKey = createFavoriteTeamKey(parsedFavoriteTeamKey.leagueId, parsedFavoriteTeamKey.teamId);
		if (seen.has(favoriteTeamKey)) continue;
		seen.add(favoriteTeamKey);
		deduped.push(favoriteTeamKey);
	}

	return deduped;
};

const fahrenheitRegions: ReadonlySet<string> = new Set(['US', 'PR', 'GU', 'VI', 'AS', 'MP', 'UM', 'LR', 'BS', 'BZ', 'KY', 'PW', 'FM', 'MH']);

export const temperatureUnitForLocale = (locale?: string): 'F' | 'C' => {
	if (!locale) return 'F';
	try {
		const { region } = new Intl.Locale(locale.replace(/_/g, '-')).maximize();
		return region && !fahrenheitRegions.has(region) ? 'C' : 'F';
	} catch {
		return 'F';
	}
};

export const createDefaultUserPreferences = (locale?: string): UserPreferences => ({
	sensitivity: defaultSensitivity,
	cooldownSeconds: defaultCooldownSecs,
	switchDelaySeconds: defaultSwitchDelaySecs,
	enabledLeagues: [],
	favoriteTeamIds: [],
	favoriteTeamBonusPoints: defaultFavoriteTeamBonusPoints,
	rivalTeamIds: [],
	teamPacks: [],
	finishedTabAction: 'keep' as const,
	bossDecoyUrl: '',
	standbyStreamThreshold: defaultStandbyStreamThreshold,
	multiviewThreshold: defaultMultiviewThreshold,
	multiviewGames: 'hot' as const,
	multiviewMaxBoxes: defaultMultiviewMaxBoxes,
	temperatureUnit: temperatureUnitForLocale(locale),
	romerUnlocked: false,
	theme: 'dark' as const,
	...defaultSwitchPrefs,
	...normalizeDecorationPrefs(),
	postseasonBoostPoints: defaultPostseasonBoostPoints,
	rivalryBoostPoints: defaultRivalryBoostPoints,
	upcomingGamesDays: defaultUpcomingGamesDays,
	disabledSignals: [],
	scoringMode: 'classic' as const,
	leagueModes: {},
	modeDisabledSignals: {},
	fantasyBlend: defaultFantasyBlend,
	fantasyScoring: {},
	collegeFilters: {},
});

const normalizeTemperatureUnit = (value: unknown, fallback: UserPreferences['temperatureUnit']): UserPreferences['temperatureUnit'] => (
	value === 'C' || value === 'Ro' || value === 'F' ? value : fallback
);

const normalizeFinishedTabAction = (value: unknown, fallback: FinishedTabAction): FinishedTabAction => (
	value === 'keep' || value === 'free' || value === 'close' ? value : fallback
);

const normalizeTheme = (value: unknown, fallback: ThemePreference): ThemePreference => (
	value === 'dark' || value === 'light' || value === 'system' ? value : fallback
);

const builtInModeIds: readonly BuiltInModeId[] = ['classic', 'blowouts', 'fantasy'];
const isBuiltInModeId = (value: unknown): value is BuiltInModeId => builtInModeIds.includes(value as BuiltInModeId);

const normalizeScoringMode = (value: unknown, fallback: ScoringModeChoice): ScoringModeChoice => (isBuiltInModeId(value) || value === 'custom' ? value : fallback);

const normalizeLeagueModes = (value: unknown): UserPreferences['leagueModes'] => {
	if (!value || typeof value !== 'object') return {};
	return Object.fromEntries(Object.entries(value).filter(([league, mode]) => isLeagueId(league) && isBuiltInModeId(mode)));
};

const normalizeModeDisabledSignals = (value: unknown): UserPreferences['modeDisabledSignals'] => {
	if (!value || typeof value !== 'object') return {};
	const result: UserPreferences['modeDisabledSignals'] = {};
	for (const mode of ['blowouts', 'fantasy'] as const) {
		const stored = (value as Record<string, unknown>)[mode];
		if (!Array.isArray(stored)) continue;
		const known = new Set(builtInModes[mode].signals.map(signal => signal.id));
		const kept = [...new Set(stored.filter((id): id is string => typeof id === 'string' && known.has(id)))];
		if (kept.length > 0 && kept.length < known.size) result[mode] = kept;
	}
	return result;
};

const normalizeFantasyScoring = (value: unknown): UserPreferences['fantasyScoring'] => {
	if (!value || typeof value !== 'object') return {};
	const result: UserPreferences['fantasyScoring'] = {};
	for (const [sport, rules] of Object.entries(defaultFantasyScoring) as [FantasySport, Record<string, FantasyRule>][]) {
		const stored = (value as Record<string, unknown>)[sport];
		if (!stored || typeof stored !== 'object') continue;
		const kept = Object.fromEntries(Object.entries(stored).filter(([key, points]) => (
			rules[key] !== undefined && typeof points === 'number' && Number.isFinite(points) && points >= rules[key].min && points <= rules[key].max
		)));
		if (Object.keys(kept).length > 0) result[sport] = kept;
	}
	return result;
};

export const normalizeUserPreferences = (storedPrefs: unknown, locale?: string): UserPreferences => {
	const defaults = createDefaultUserPreferences(locale);
	if (!storedPrefs || typeof storedPrefs !== 'object') return defaults;

	const candidate = storedPrefs as Partial<UserPreferences> & { enabledLeagues?: unknown; favoriteTeamIds?: unknown };
	const parsedEnabledLeagues = Array.isArray(candidate.enabledLeagues)
		? [...new Set(candidate.enabledLeagues.filter(isLeagueId))]
		: [];
	const favoriteTeamIds = normalizeFavoriteTeamIds(candidate.favoriteTeamIds);
	const favoriteSet = new Set(favoriteTeamIds);
	const isFavoriteKey = (key: string) => {
		const parsed = parseFavoriteTeamKey(key);
		return parsed !== null && isTeamListed(favoriteSet, parsed.leagueId, parsed.teamId);
	};
	const parsedDisabledSignals = Array.isArray(candidate.disabledSignals)
		? [...new Set((candidate.disabledSignals as unknown[]).filter((s): s is SignalName => allSignalNames.includes(s as SignalName)))]
		: defaults.disabledSignals;

	return reconcileTeamPacks({
		sensitivity: isSensitivityValue(candidate.sensitivity) ? candidate.sensitivity : defaults.sensitivity,
		cooldownSeconds: normalizeSecondsPreference(candidate.cooldownSeconds, defaults.cooldownSeconds),
		switchDelaySeconds: normalizeSecondsPreference(candidate.switchDelaySeconds, defaults.switchDelaySeconds, streamDelaySliderSteps),
		enabledLeagues: Array.isArray(candidate.enabledLeagues) ? parsedEnabledLeagues : allLeagueIds,
		favoriteTeamIds,
		favoriteTeamBonusPoints: normalizeBoostPreference(candidate.favoriteTeamBonusPoints, defaults.favoriteTeamBonusPoints),
		rivalTeamIds: normalizeFavoriteTeamIds(candidate.rivalTeamIds).filter(key => !isFavoriteKey(key)),
		teamPacks: normalizeTeamPacks(candidate.teamPacks),
		finishedTabAction: normalizeFinishedTabAction(candidate.finishedTabAction, defaults.finishedTabAction),
		bossDecoyUrl: typeof candidate.bossDecoyUrl === 'string' ? candidate.bossDecoyUrl.trim().slice(0, 2048) : defaults.bossDecoyUrl,
		standbyStreamThreshold: normalizeScoreThreshold(candidate.standbyStreamThreshold, defaults.standbyStreamThreshold),
		multiviewThreshold: normalizeScoreThreshold(candidate.multiviewThreshold, defaults.multiviewThreshold),
		multiviewGames: candidate.multiviewGames === 'all' || candidate.multiviewGames === 'hot' ? candidate.multiviewGames : defaults.multiviewGames,
		multiviewMaxBoxes: typeof candidate.multiviewMaxBoxes === 'number' && Number.isFinite(candidate.multiviewMaxBoxes)
			? Math.max(multiviewMaxBoxesMin, Math.min(multiviewMaxBoxesMax, Math.round(candidate.multiviewMaxBoxes)))
			: defaults.multiviewMaxBoxes,
		temperatureUnit: normalizeTemperatureUnit(candidate.temperatureUnit, defaults.temperatureUnit),
		romerUnlocked: candidate.romerUnlocked === true || candidate.temperatureUnit === 'Ro',
		theme: normalizeTheme(candidate.theme, defaults.theme),
		...normalizeSwitchPrefs(candidate),
		groupByLeague: candidate.groupByLeague !== false,
		...normalizeDecorationPrefs(candidate),
		postseasonBoostPoints: normalizeBoostPreference(candidate.postseasonBoostPoints, defaults.postseasonBoostPoints),
		rivalryBoostPoints: normalizeBoostPreference(candidate.rivalryBoostPoints, defaults.rivalryBoostPoints),
		upcomingGamesDays: typeof candidate.upcomingGamesDays === 'number' && Number.isFinite(candidate.upcomingGamesDays)
			? Math.max(upcomingGamesDaysMin, Math.min(upcomingGamesDaysMax, Math.round(candidate.upcomingGamesDays)))
			: defaults.upcomingGamesDays,
		disabledSignals: parsedDisabledSignals.length < allSignalNames.length ? parsedDisabledSignals : defaults.disabledSignals,
		scoringMode: normalizeScoringMode(candidate.scoringMode, defaults.scoringMode),
		leagueModes: normalizeLeagueModes(candidate.leagueModes),
		modeDisabledSignals: normalizeModeDisabledSignals(candidate.modeDisabledSignals),
		fantasyBlend: typeof candidate.fantasyBlend === 'number' && Number.isFinite(candidate.fantasyBlend)
			? Math.max(0, Math.min(100, Math.round(candidate.fantasyBlend)))
			: defaults.fantasyBlend,
		fantasyScoring: normalizeFantasyScoring(candidate.fantasyScoring),
		collegeFilters: normalizeCollegeFilters(candidate.collegeFilters),
	});
};
