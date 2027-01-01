import { normalizeDecorationPrefs } from '@arenaswap/core';

export const decorationsOn = normalizeDecorationPrefs();
export const decorationsOff = normalizeDecorationPrefs({ holidayDecorationsEnabled: false });
