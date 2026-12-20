import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { renderShareCard, rendererFingerprint } from './shareCard.ts';
import { shareCardDirectory } from './shareCardPath.ts';

const entities: Record<string, string> = { amp: '&', quot: '"', '#39': '\'', lt: '<', gt: '>' };

const metaContent = (html: string, property: string) => {
	const raw = html.match(new RegExp(`<meta property="${property}" content="([^"]*)"`))?.[1];
	return raw?.replace(/&(amp|quot|#39|lt|gt);/g, (_, name: string) => entities[name]!);
};

const shareCardIntegration = (): AstroIntegration => {
	let base = '/';
	let cacheDirectory = '';

	return {
		name: 'arenaswap:share-cards',
		hooks: {
			'astro:config:done': ({ config }) => {
				base = config.base.endsWith('/') ? config.base : `${config.base}/`;
				cacheDirectory = fileURLToPath(new URL('share-cards/', config.cacheDir));
			},
			'astro:build:done': async ({ dir, logger }) => {
				const started = performance.now();
				const root = fileURLToPath(dir);
				const fingerprint = await rendererFingerprint();
				const pages = (await readdir(root, { recursive: true })).filter(file => file.endsWith('.html'));
				const written = new Set<string>();
				const used = new Set<string>();
				let rendered = 0;

				await mkdir(cacheDirectory, { recursive: true });
				const cached = new Set(await readdir(cacheDirectory));

				for (const page of pages) {
					const html = await readFile(`${root}/${page}`, 'utf8');
					const image = metaContent(html, 'og:image');
					const pathname = image && new URL(image).pathname;
					if (!pathname?.startsWith(`${base}${shareCardDirectory}`) || written.has(pathname)) continue;

					const title = metaContent(html, 'og:image:alt');
					const locale = html.match(/<html lang="([^"]+)"/)?.[1];
					if (!title || !locale) throw new Error(`${page} points at a share card but has no image alt or html lang`);

					const output = `${root}/${pathname.slice(base.length)}`;
					const cacheName = `${createHash('sha256').update(`${fingerprint}\0${locale}\0${title}`).digest('hex')}.jpg`;
					await mkdir(dirname(output), { recursive: true });
					if (!cached.has(cacheName)) {
						await writeFile(`${cacheDirectory}${cacheName}`, await renderShareCard(title, locale));
						cached.add(cacheName);
						rendered++;
					}
					await copyFile(`${cacheDirectory}${cacheName}`, output);
					used.add(cacheName);
					written.add(pathname);
				}

				await Promise.all([...cached].filter(name => !used.has(name)).map(name => rm(`${cacheDirectory}${name}`)));

				const seconds = ((performance.now() - started) / 1000).toFixed(1);
				logger.info(`Wrote ${written.size} share cards (${rendered} rendered, ${written.size - rendered} from cache) in ${seconds}s`);
			},
		},
	};
};

export default shareCardIntegration;
