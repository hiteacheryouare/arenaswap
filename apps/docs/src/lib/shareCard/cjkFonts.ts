import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import type { Font } from 'satori';

const require = createRequire(import.meta.url);

const packagesByLocale: Record<string, string> = {
	ja: 'noto-sans-jp',
	ko: 'noto-sans-kr',
	'zh-CN': 'noto-sans-sc',
	'zh-TW': 'noto-sans-tc',
};

export const cjkFontPackages = Object.values(packagesByLocale).map(pkg => `@fontsource/${pkg}`);

interface Chunk {
	file: string;
	ranges: [number, number][];
}

const parseRanges = (unicodeRange: string): [number, number][] =>
	unicodeRange.split(',').map(entry => {
		const [start, end = start] = entry.trim().replace(/^U\+/i, '').split('-');
		return [Number.parseInt(start!.replaceAll('?', '0'), 16), Number.parseInt(end!.replaceAll('?', 'f'), 16)];
	});

const chunkCache = new Map<string, Promise<{ family: string; chunks: Chunk[] }>>();

const loadChunks = (pkg: string) => {
	const cached = chunkCache.get(pkg);
	if (cached) return cached;
	const loading = (async () => {
		const metadata = JSON.parse(await readFile(require.resolve(`@fontsource/${pkg}/metadata.json`), 'utf8')) as { family: string };
		const unicode = JSON.parse(await readFile(require.resolve(`@fontsource/${pkg}/unicode.json`), 'utf8')) as Record<string, string>;
		const chunks = Object.entries(unicode).map(([key, range]) => ({
			file: require.resolve(`@fontsource/${pkg}/files/${pkg}-${key.replace(/^\[(\d+)\]$/, '$1')}-700-normal.woff2`),
			ranges: parseRanges(range),
		}));
		return { family: metadata.family, chunks };
	})();
	chunkCache.set(pkg, loading);
	return loading;
};

// Quirk: Satori draws a family with only the first font registered under its name, so every chunk
// gets a name of its own and the caller lists them all.
export const cjkFontsFor = async (locale: string, text: string): Promise<Font[]> => {
	const pkg = packagesByLocale[locale];
	if (!pkg) return [];

	const { family, chunks } = await loadChunks(pkg);
	const codePoints = [...new Set([...text].map(char => char.codePointAt(0)!))];
	const needed = chunks.filter(chunk =>
		codePoints.some(point => chunk.ranges.some(([start, end]) => point >= start && point <= end)));

	return Promise.all(needed.map(async (chunk, index) => ({
		name: `${family} ${index}`,
		data: await readFile(chunk.file),
		weight: 700 as const,
		style: 'normal' as const,
	})));
};
