export const defaultSwitchPrefs = {
	contentAwareSwitching: false,
	enabled: true,
	showUpcomingGames: true,
	groupByLeague: false,
	keepFinalGames: false,
	hideFinalScores: false,
	followVideo: true,
	proTipsEnabled: true,
	notificationsEnabled: true,
	sinceYouLeft: false,
	standbyStreamEnabled: false,
	multiviewEnabled: false,
	bettingEnabled: false,
	openRevealEnabled: true,
};

export type SwitchPref = keyof typeof defaultSwitchPrefs;

export type SwitchPrefs = Record<SwitchPref, boolean>;

export const normalizeSwitchPrefs = (saved: Partial<Record<SwitchPref, unknown>>): SwitchPrefs => (
	Object.fromEntries((Object.entries(defaultSwitchPrefs) as [SwitchPref, boolean][]).map(([key, fallback]) => {
		const value = saved[key];
		return [key, typeof value === 'boolean' ? value : fallback];
	})) as SwitchPrefs
);
