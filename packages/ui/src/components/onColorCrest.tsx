import { useState } from 'react';
import { teamLogoOnColor } from '@arenaswap/core/constants';
import type { Team } from '@arenaswap/core/types';
import Crest from './crest';
import { blackInkContrast, cachedCrestReadsOn, cachedCrestVanishesOn, crestReadsOn, crestVanishesOn, hexLuminance, hexToLab, isHex, whiteInkContrast } from '@arenaswap/chromatic';

// Tottenham publish white as their colour, and the dark-ground cockerel is white too.
const lightGroundLightness = 90;

// Remembered for the life of the page, so a crest the CDN has no dark variant of is asked for once
// rather than by every card, hero and reveal that draws it.
const missingDarkVariants = new Set<string>();
const missingOnColorArt = new Set<string>();

interface onColorCrestProps {
	team: Team;
	// The colour the crest is drawn on, where it is drawn on one.
	surface?: string;
	className: string;
	fallback?: 'abbreviation' | 'blank';
	loading?: 'eager' | 'lazy';
	// The published crest itself failing, once the dark-ground variant has already been given up on.
	onFailed?: () => void;
	// For a crest drawn big on the bare team colour with no shade over it, where a crest in that same
	// colour is simply gone: Texas's burnt-orange longhorn on Texas's burnt orange. A crest with nothing
	// left showing is drawn as a white or black silhouette, whichever stands further off the surface.
	silhouetteWhenLost?: boolean;
}

export type crestSilhouette = 'white' | 'black';

export const silhouetteFor = (surface: string): crestSilhouette => {
	const backdrop = hexLuminance(surface);
	return whiteInkContrast(backdrop) >= blackInkContrast(backdrop) ? 'white' : 'black';
};

// The crest drawn for a dark ground on a side painted in the team's colour, which is what Apple
// Sports puts there for every club: the Red Sox's red B and the Yankees' white NY. The published
// crest stays on a plain plate and on a side painted near-white, and is the fallback for a crest
// the CDN has no dark variant of.
export const onColorLogoFor = (logo: string | undefined, surface: string | undefined): string | undefined => {
	const onDarkGround = surface !== undefined && (hexToLab(surface)?.lightness ?? 0) <= lightGroundLightness;
	// A logo off any other host comes back from `teamLogoOnColor` unchanged, and is not a variant.
	const darkVariant = onDarkGround ? teamLogoOnColor(logo) : undefined;
	return darkVariant !== logo ? darkVariant : undefined;
};

const sameHex = (one: string | undefined, two: string): boolean => one?.toLowerCase() === two.toLowerCase();

// ESPN's own art for the team's primary or alternate colour, when that is the colour it sits on.
export const onColorArtFor = (team: Team, surface: string | undefined): string | undefined => {
	if (!isHex(surface) || !team.onColorLogos) return undefined;
	if (sameHex(team.color, surface)) return team.onColorLogos.primary;
	if (sameHex(team.alternateColor, surface)) return team.onColorLogos.secondary;
	return undefined;
};

const OnColorCrest = ({ team, surface, className, fallback, loading, onFailed, silhouetteWhenLost }: onColorCrestProps) => {
	const onColorLogo = onColorLogoFor(team.logo, surface);
	const [, setFailedLogo] = useState<string>();
	const baseLogo = onColorLogo && !missingDarkVariants.has(onColorLogo) ? onColorLogo : team.logo;

	// The Apple-matched crest stays wherever it reads. ESPN's art for the colour only replaces it
	// where it does not: Montana's maroon Griz on Montana's maroon.
	const art = onColorArtFor(team, surface);
	const replaceable = art && !missingOnColorArt.has(art) && baseLogo && surface ? { art, base: baseLogo, surface } : undefined;
	const [judgedBase, setJudgedBase] = useState<string>();
	const basePair = replaceable ? `${replaceable.base}|${replaceable.surface}` : undefined;
	const baseReads = replaceable ? cachedCrestReadsOn(replaceable.base, replaceable.surface) : undefined;
	const baseVerdict = !replaceable ? undefined : baseReads !== undefined || judgedBase === basePair ? 'settled' : 'pending';
	const logo = replaceable && baseReads === false ? replaceable.art : baseLogo;

	// Held behind the placeholder until judged, so a crest headed for a silhouette never paints its
	// colours first. The verdict persists, so that hold only ever happens the first time a crest meets
	// a colour.
	const [measuredPair, setMeasuredPair] = useState<string>();
	const judgedSurface = silhouetteWhenLost && logo && isHex(surface) ? surface : undefined;
	const pair = `${logo}|${judgedSurface}`;
	const vanishes = judgedSurface && logo ? cachedCrestVanishesOn(logo, judgedSurface) : undefined;
	const silhouette = vanishes && judgedSurface ? silhouetteFor(judgedSurface) : undefined;
	const silhouetteVerdict = !judgedSurface ? undefined : vanishes !== undefined || measuredPair === pair ? 'settled' : 'pending';
	const verdict = baseVerdict === 'pending' || silhouetteVerdict === 'pending' ? 'pending' : baseVerdict ?? silhouetteVerdict;

	const failedHandler = (): (() => void) | undefined => {
		if (replaceable && logo === replaceable.art) return () => {
			missingOnColorArt.add(replaceable.art);
			setFailedLogo(replaceable.art);
		};
		if (onColorLogo && logo === onColorLogo) return () => {
			missingDarkVariants.add(onColorLogo);
			setFailedLogo(onColorLogo);
		};
		return onFailed;
	};

	return (
		<Crest
			logo={logo}
			abbreviation={(team.abbreviation || '?').slice(0, 3)}
			className={silhouette ? `${className} is-silhouette-${silhouette}` : className}
			fallback={fallback}
			teamColor={team.color}
			loading={loading}
			crossOrigin={judgedSurface || replaceable ? 'anonymous' : undefined}
			verdict={verdict}
			onLoaded={judgedSurface || replaceable ? image => {
				if (replaceable && logo === replaceable.base && baseReads === undefined) {
					crestReadsOn(image, replaceable.base, replaceable.surface);
					setJudgedBase(basePair);
				}
				if (judgedSurface && logo) {
					crestVanishesOn(image, logo, judgedSurface);
					setMeasuredPair(pair);
				}
			} : undefined}
			onFailed={failedHandler()}
		/>
	);
};

export default OnColorCrest;
