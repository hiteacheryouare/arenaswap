export const decorationSwitches = [
	'holidaySnowEnabled',
	'holidayLightsEnabled',
	'holidayLeavesEnabled',
	'holidayChristmasEnabled',
	'holidayBuntingEnabled',
	'holidayFireworksEnabled',
	'holidayBowlsEnabled',
] as const;

export type DecorationSwitch = typeof decorationSwitches[number];

export interface DecorationPrefs extends Record<DecorationSwitch, boolean> {
	holidayDecorationsEnabled: boolean;
}

export const normalizeDecorationPrefs = (saved: Partial<Record<keyof DecorationPrefs, unknown>> = {}): DecorationPrefs => ({
	holidayDecorationsEnabled: saved.holidayDecorationsEnabled !== false,
	...Object.fromEntries(decorationSwitches.map(key => [key, saved[key] !== false])) as Record<DecorationSwitch, boolean>,
});
