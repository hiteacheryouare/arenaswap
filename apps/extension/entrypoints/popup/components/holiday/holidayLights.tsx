import { useEffect, useState, type AnimationEvent, type CSSProperties } from 'react';
import { motionLoop } from '@arenaswap/ui/src/motion';
import { penaltyPresentation } from '@arenaswap/ui/src/components/scoringModeMeta';
import type { lightsMood, lightsScore, teamSide } from '../../../../utils/holidayLightsMood';

const bulbColors = ['#d90368', '#00cc66', '#3e9bd1', '#f1c40f', '#f75c03'];
const delayColor = '#f1c40f';
const breakColor = penaltyPresentation.commercialBreak.color;

const bulbCount = 9;
const middleBulb = (bulbCount - 1) / 2;
const stringWidth = 320;
const stringHeight = 22;
const swagSpan = stringWidth / bulbCount;
const swagDip = 8;
const pinY = 2;

export const scoreWaveMs = motionLoop.pulse * 2;
export const leadHoldMs = motionLoop.ambient * 2;

const wirePath = Array.from({ length: bulbCount }, (_, i) => {
	const startX = i * swagSpan;
	return `M ${startX} ${pinY} Q ${startX + swagSpan / 2} ${pinY + swagDip * 2} ${startX + swagSpan} ${pinY}`;
}).join(' ');

export interface lightsScoreCue extends lightsScore {
	id: number;
}

interface holidayLightsProps {
	flashColors?: string[] | null;
	mood?: lightsMood;
	score?: lightsScoreCue | null;
	awayColor?: string;
	homeColor?: string;
	homeFirst?: boolean;
	winner?: teamSide | null;
}

type scorePhase = 'wave' | 'leading' | null;

interface lightsLook {
	key: string;
	state: string;
	bulbs: { color: string; palette: string; alternate: string; fromScorer: number }[];
	finale: string | null;
	left: string;
	right: string;
}

const holidayLights = ({
	flashColors = null,
	mood = 'resting',
	score = null,
	awayColor = bulbColors[0]!,
	homeColor = bulbColors[1]!,
	homeFirst = false,
	winner = null,
}: holidayLightsProps) => {
	const celebratingIn = flashColors?.[0] ?? null;
	const [previousCelebration, setPreviousCelebration] = useState(celebratingIn);
	const [finishingIn, setFinishingIn] = useState<string | null>(null);
	const [cueId, setCueId] = useState(score?.id);
	const [phase, setPhase] = useState<scorePhase>(null);

	if (celebratingIn !== previousCelebration) {
		setPreviousCelebration(celebratingIn);
		setFinishingIn(celebratingIn ? null : previousCelebration);
	}

	if (score?.id !== cueId) {
		setCueId(score?.id);
		setPhase(score ? 'wave' : null);
	}

	const leadChange = score?.leadChange ?? false;
	useEffect(() => {
		if (!phase) return;
		const next: scorePhase = phase === 'wave' && leadChange ? 'leading' : null;
		const timer = setTimeout(() => setPhase(next), phase === 'wave' ? scoreWaveMs : leadHoldMs);
		return () => clearTimeout(timer);
	}, [phase, leadChange, cueId]);

	const endFinale = (event: AnimationEvent<SVGGElement>) => {
		if (event.animationName === 'holidayBulbSettle') setFinishingIn(null);
	};

	const colorOf = (side: teamSide) => (side === 'away' ? awayColor : homeColor);
	const leftSide: teamSide = homeFirst ? 'home' : 'away';
	const rightSide: teamSide = homeFirst ? 'away' : 'home';
	const scorerColor = score ? colorOf(score.scorer) : undefined;
	const holdsMood = mood === 'delayed' || mood === 'final';
	const shownPhase = holdsMood ? null : phase;

	const state = celebratingIn
		? 'celebrating'
		: finishingIn
			? 'finishing'
			: shownPhase === 'wave'
				? 'scoring'
				: shownPhase === 'leading' ? 'leading' : mood;

	const palette = celebratingIn ? flashColors! : bulbColors;
	const paletteColor = (i: number) => palette[i % palette.length]!;
	const shownColor = (i: number): string => {
		if (celebratingIn || finishingIn) return paletteColor(i);
		if (shownPhase) return scorerColor!;
		if (mood === 'delayed') return delayColor;
		if (mood === 'break') return breakColor;
		if (mood === 'final' && winner) return colorOf(winner);
		if (mood === 'overtime') return colorOf(i > middleBulb ? rightSide : leftSide);
		return paletteColor(i);
	};
	const scorerOnLeft = score?.scorer === leftSide;

	const bulbs = Array.from({ length: bulbCount }, (_, i) => ({
		color: shownColor(i),
		palette: paletteColor(i),
		alternate: paletteColor(i + 1),
		fromScorer: scorerOnLeft ? i : bulbCount - 1 - i,
	}));
	const look: lightsLook = {
		key: [state, shownPhase === 'wave' ? cueId : '', finishingIn, colorOf(leftSide), colorOf(rightSide), ...bulbs.map(bulb => bulb.color + bulb.palette)].join('|'),
		state,
		bulbs,
		finale: finishingIn,
		left: colorOf(leftSide),
		right: colorOf(rightSide),
	};

	const [shownLook, setShownLook] = useState(look);
	const [leavingLook, setLeavingLook] = useState<lightsLook | null>(null);
	if (look.key !== shownLook.key) {
		setLeavingLook(shownLook);
		setShownLook(look);
	}

	const endLeaving = (event: AnimationEvent<SVGGElement>) => {
		if (event.target === event.currentTarget && event.animationName === 'holidayLightsLeave') setLeavingLook(null);
	};

	const layer = (shown: lightsLook, leaving: boolean) => (
		<g
			key={shown.key}
			className={`holiday-lights-layer is-${shown.state}${leaving ? ' is-leaving' : leavingLook ? ' is-entering' : ''}`}
			style={{ '--bulb-finale': shown.finale ?? undefined, '--bulb-left': shown.left, '--bulb-right': shown.right } as CSSProperties}
			onAnimationEnd={leaving ? endLeaving : undefined}
		>
			{shown.bulbs.map((bulb, i) => {
				const centerX = i * swagSpan + swagSpan / 2;
				const capY = pinY + swagDip;
				return (
					<g
						key={i}
						className={i === middleBulb ? 'holiday-bulb is-middle' : 'holiday-bulb'}
						style={{
							color: bulb.color,
							'--bulb-color': bulb.palette,
							'--bulb-alternate': bulb.alternate,
							'--bulb-index': i,
							'--bulb-from-scorer': bulb.fromScorer,
							'--bulb-to-middle': Math.abs(i - middleBulb),
							'--bulb-twinkle-delay': `${(i % bulbColors.length) * 0.42}s`,
						} as CSSProperties}
						onAnimationEnd={!leaving && i === bulbCount - 1 ? endFinale : undefined}
					>
						<rect x={centerX - 1.4} y={capY} width={2.8} height={2.4} className='holiday-bulb-cap' />
						<ellipse cx={centerX} cy={capY + 5.4} rx={2.9} ry={3.8} className='holiday-bulb-glass' />
					</g>
				);
			})}
		</g>
	);

	return (
		<svg
			className='holiday-lights'
			style={{ '--bulb-count': bulbCount, '--bulb-half': middleBulb + 1 } as CSSProperties}
			viewBox={`0 0 ${stringWidth} ${stringHeight}`}
			preserveAspectRatio='none'
			aria-hidden='true'
		>
			<path d={wirePath} className='holiday-lights-wire' />
			{layer(look, false)}
			{leavingLook && layer(leavingLook, true)}
		</svg>
	);
};

export default holidayLights;
