import type { TeamMonoMarks } from '@arenaswap/core/types';
import { blackInkContrast, contrastBetween, hexLuminance, rgbLuminance, rgbToHex, whiteInkContrast } from './colorMath';
import { bucketInk } from './crestColor';
import { samplePixels } from './pixelSample';
import type { inkBucket } from './crestColor';

const minChroma = 24;
const minAlpha = 128;

export const dominantColorFromPixels = (pixels: Uint8ClampedArray): string | null => {
	const { buckets } = bucketInk(pixels, minAlpha, (red, green, blue) => Math.max(red, green, blue) - Math.min(red, green, blue) >= minChroma);

	let winner: inkBucket | null = null;
	for (const bucket of buckets) {
		if (!winner || bucket.count > winner.count) winner = bucket;
	}
	if (!winner) return null;
	const { count, red, green, blue } = winner;
	return rgbToHex(red / count, green / count, blue / count);
};

const tintSampleSize = 24;

const tintCache = new Map<string, string | null>();

export const cachedLogoTint = (src: string): string | null | undefined => tintCache.get(src);

export const logoTint = (image: HTMLImageElement, src: string): string | null => {
	const cached = tintCache.get(src);
	if (cached !== undefined) return cached;

	const pixels = samplePixels(image, tintSampleSize);
	if (!pixels) return null;

	const color = dominantColorFromPixels(pixels);
	tintCache.set(src, color);
	return color;
};

const strongInkShare = 0.04;

const strongInkFloor = 4.5;

const strongInkReachShare = 0.35;

const surfaceReach = (backgroundLuminance: number): number => Math.max(
	blackInkContrast(backgroundLuminance),
	whiteInkContrast(backgroundLuminance),
);

const strongFloorOn = (backgroundLuminance: number): number => (
	Math.min(strongInkFloor, surfaceReach(backgroundLuminance) * strongInkReachShare)
);

const deadInkFloor = 1.3;

const deadInkShare = 0.57;

const legibilitySampleSize = 48;

interface InkMeasurement {
	strong: number;
	dead: number;
}

const measureInk = (pixels: Uint8ClampedArray, backgroundLuminance: number): InkMeasurement => {
	const strongFloor = strongFloorOn(backgroundLuminance);
	let opaque = 0;
	let strong = 0;
	let dead = 0;

	for (let index = 0; index + 3 < pixels.length; index += 4) {
		if (pixels[index + 3]! < minAlpha) continue;
		opaque += 1;
		const ink = rgbLuminance(pixels[index]!, pixels[index + 1]!, pixels[index + 2]!);
		const ratio = contrastBetween(ink, backgroundLuminance);
		if (ratio >= strongFloor) strong += 1;
		if (ratio < deadInkFloor) dead += 1;
	}

	return opaque === 0 ? { strong: 1, dead: 0 } : { strong: strong / opaque, dead: dead / opaque };
};

export const strongInkFraction = (pixels: Uint8ClampedArray, backgroundLuminance: number): number => (
	measureInk(pixels, backgroundLuminance).strong
);

export const deadInkFraction = (pixels: Uint8ClampedArray, backgroundLuminance: number): number => (
	measureInk(pixels, backgroundLuminance).dead
);

export const crestInkReads = (pixels: Uint8ClampedArray, backgroundLuminance: number): boolean => {
	const { strong, dead } = measureInk(pixels, backgroundLuminance);
	return strong >= strongInkShare && dead <= deadInkShare;
};

const vanishedInkShare = 0.9;

export const crestInkVanishes = (pixels: Uint8ClampedArray, backgroundLuminance: number): boolean => {
	const { strong, dead } = measureInk(pixels, backgroundLuminance);
	return strong < strongInkShare && dead >= vanishedInkShare;
};

const legibilityStorageKey = 'arenaswap.crestLegibility';

export const legibilityCalibration = [
	strongInkShare,
	strongInkFloor,
	strongInkReachShare,
	deadInkFloor,
	deadInkShare,
	vanishedInkShare,
	legibilitySampleSize,
	minAlpha,
].join('/');

const legibilityCacheLimit = 4096;

interface StoredLegibility {
	calibration?: unknown;
	verdicts?: unknown;
}

const readStoredLegibility = (): Map<string, boolean> => {
	try {
		const raw = globalThis.localStorage?.getItem(legibilityStorageKey);
		if (!raw) return new Map();
		const parsed: unknown = JSON.parse(raw);
		if (typeof parsed !== 'object' || parsed === null) return new Map();
		const { calibration, verdicts } = parsed as StoredLegibility;
		if (calibration !== legibilityCalibration) return new Map();
		if (typeof verdicts !== 'object' || verdicts === null) return new Map();
		return new Map(Object.entries(verdicts as Record<string, unknown>)
			.filter((entry): entry is [string, boolean] => typeof entry[1] === 'boolean'));
	} catch {
		return new Map();
	}
};

const legibilityCache = readStoredLegibility();

let persistHandle: ReturnType<typeof setTimeout> | undefined;

const persistDelayMs = 250;

const persistLegibility = (): void => {
	if (persistHandle !== undefined) clearTimeout(persistHandle);
	persistHandle = setTimeout(() => {
		persistHandle = undefined;
		try {
			globalThis.localStorage?.setItem(legibilityStorageKey, JSON.stringify({
				calibration: legibilityCalibration,
				verdicts: Object.fromEntries(legibilityCache),
			}));
		} catch {
		}
	}, persistDelayMs);
};

// Quirk: Lowercased, because the same surface arrives written both ways: `rgbToHex` builds its hex in
// lower case and `normalizeOne` uppercases every colour the feed publishes, so an end zone would
// otherwise never share a verdict with anything else.
const legibilityKey = (src: string, background: string): string => `${src}|${background.toLowerCase()}`;

export const cachedCrestReadsOn = (src: string, background: string): boolean | undefined => (
	legibilityCache.get(legibilityKey(src, background))
);

const judgeCrest = (
	key: string,
	image: HTMLImageElement,
	background: string,
	judge: (pixels: Uint8ClampedArray, backgroundLuminance: number) => boolean,
): boolean | undefined => {
	const cached = legibilityCache.get(key);
	if (cached !== undefined) return cached;

	const pixels = samplePixels(image, legibilitySampleSize);
	if (!pixels) return undefined;

	const verdict = judge(pixels, hexLuminance(background));
	legibilityCache.set(key, verdict);
	for (const oldest of legibilityCache.keys()) {
		if (legibilityCache.size <= legibilityCacheLimit) break;
		legibilityCache.delete(oldest);
	}
	persistLegibility();
	return verdict;
};

export const crestReadsOn = (image: HTMLImageElement, src: string, background: string): boolean => (
	judgeCrest(legibilityKey(src, background), image, background, crestInkReads) ?? true
);

const vanishKey = (src: string, background: string): string => `vanishes|${legibilityKey(src, background)}`;

export const cachedCrestVanishesOn = (src: string, background: string): boolean | undefined => (
	legibilityCache.get(vanishKey(src, background))
);

export const crestVanishesOn = (image: HTMLImageElement, src: string, background: string): boolean => (
	judgeCrest(vanishKey(src, background), image, background, crestInkVanishes) ?? false
);

export const pickMonoMark = (marks: TeamMonoMarks | undefined, background: string): string | undefined => {
	if (!marks) return undefined;
	const backdrop = hexLuminance(background);
	return [
		{ url: marks.white, ratio: whiteInkContrast(backdrop) },
		{ url: marks.black, ratio: blackInkContrast(backdrop) },
	]
		.filter(candidate => candidate.url !== undefined && candidate.ratio >= strongInkFloor)
		.toSorted((a, b) => b.ratio - a.ratio)[0]?.url;
};
