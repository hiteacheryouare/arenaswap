import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createElement as h } from 'react';
import satori, { type Font } from 'satori';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { cjkFontPackages, cjkFontsFor } from './cjkFonts.ts';
import { shareCardSize } from './shareCardPath.ts';

const { width: shareCardWidth, height: shareCardHeight } = shareCardSize;

const titleLeft = 80;
const titleBottom = 72;
const titleTop = 170;
const titleMaxWidth = 820;
const titleMinWidth = 320;
const largestFontSize = 112;
const smallestFontSize = 52;
const orange = '#F75C03';

const glowStops: [string, number, number][] = [
	['#ffa066', 0, 1],
	['#f8823c', 0.18, 1],
	['#e9661e', 0.34, 1],
	['#bf4c0e', 0.5, 1],
	['#7a2e07', 0.66, 1],
	['#2e1003', 0.83, 1],
	['#000000', 1, 0],
];

const glowCenter = { x: shareCardWidth * 1.04, y: shareCardHeight * 1.08 };
const glowRadius = { x: shareCardWidth * 0.58, y: shareCardHeight * 0.78 };

const background = `
	<defs>
		<radialGradient id="glow" gradientUnits="userSpaceOnUse" cx="${glowCenter.x}" cy="${glowCenter.y}" r="${glowRadius.x}"
			gradientTransform="translate(${glowCenter.x} ${glowCenter.y}) scale(1 ${glowRadius.y / glowRadius.x}) translate(${-glowCenter.x} ${-glowCenter.y})">
			${glowStops.map(([color, offset, opacity]) => `<stop offset="${offset}" stop-color="${color}" stop-opacity="${opacity}"/>`).join('')}
		</radialGradient>
		<filter id="grain" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
			<feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" result="noise"/>
			<feColorMatrix in="noise" type="saturate" values="0" result="grey"/>
			<feBlend in="grey" in2="SourceGraphic" mode="overlay"/>
		</filter>
	</defs>
	<g filter="url(#grain)">
		<rect width="${shareCardWidth}" height="${shareCardHeight}" fill="#0d1117"/>
		<rect width="${shareCardWidth}" height="${shareCardHeight}" fill="url(#glow)"/>
	</g>`;

const assetsLoaded = Promise.all([
	readFile(new URL('../../fonts/Geist-Bold.woff2', import.meta.url)),
	readFile(new URL('../../assets/full_logo_white_on_transparent.svg', import.meta.url)),
]).then(([geist, wordmark]) => ({
	geist: { name: 'Geist', data: geist, weight: 700, style: 'normal' } satisfies Font,
	wordmark: `data:image/svg+xml;base64,${wordmark.toString('base64')}`,
}));

const require = createRequire(import.meta.url);

export const rendererFingerprint = async () => {
	const hash = createHash('sha256');
	for (const file of ['./shareCard.ts', './cjkFonts.ts', '../../fonts/Geist-Bold.woff2', '../../assets/full_logo_white_on_transparent.svg']) {
		hash.update(await readFile(new URL(file, import.meta.url)));
	}
	for (const name of ['satori', '@resvg/resvg-js', ...cjkFontPackages]) {
		hash.update((require(`${name}/package.json`) as { version: string }).version);
	}
	hash.update(JSON.stringify(sharp.versions));
	return hash.digest('hex');
};

const isCjk = (locale: string) => /^(ja|ko|zh)\b/.test(locale);

// Quirk: Satori lays out `wordBreak: auto-phrase` like `normal`, which breaks Japanese and Chinese
// mid-word. Each word Intl.Segmenter finds goes in an inline block, so lines break only between
// words, as the site's own headings do.
const titleWords = (title: string, locale: string) =>
	/^(ja|zh)\b/.test(locale)
		? [...new Intl.Segmenter(locale, { granularity: 'word' }).segment(title)].map(({ segment, isWordLike }) =>
			isWordLike ? h('span', { style: { display: 'inline-block' } }, segment) : segment)
		: [title];

const endsInPunctuation = (title: string) => /[.!?…:;。！？]$/u.test(title);

interface TitleLayout {
	title: string;
	locale: string;
	family: string;
	fontSize: number;
	width: number;
}

const titleElement = ({ title, locale, family, fontSize, width }: TitleLayout) => {
	const cjk = isCjk(locale);
	const dot = !cjk && !endsInPunctuation(title);
	return h('div', {
		lang: locale,
		style: {
			position: 'absolute',
			left: titleLeft,
			bottom: titleBottom,
			width,
			display: 'block',
			color: '#ffffff',
			fontFamily: family,
			fontWeight: 700,
			fontSize,
			lineHeight: cjk ? 1.14 : 1.02,
			letterSpacing: cjk ? 0 : fontSize * -0.025,
			wordBreak: locale === 'ko' ? 'keep-all' : 'normal',
		},
	}, ...titleWords(title, locale), dot ? h('span', { style: { color: orange } }, '.') : null);
};

const canvas = (...children: unknown[]) =>
	h('div', { style: { position: 'relative', display: 'flex', width: shareCardWidth, height: shareCardHeight } }, ...children as []);

const resvgOptions = { font: { loadSystemFonts: false } };

const measure = async (layout: TitleLayout, fonts: Font[]) => {
	const svg = await satori(canvas(titleElement(layout)), { width: shareCardWidth, height: shareCardHeight, fonts });
	const box = new Resvg(svg, resvgOptions).getBBox();
	if (!box) throw new Error(`Share card title rendered nothing: ${layout.title}`);
	return box;
};

const fits = (box: { x: number; y: number; width: number }) =>
	box.y >= titleTop && box.x + box.width <= titleLeft + titleMaxWidth;

// Quirk: Satori skips `textWrap: balance` for text with an inline element in it, and the orange
// period is one. This finds the largest size that fits, then the narrowest width that keeps the
// same number of lines, which is what balance does.
const layoutTitle = async (title: string, locale: string, family: string, fonts: Font[]): Promise<TitleLayout> => {
	const at = (fontSize: number, width = titleMaxWidth) => ({ title, locale, family, fontSize, width });

	let low = smallestFontSize;
	let high = largestFontSize;
	while (low < high) {
		const middle = Math.ceil((low + high) / 4) * 2;
		if (fits(await measure(at(middle), fonts))) low = middle;
		else high = middle - 2;
	}
	const fontSize = low;

	const fullHeight = (await measure(at(fontSize), fonts)).height;
	let narrow = titleMinWidth;
	let wide = titleMaxWidth;
	while (wide - narrow > 4) {
		const middle = Math.floor((narrow + wide) / 2);
		const box = await measure(at(fontSize, middle), fonts);
		if (box.height <= fullHeight + fontSize * 0.5 && fits(box)) wide = middle;
		else narrow = middle;
	}
	return at(fontSize, wide);
};

export const renderShareCard = async (title: string, locale: string): Promise<Buffer> => {
	const { geist, wordmark } = await assetsLoaded;
	const fonts = [geist, ...await cjkFontsFor(locale, title)];
	const family = fonts.map(font => `'${font.name}'`).join(', ');

	const layout = await layoutTitle(title, locale, family, fonts);
	const foreground = await satori(canvas(
		h('img', { src: wordmark, width: 274, height: 72, style: { position: 'absolute', top: 64, left: titleLeft } }),
		titleElement(layout),
	), { width: shareCardWidth, height: shareCardHeight, fonts });

	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${shareCardWidth}" height="${shareCardHeight}">${background}${foreground}</svg>`;
	const png = new Resvg(svg, resvgOptions).render().asPng();
	return sharp(png).jpeg({ quality: 85, mozjpeg: true, chromaSubsampling: '4:4:4' }).toBuffer();
};
