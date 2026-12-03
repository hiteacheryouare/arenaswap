import { useState, type AnimationEvent, type CSSProperties } from 'react';

const bulbColors = ['#d90368', '#00cc66', '#3e9bd1', '#f1c40f', '#f75c03'];

const bulbCount = 9;
const stringWidth = 320;
const stringHeight = 22;
const swagSpan = stringWidth / bulbCount;
const swagDip = 8;
const pinY = 2;

const wirePath = Array.from({ length: bulbCount }, (_, i) => {
	const startX = i * swagSpan;
	return `M ${startX} ${pinY} Q ${startX + swagSpan / 2} ${pinY + swagDip * 2} ${startX + swagSpan} ${pinY}`;
}).join(' ');

interface holidayLightsProps {
	flashColors?: string[] | null;
}

const holidayLights = ({ flashColors = null }: holidayLightsProps) => {
	const celebratingIn = flashColors?.[0] ?? null;
	const [previousCelebration, setPreviousCelebration] = useState(celebratingIn);
	const [finishingIn, setFinishingIn] = useState<string | null>(null);

	if (celebratingIn !== previousCelebration) {
		setPreviousCelebration(celebratingIn);
		setFinishingIn(celebratingIn ? null : previousCelebration);
	}

	const endFinale = (event: AnimationEvent<SVGGElement>) => {
		if (event.animationName === 'holidayBulbSettle') setFinishingIn(null);
	};

	const colors = celebratingIn ? flashColors! : bulbColors;
	const stateClass = celebratingIn ? ' is-celebrating' : finishingIn ? ' is-finishing' : '';
	const twinkles = !celebratingIn && !finishingIn;

	return (
		<svg
			className={`holiday-lights${stateClass}`}
			style={finishingIn ? { '--bulb-finale': finishingIn, '--bulb-count': bulbCount } as CSSProperties : undefined}
			viewBox={`0 0 ${stringWidth} ${stringHeight}`}
			preserveAspectRatio='none'
			aria-hidden='true'
		>
			<path d={wirePath} className='holiday-lights-wire' />
			{Array.from({ length: bulbCount }, (_, i) => {
				const centerX = i * swagSpan + swagSpan / 2;
				const capY = pinY + swagDip;
				return (
					<g
						key={i}
						className='holiday-bulb'
						style={{
							color: colors[i % colors.length],
							'--bulb-color': colors[i % colors.length],
							'--bulb-alternate': colors[(i + 1) % colors.length],
							'--bulb-index': i,
							animationDelay: twinkles ? `${(i % colors.length) * 0.42}s` : undefined,
						} as CSSProperties}
						onAnimationEnd={i === bulbCount - 1 ? endFinale : undefined}
					>
						<rect x={centerX - 1.4} y={capY} width={2.8} height={2.4} className='holiday-bulb-cap' />
						<ellipse cx={centerX} cy={capY + 5.4} rx={2.9} ry={3.8} className='holiday-bulb-glass' />
					</g>
				);
			})}
		</svg>
	);
};

export default holidayLights;
