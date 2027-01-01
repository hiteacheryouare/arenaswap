interface artShape {
	d: string;
	fill?: string;
	stroke?: string;
	width?: number;
	at?: [number, number];
	turn?: number;
}

export type artPiece = readonly artShape[];

interface fallingArtwork {
	pieces: readonly artPiece[];
	count: number;
	scale: [number, number];
	speed: [number, number];
	swayRange: number;
	reach: number;
	pileStep: number;
}

const disc = (x: number, y: number, r: number): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

const discs = (spots: readonly (readonly [number, number, number])[]): string => spots.map(([x, y, r]) => disc(x, y, r)).join('');

const bloom: [number, number] = [0, -13];

const rose: artPiece = [
	{ d: 'M0 -10C1.4 -2 -1.6 8 .8 22', stroke: '#2f6b3a', width: 1.5 },
	{ d: 'M.4 -4.5L2 -5.6M-.3 4.5L-2 3.6M0 13L1.7 12', stroke: '#2f6b3a', width: 0.8 },
	{ d: 'M.2 2C3 -2.6 7.4 -3.4 10 -2.4C8.8 1.4 4.6 3.6 .2 2Z', fill: '#3f8a4b' },
	{ d: 'M.2 2C3.6 .4 6.8 -1.2 10 -2.4', stroke: '#2a5f34', width: 0.5 },
	{ d: 'M-.2 10C-3 5.4 -7.4 4.6 -10 5.6C-8.8 9.4 -4.6 11.6 -.2 10Z', fill: '#3f8a4b' },
	{ d: 'M-.2 10C-3.6 8.4 -6.8 6.8 -10 5.6', stroke: '#2a5f34', width: 0.5 },
	{ at: bloom, d: 'M-5.2 1.5C-4 4.8 -1.5 5 0 4.6C1.5 5 4 4.8 5.2 1.5L2.8 3.2L0 2L-2.8 3.2Z', fill: '#3f8a4b' },
	{ at: bloom, d: 'M-7 -4.5C-8 0 -4.8 3.8 0 3.8C4.8 3.8 8 0 7 -4.5C5.5 -6.2 3.5 -5.8 2.5 -5L-2.5 -5C-3.5 -5.8 -5.5 -6.2 -7 -4.5Z', fill: '#a80f2b' },
	{ at: bloom, d: 'M-5.2 -6.5C-6 -2 -3.5 1.2 0 1.4C3.5 1.2 6 -2 5.2 -6.5C3.5 -9.2 -3.5 -9.2 -5.2 -6.5Z', fill: '#d11f3f' },
	{ at: bloom, d: 'M-7 -4.5C-5.5 -3.8 -2 -1.5 -.8 3.8C-5 3.6 -8 0 -7 -4.5Z', fill: '#e23654' },
	{ at: bloom, d: 'M7 -4.5C5.5 -3.8 2 -1.5 .3 3.8C5 3.6 8 0 7 -4.5Z', fill: '#c4183a' },
	{ at: bloom, d: 'M-4.3 -6.3a4.3 2 0 1 0 8.6 0a4.3 2 0 1 0 -8.6 0Z', fill: '#8c0a22' },
	{ at: bloom, d: 'M-3 -6.3C-2 -8 2.2 -7.9 2.4 -6.3C2.3 -5 -1.2 -5 -1.2 -6.2C-1 -7 .8 -6.9 .9 -6.3', stroke: '#f0607a', width: 0.8 },
];

const petal = (fill: string): artPiece => [
	{ d: 'M0 5C-4.2 3.6 -5.6 -.6 -4 -3.6C-2 -5.6 3 -5.4 4.4 -2.8C5.4 .4 3.6 4 0 5Z', fill },
	{ d: 'M-.6 3.6C-3 2 -3.6 -.6 -2.6 -2.6', stroke: '#f27d92', width: 0.7 },
];

const peach: artPiece = [
	{ d: 'M.3 -6.5C.3 -8.5 1 -9.8 2 -10.5', stroke: '#6b4423', width: 1.3 },
	{ d: 'M1 -7.8C3 -11.5 7.5 -11.5 9.5 -9.6C7.5 -6.6 4 -5.8 1 -7.8Z', fill: '#5da04a' },
	{ d: 'M1 -7.8C4 -8.8 6.5 -9.3 9.5 -9.6', stroke: '#3b7331', width: 0.5 },
	{ d: 'M0 -6.2C-3 -8.2 -8.8 -6.2 -8.8 .2C-8.8 5.8 -4.5 8.8 0 9.8C4.5 8.8 8.8 5.8 8.8 .2C8.8 -6.2 3 -8.2 0 -6.2Z', fill: '#ffb27a' },
	{ d: 'M0 -6.2C3 -8.2 8.8 -6.2 8.8 .2C8.8 5.8 4.5 8.8 0 9.8C4.2 5 4.5 -1.5 0 -6.2Z', fill: '#f4775c' },
	{ d: 'M4.5 -6.6C7.2 -5.6 8.8 -3.2 8.8 .2C8.8 4.3 6.5 7 3.5 8.5C7.2 4 7.3 -2 4.5 -6.6Z', fill: '#e2574c' },
	{ d: 'M0 -6.2C3.6 -2 3.8 4.5 0 9.8', stroke: '#c94c3f', width: 0.9 },
	{ at: [-4.9, -2.2], turn: 24, d: 'M-1.5 0a1.5 2.6 0 1 0 3 0a1.5 2.6 0 1 0 -3 0Z', fill: '#ffdcba' },
];

const orange: artPiece = [
	{ d: disc(0, 0, 9), fill: '#f58a1f' },
	{ d: 'M5.2 -7.3A9 9 0 0 1 -5.2 7.3A10.5 10.5 0 0 0 5.2 -7.3Z', fill: '#dc6a0c' },
	{ at: [-3.8, -3.8], turn: -42, d: 'M-2.4 0a2.4 1.5 0 1 0 4.8 0a2.4 1.5 0 1 0 -4.8 0Z', fill: '#ffbd70' },
	{ d: discs([[-5, 2, 0.5], [-2, 5, 0.5], [1.5, 1.8, 0.5], [4, -1, 0.5], [-1.2, -0.5, 0.5], [2, 5.5, 0.5]]), fill: '#d9680b' },
	{ d: 'M0 -8C2.2 -12.2 6.8 -12.4 9 -10.5C7 -7.2 3.2 -6.2 0 -8Z', fill: '#4c9a45' },
	{ d: 'M0 -8C3 -9.2 6 -10 9 -10.5', stroke: '#2f6d2f', width: 0.5 },
	{ d: disc(0, -7.8, 1.1), fill: '#2f6d2f' },
];

const orangeSlice: artPiece = [
	{ d: disc(0, 0, 9), fill: '#ee7b14' },
	{ d: disc(0, 0, 8), fill: '#fff0d6' },
	...Array.from({ length: 8 }, (_, i): artShape => ({ turn: i * 45, d: 'M0 -1.6L-2.2 -6.8A7.2 7.2 0 0 1 2.2 -6.8Z', fill: '#ff9d2e', stroke: '#ff9d2e', width: 0.6 })),
];

const puffs = [[-5.2, -0.5, 4.9], [5.2, -0.5, 4.9], [-3.2, -6, 5], [3.4, -6, 5], [0, -2, 5.4]] as const;

const husk = (turn: number): artShape => ({
	at: [0, 7], turn, d: 'M0 0C-3.4 -2.5 -3.4 -7 0 -11C3.4 -7 3.4 -2.5 0 0Z', fill: '#8a5a33', stroke: '#5e3a1e', width: 0.5,
});

const cottonBoll: artPiece = [
	{ d: 'M0 6.5C.3 9 -.2 11 1 13.5', stroke: '#6b4423', width: 1.7 },
	husk(-82),
	husk(82),
	{ d: discs(puffs.map(([x, y, r]) => [x, y, r + 0.6])), fill: '#cdbb95' },
	{ d: discs(puffs), fill: '#fffaf0' },
	{ d: 'M-6.5 -3.2C-4.6 -4 -3 -3.2 -2.5 -1.5M6.6 -3.2C4.8 -4 3.2 -3.2 2.6 -1.5M-1.2 -8C.2 -7.6 .9 -6.4 .6 -5', stroke: '#d9c9a6', width: 0.8 },
	husk(-42),
	husk(42),
	{ d: 'M-3 7C-2.5 3.5 -1.5 2 0 .8C1.5 2 2.5 3.5 3 7C1.5 8.2 -1.5 8.2 -3 7Z', fill: '#a06c40', stroke: '#5e3a1e', width: 0.5 },
];

export const fallingArt = {
	roses: { pieces: [rose, rose, petal('#c4183a'), rose, petal('#d92a4a')], count: 15, scale: [0.82, 1.05], speed: [0.35, 0.85], swayRange: 18, reach: 23, pileStep: 13 },
	peaches: { pieces: [peach], count: 14, scale: [0.86, 1.14], speed: [0.5, 1.05], swayRange: 8, reach: 12, pileStep: 15 },
	cotton: { pieces: [cottonBoll], count: 13, scale: [0.86, 1.14], speed: [0.2, 0.5], swayRange: 26, reach: 14, pileStep: 15 },
	oranges: { pieces: [orange, orange, orangeSlice, orange], count: 14, scale: [0.86, 1.14], speed: [0.5, 1.05], swayRange: 8, reach: 12, pileStep: 15 },
} satisfies Record<string, fallingArtwork>;

export type drawnFallKind = keyof typeof fallingArt;
export type fallingKind = 'snow' | 'leaves' | drawnFallKind;

const outlines = new Map<string, Path2D>();
const outlineOf = (d: string): Path2D => {
	const known = outlines.get(d);
	if (known) return known;
	const path = new Path2D(d);
	outlines.set(d, path);
	return path;
};

export const drawArtPiece = (ctx: CanvasRenderingContext2D, piece: artPiece, x: number, y: number, scale: number, angle: number) => {
	ctx.save();
	ctx.translate(x, y);
	ctx.rotate(angle);
	ctx.scale(scale, scale);
	ctx.lineCap = 'round';
	ctx.lineJoin = 'round';
	for (const shape of piece) {
		ctx.save();
		if (shape.at) ctx.translate(...shape.at);
		if (shape.turn) ctx.rotate((shape.turn * Math.PI) / 180);
		if (shape.fill) {
			ctx.fillStyle = shape.fill;
			ctx.fill(outlineOf(shape.d));
		}
		if (shape.stroke) {
			ctx.strokeStyle = shape.stroke;
			ctx.lineWidth = shape.width ?? 1;
			ctx.stroke(outlineOf(shape.d));
		}
		ctx.restore();
	}
	ctx.restore();
};
