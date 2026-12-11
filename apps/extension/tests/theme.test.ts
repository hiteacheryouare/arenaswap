import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import type { ThemePreference } from '@arenaswap/core/types';
import { fullLogoSrc, iconSrc, resolveTheme, themeStorageKey } from '../utils/theme';

const bootScript = readFileSync(path.join(__dirname, '../public/themeBoot.js'), 'utf8');

const bootTheme = (stored: string | null, prefersLight: boolean): string | undefined => {
	const dataset: Record<string, string> = {};
	vm.runInNewContext(bootScript, {
		localStorage: { getItem: (key: string) => (key === themeStorageKey ? stored : null) },
		matchMedia: (query: string) => ({ matches: query === '(prefers-color-scheme: light)' && prefersLight }),
		document: { documentElement: { dataset } },
	});
	return dataset.bsTheme;
};

describe('resolveTheme', () => {
	test('resolves explicit and system preferences', () => {
		expect(resolveTheme('dark', true)).toBe('dark');
		expect(resolveTheme('light', false)).toBe('light');
		expect(resolveTheme('system', true)).toBe('light');
		expect(resolveTheme('system', false)).toBe('dark');
	});
});

describe('the boot script agrees with resolveTheme', () => {
	const preferences: ThemePreference[] = ['dark', 'light', 'system'];

	test('for every preference and system setting', () => {
		const disagreements: Record<string, string | undefined> = {};
		for (const preference of preferences) {
			for (const prefersLight of [true, false]) {
				const booted = bootTheme(preference, prefersLight);
				if (booted !== resolveTheme(preference, prefersLight)) disagreements[`${preference}/${prefersLight}`] = booted;
			}
		}

		expect(disagreements).toEqual({});
	});

	test('an absent or unknown copy boots dark', () => {
		const notDark: Record<string, string | undefined> = {};
		for (const stored of [null, '', 'LIGHT', 'sepia']) {
			const booted = bootTheme(stored, true);
			if (booted !== 'dark') notDark[String(stored)] = booted;
		}

		expect(notDark).toEqual({});
	});
});

describe('the logo and icon files', () => {
	const inkFor = (theme: 'dark' | 'light') => (theme === 'dark' ? { wanted: 'fill:#ffffff', unwanted: 'fill:#050403' } : { wanted: 'fill:#050403', unwanted: 'fill:#ffffff' });

	test('every logo and icon ships, inked to show on its own ground', () => {
		for (const theme of ['dark', 'light'] as const) {
			const { wanted, unwanted } = inkFor(theme);
			for (const src of [fullLogoSrc(theme), iconSrc(theme)]) {
				const svg = readFileSync(path.join(__dirname, '../public', src), 'utf8');
				expect({ src, carriesWantedInk: svg.includes(wanted), carriesUnwantedInk: svg.includes(unwanted) })
					.toEqual({ src, carriesWantedInk: true, carriesUnwantedInk: false });
			}
		}
	});
});
