import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const localesDir = join(__dirname, '../locales');
const localeFiles = readdirSync(localesDir).filter(file => file.endsWith('.json') && file !== 'en.json');

interface Strings { [key: string]: string | Strings }

const readLocale = (file: string): Strings => JSON.parse(readFileSync(join(localesDir, file), 'utf8')) as Strings;

const flatten = (strings: Strings, prefix = ''): Map<string, string> => new Map(
	Object.entries(strings).flatMap(([key, value]) => (
		typeof value === 'string' ? [[prefix + key, value] as const] : [...flatten(value, `${prefix}${key}.`)]
	)),
);

const placeholders = (text: string): string[] => [...text.matchAll(/\{[a-zA-Z]+\}|(?<!\$)\$\d/g)].map(match => match[0]).toSorted();

const english = flatten(readLocale('en.json'));

const isFragment = (text: string) => /^\s|\s$/.test(text);

const dashKeys = (strings: Strings) => [...flatten(strings)].filter(([, text]) => text.includes('—')).map(([key]) => key);

const bannedHockeyWords: Record<string, string> = { 'zh_CN.json': '强打', 'zh_TW.json': '強打' };

describe('locale files', () => {
	test('en.json fits the store listing limits and has no em dash', () => {
		const strings = readLocale('en.json');
		expect([...String(strings.extName)].length).toBeLessThanOrEqual(75);
		expect([...String(strings.extDescription)].length).toBeLessThanOrEqual(132);
		expect(dashKeys(strings)).toEqual([]);
	});

	test.each(localeFiles)('%s is complete, consistent and within limits', file => {
		const strings = readLocale(file);
		const translated = flatten(strings);
		const banned = bannedHockeyWords[file];
		const problems = {
			missing: [...english.keys()].filter(key => !translated.has(key)),
			extra: [...translated.keys()].filter(key => !english.has(key)),
			mismatchedPlaceholders: [...english].flatMap(([key, text]) => {
				const theirs = translated.get(key);
				if (theirs === undefined) return [];
				const expected = placeholders(text);
				const actual = placeholders(theirs);
				return expected.join() === actual.join() ? [] : [{ key, expected, actual }];
			}),
			blank: [...english].filter(([key, text]) => text.trim() !== '' && !isFragment(text) && translated.get(key)?.trim() === '').map(([key]) => key),
			overLimit: [
				...[...String(strings.extName)].length > 75 ? ['extName'] : [],
				...[...String(strings.extDescription)].length > 132 ? ['extDescription'] : [],
			],
			emDash: dashKeys(strings),
			bannedHockeyWord: banned ? [...translated].filter(([, text]) => text.includes(banned)).map(([key]) => key) : [],
		};

		expect(problems).toEqual({ missing: [], extra: [], mismatchedPlaceholders: [], blank: [], overLimit: [], emDash: [], bannedHockeyWord: [] });
	});

	test('docs bundles have no em dash under ui', () => {
		const docsStrings = join(__dirname, '../../docs/src/i18n/strings');
		const withDash: Record<string, string[]> = {};
		for (const file of readdirSync(docsStrings).filter(name => name.endsWith('.json'))) {
			const bundle = JSON.parse(readFileSync(join(docsStrings, file), 'utf8')) as { ui: Strings };
			const keys = dashKeys(bundle.ui);
			if (keys.length) withDash[file] = keys;
		}

		expect(withDash).toEqual({});
	});
});
