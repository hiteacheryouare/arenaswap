import { websitePage } from '../utils/aboutLinks';

describe('websitePage', () => {
	test('sends English readers to the root of the site', () => {
		expect(websitePage('en-US', 'legal/privacy/')).toBe('https://hiteacheryouare.github.io/arenaswap/legal/privacy/');
	});

	test.each([
		['de-AT', 'de'],
		['pt-br', 'pt-BR'],
		['zh-TW', 'zh-TW'],
		['fil', 'fil'],
	])('sends a %s browser to the %s pages, the language its popup is showing', (ui, locale) => {
		expect(websitePage(ui, 'releases/')).toBe(`https://hiteacheryouare.github.io/arenaswap/${locale}/releases/`);
	});

	test.each([['nl-NL'], ['pt-AO'], ['zh-HK']])('sends a %s browser to the English pages, matching its English popup', ui => {
		expect(websitePage(ui)).toBe('https://hiteacheryouare.github.io/arenaswap/');
	});
});
