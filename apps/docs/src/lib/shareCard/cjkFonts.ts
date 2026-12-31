import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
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
		const stylesheet = require.resolve(`@fontsource/${pkg}/700.css`);
		const faces = [...(await readFile(stylesheet, 'utf8')).matchAll(/@font-face\s*{([^}]*)}/g)].map(([, face = '']) => {
			const property = (pattern: RegExp) => {
				const value = face.match(pattern)?.[1];
				if (!value) throw new Error(`${stylesheet} has an @font-face without ${pattern}`);
				return value;
			};
			return {
				family: property(/font-family:\s*'([^']+)'/),
				file: resolve(dirname(stylesheet), property(/url\(([^)]+)\)/)),
				ranges: parseRanges(property(/unicode-range:\s*([^;]+);/)),
			};
		});
		return { family: faces[0]!.family, chunks: faces.map(({ file, ranges }) => ({ file, ranges })) };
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
