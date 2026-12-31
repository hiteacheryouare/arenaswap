import { useEffect, useRef } from 'react';
import type { fallingKind } from '../../../../utils/holidayDecorations';
import type { ResolvedTheme } from '@arenaswap/core/types';
import { bowlFalls, drawArtPiece } from '../bowlArt';
import { drawLeaf, leafPalette, leafShadow, leafShapeCount, mixColor, type rgbColor } from '../leafArt';

interface holidayFallProps {
	kind: fallingKind;
	theme?: ResolvedTheme;
}

interface particle {
	x: number;
	y: number;
	size: number;
	fallSpeed: number;
	swayPhase: number;
	swayRange: number;
	spin: number;
	angle: number;
	shape: number;
	curl: number;
	tumblePhase: number;
	color: rgbColor;
}

const snowInk: Record<ResolvedTheme, { fill: string; edge?: string }> = {
	dark: { fill: '238, 247, 255' },
	light: { fill: '159, 179, 200', edge: '110, 132, 158' },
};

const settings = {
	snow: { count: 70, minSize: 1, maxSize: 2.7, minSpeed: 0.22, maxSpeed: 0.78, swayRange: 12 },
	leaves: { count: 22, minSize: 4.5, maxSize: 8.5, minSpeed: 0.35, maxSpeed: 0.95, swayRange: 26 },
} as const;

const settingsFor = (kind: fallingKind) => {
	if (kind === 'snow' || kind === 'leaves') return { ...settings[kind], reach: 1 };
	const { count, scale, speed, swayRange, reach } = bowlFalls[kind];
	return { count, minSize: scale[0], maxSize: scale[1], minSpeed: speed[0], maxSpeed: speed[1], swayRange, reach };
};

const randomBetween = (min: number, max: number): number => min + Math.random() * (max - min);

const makeParticle = (kind: fallingKind, width: number, height: number, atTop: boolean): particle => {
	const config = settingsFor(kind);
	const size = randomBetween(config.minSize, config.maxSize);
	return {
		x: Math.random() * width,
		y: atTop ? -size * config.reach - randomBetween(0, height * 0.4) : Math.random() * height,
		size,
		fallSpeed: randomBetween(config.minSpeed, config.maxSpeed),
		swayPhase: Math.random() * Math.PI * 2,
		swayRange: config.swayRange * randomBetween(0.4, 1),
		spin: randomBetween(-0.03, 0.03),
		angle: Math.random() * Math.PI * 2,
		shape: Math.floor(Math.random() * leafShapeCount),
		curl: Math.random() - 0.5,
		tumblePhase: Math.random() * Math.PI * 2,
		color: mixColor(leafPalette[Math.floor(Math.random() * leafPalette.length)]!, leafShadow, Math.random() * 0.2),
	};
};

const holidayFall = ({ kind, theme = 'dark' }: holidayFallProps) => {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

		const ratio = window.devicePixelRatio || 1;
		let width = 0;
		let height = 0;
		const fitToWindow = () => {
			width = canvas.clientWidth;
			height = canvas.clientHeight;
			canvas.width = Math.round(width * ratio);
			canvas.height = Math.round(height * ratio);
			ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
		};
		fitToWindow();
		const observer = new ResizeObserver(fitToWindow);
		observer.observe(canvas);

		const ink = snowInk[theme];
		const { count, reach } = settingsFor(kind);
		const particles = Array.from({ length: count }, () => makeParticle(kind, width, height, false));
		let frame = 0;
		let animationId = 0;

		const tick = () => {
			ctx.clearRect(0, 0, width, height);
			frame += 1;

			for (const p of particles) {
				p.y += p.fallSpeed;
				p.angle += p.spin;
				const x = p.x + Math.sin(frame / 60 + p.swayPhase) * p.swayRange;
				if (p.y > height + p.size * reach) Object.assign(p, makeParticle(kind, width, height, true));

				if (kind === 'snow') {
					const alpha = 0.45 + p.size / 6;
					ctx.fillStyle = `rgba(${ink.fill}, ${alpha})`;
					ctx.beginPath();
					ctx.arc(x, p.y, p.size, 0, Math.PI * 2);
					ctx.fill();
					if (ink.edge) {
						ctx.strokeStyle = `rgba(${ink.edge}, ${alpha * 0.7})`;
						ctx.lineWidth = 0.6;
						ctx.stroke();
					}
				} else if (kind !== 'leaves') {
					const { pieces } = bowlFalls[kind];
					drawArtPiece(ctx, pieces[p.shape % pieces.length]!, x, p.y, p.size, p.angle);
				} else {
					ctx.globalAlpha = 0.9;
					drawLeaf(ctx, {
						x,
						y: p.y,
						size: p.size,
						tilt: 0.3 + 0.7 * Math.abs(Math.cos(frame / 45 + p.tumblePhase)),
						angle: p.angle,
						shape: p.shape,
						curl: p.curl,
						color: p.color,
					});
					ctx.globalAlpha = 1;
				}
			}

			animationId = requestAnimationFrame(tick);
		};

		animationId = requestAnimationFrame(tick);
		return () => {
			cancelAnimationFrame(animationId);
			observer.disconnect();
		};
	}, [kind, theme]);

	return <canvas ref={canvasRef} className='holiday-fall' aria-hidden='true' />;
};

export default holidayFall;
