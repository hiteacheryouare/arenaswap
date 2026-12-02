import { useState } from 'react';
import { teamLogoOnColor } from '@arenaswap/core/constants';
import type { Team } from '@arenaswap/core/types';
import Crest from './crest';
import { blackInkContrast, cachedCrestReadsOn, cachedCrestVanishesOn, crestReadsOn, crestVanishesOn, hexLuminance, hexToLab, isHex, whiteInkContrast } from '@arenaswap/chromatic';

const lightGroundLightness = 90;

const missingDarkVariants = new Set<string>();
const missingOnColorArt = new Set<string>();

interface onColorCrestProps {
	team: Team;
	surface?: string;
	className: string;
	fallback?: 'abbreviation' | 'blank';
	loading?: 'eager' | 'lazy';
	onFailed?: () => void;
	silhouetteWhenLost?: boolean;
}

export type crestSilhouette = 'white' | 'black';

export const silhouetteFor = (surface: string): crestSilhouette => {
	const backdrop = hexLuminance(surface);
	return whiteInkContrast(backdrop) >= blackInkContrast(backdrop) ? 'white' : 'black';
};

export const onColorLogoFor = (logo: string | undefined, surface: string | undefined): string | undefined => {
	const onDarkGround = surface !== undefined && (hexToLab(surface)?.lightness ?? 0) <= lightGroundLightness;
	const darkVariant = onDarkGround ? teamLogoOnColor(logo) : undefined;
	return darkVariant !== logo ? darkVariant : undefined;
};

const sameHex = (one: string | undefined, two: string): boolean => one?.toLowerCase() === two.toLowerCase();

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

	const art = onColorArtFor(team, surface);
	const replaceable = art && !missingOnColorArt.has(art) && baseLogo && surface ? { art, base: baseLogo, surface } : undefined;
	const [judgedBase, setJudgedBase] = useState<string>();
	const basePair = replaceable ? `${replaceable.base}|${replaceable.surface}` : undefined;
	const baseReads = replaceable ? cachedCrestReadsOn(replaceable.base, replaceable.surface) : undefined;
	const baseVerdict = !replaceable ? undefined : baseReads !== undefined || judgedBase === basePair ? 'settled' : 'pending';
	const logo = replaceable && baseReads === false ? replaceable.art : baseLogo;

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
