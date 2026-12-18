import type { confettiShape } from 'canvas-confetti';

const sportsBalls = ['🏀', '🏈', '⚾', '🏒', '⚽', '🥎'];
const emojiScale = 1.6;
const rainMs = 1600;
const dropEveryMs = 70;

let ballShapes: confettiShape[] | null = null;

export const rainSportsConfetti = async (): Promise<void> => {
	const confetti = (await import('canvas-confetti')).default;
	ballShapes ??= sportsBalls.map(text => confetti.shapeFromText({ text, scalar: emojiScale }));
	const shapes = ballShapes;
	const stopAt = performance.now() + rainMs;
	const drop = () => {
		void confetti({
			shapes,
			scalar: emojiScale,
			flat: true,
			particleCount: 2,
			angle: 270,
			spread: 40,
			startVelocity: 6,
			gravity: 0.8,
			ticks: 320,
			origin: { x: Math.random(), y: -0.08 },
			disableForReducedMotion: true,
		});
		if (performance.now() < stopAt) setTimeout(drop, dropEveryMs);
	};
	drop();
};
