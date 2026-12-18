import { resolveDisplayLocale } from '../utils/displayLocale';

describe('resolveDisplayLocale', () => {
	test.each([
		['en-US', 'en-US'],
		['pt-BR', 'pt-BR'],
		['fil', 'fil'],
	])('keeps %s, which the browser has strings for', (ui, expected) => {
		expect(resolveDisplayLocale(ui)).toBe(expected);
	});

	test.each([
		['nl-NL'],
		['pt-AO'],
		['zh-HK'],
	])('falls back to English for %s, as the strings do', ui => {
		expect(resolveDisplayLocale(ui)).toBe('en');
	});
});
