import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { localeCodes } from '../src/i18n/locales';
import { shareCardPath, shareCardTitle } from '../src/lib/shareCard/shareCardPath';

const strings = (locale: string) =>
	JSON.parse(readFileSync(join(__dirname, `../src/i18n/strings/${locale}.json`), 'utf8')) as {
		meta: Record<string, string>;
		reading: Record<string, string>;
	};

describe('share card paths', () => {
	it('puts each locale’s card beside the others under og/', () => {
		expect(shareCardPath('/arenaswap/', '', 'docs/extension/settings/')).toBe('/arenaswap/og/docs/extension/settings.jpg');
		expect(shareCardPath('/arenaswap/', 'zh-TW/', 'legal/privacy/')).toBe('/arenaswap/og/zh-TW/legal/privacy.jpg');
	});
});

describe('share card titles', () => {
	it('drops the site name, which the card already carries as its wordmark', () => {
		expect(shareCardTitle('Privacy | ArenaSwap')).toBe('Privacy');
		expect(shareCardTitle('Introducing ArenaSwap 3 | ArenaSwap 3.0.0')).toBe('Introducing ArenaSwap 3');
		expect(shareCardTitle('ArenaSwap documentation')).toBe('ArenaSwap documentation');
	});

	it.each(localeCodes)('can find the site name in every %s page title that carries one', locale => {
		const { meta, reading } = strings(locale);
		const suffixed = [
			...Object.entries(meta).filter(([key]) => key.endsWith('Title') && !['homeTitle', 'releaseFeedTitle'].includes(key)).map(([, title]) => title),
			reading.releasesMetaTitle!,
			reading.docsSectionMetaTitle!,
		];
		for (const title of suffixed) expect(title).toContain(' | ');
	});
});
