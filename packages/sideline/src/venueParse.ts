import type { SportType } from '@arenaswap/core';

export interface VenueDetails {
	// Quirk: Football sends a second photo from inside the stadium. Every other sport's one photo is `main`.
	photos: { main?: string; interior?: string };
	surface?: 'grass' | 'turf';
}

interface VenueImage {
	href?: string;
	rel?: string[];
}

// Quirk: SoFi Stadium's outside photo is the interior photo again, byte for byte, so the Inside / Outside toggle flipped between two copies of one picture. Its id is listed here to keep only the interior.
const outsideRepeatsInsideVenueIds = new Set(['7065']);

const imageHost = 'https://a.espncdn.com';
const photoWidth = 640;

const resized = (href: string | undefined): string | undefined => {
	if (!href?.startsWith(`${imageHost}/`)) return undefined;
	return `${imageHost}/combiner/i?img=${href.slice(imageHost.length)}&w=${photoWidth}`;
};

export const parseVenueDetails = (data: unknown, sportType: SportType | undefined): VenueDetails | null => {
	const venue = (data as { gameInfo?: { venue?: { id?: unknown; images?: unknown; grass?: unknown } } })?.gameInfo?.venue;
	const images = Array.isArray(venue?.images) ? venue.images as VenueImage[] : [];
	const interior = resized(images.find(image => image.rel?.includes('interior'))?.href);
	const outsideRepeatsInside = interior !== undefined && outsideRepeatsInsideVenueIds.has(String(venue?.id));
	const main = outsideRepeatsInside ? undefined : resized(images.find(image => !image.rel?.includes('interior'))?.href);
	const surface = sportType === 'football' && typeof venue?.grass === 'boolean'
		? (venue.grass ? 'grass' : 'turf')
		: undefined;
	if (!interior && !main && !surface) return null;
	return {
		photos: { ...(main ? { main } : {}), ...(interior ? { interior } : {}) },
		...(surface ? { surface } : {}),
	};
};
