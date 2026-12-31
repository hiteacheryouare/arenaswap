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

// Quirk: These venues send the interior photo twice, byte for byte: SoFi Stadium, Galaxy Stadium, Jordan-Hare Stadium and Kyle Field.
const outsideRepeatsInsideVenueIds = new Set(['7065', '3784', '3785', '3795']);

const imageHost = 'https://a.espncdn.com';

// Quirk: The NFL's two Allegiant Stadium photos are filed backwards. UNLV's photo shares the venue id and is filed correctly, so this matches the file.
const exteriorsFiledAsInterior = new Set([`${imageHost}/i/venues/nfl/day/interior/6501.jpg`]);

const photoWidth = 640;

const resized = (href: string | undefined): string | undefined => {
	if (!href?.startsWith(`${imageHost}/`)) return undefined;
	return `${imageHost}/combiner/i?img=${href.slice(imageHost.length)}&w=${photoWidth}`;
};

export const parseVenueDetails = (data: unknown, sportType: SportType | undefined): VenueDetails | null => {
	const venue = (data as { gameInfo?: { venue?: { id?: unknown; images?: unknown; grass?: unknown } } })?.gameInfo?.venue;
	const images = Array.isArray(venue?.images) ? venue.images as VenueImage[] : [];
	const filedInterior = images.find(image => image.rel?.includes('interior'))?.href;
	const filedMain = images.find(image => !image.rel?.includes('interior'))?.href;
	const swapped = exteriorsFiledAsInterior.has(String(filedInterior));
	const interior = resized(swapped ? filedMain : filedInterior);
	const outsideRepeatsInside = interior !== undefined && outsideRepeatsInsideVenueIds.has(String(venue?.id));
	const main = outsideRepeatsInside ? undefined : resized(swapped ? filedInterior : filedMain);
	const surface = sportType === 'football' && typeof venue?.grass === 'boolean'
		? (venue.grass ? 'grass' : 'turf')
		: undefined;
	if (!interior && !main && !surface) return null;
	return {
		photos: { ...(main ? { main } : {}), ...(interior ? { interior } : {}) },
		...(surface ? { surface } : {}),
	};
};
