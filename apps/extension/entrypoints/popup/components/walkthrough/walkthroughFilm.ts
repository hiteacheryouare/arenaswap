import signalColors from '@arenaswap/ui/src/components/signalColors';

export const filmSignalIds = ['lateGame', 'leadChanges', 'closeness', 'momentum', 'comeback'] as const;

export type filmSignalId = (typeof filmSignalIds)[number];

export const filmWidth = 320;
export const filmHeight = 560;

type Rgb = readonly [number, number, number];
type Point = readonly [number, number];

const background: Rgb = [13, 17, 23];
const light = 'rgb(251,247,241)';

const rgbOf = (hex: string): Rgb => [1, 3, 5].map(at => Number.parseInt(hex.slice(at, at + 2), 16)) as unknown as Rgb;

const darkInk = new Set<filmSignalId>(['lateGame', 'leadChanges', 'closeness']);

export const filmSignals = filmSignalIds.map(id => ({
	id,
	color: signalColors[id],
	rgb: rgbOf(signalColors[id]),
	ink: darkInk.has(id) ? '#0d1117' : '#ffffff',
}));

export interface FilmCamera {
	x: number;
	y: number;
	z: number;
	r: number;
}

export interface FilmCue {
	at: number;
	signal: number;
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => {
	const c = clamp(t);
	return c * c * (3 - 2 * c);
};
const easeOut = (t: number) => 1 - (1 - clamp(t)) ** 3;
const easeInOut = (t: number) => {
	const c = clamp(t);
	return c < 0.5 ? 4 * c * c * c : 1 - (-2 * c + 2) ** 3 / 2;
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const shade = (c: Rgb, f: number) => `rgb(${c.map((v, i) => Math.round(v * f + background[i]! * (1 - f))).join(',')})`;

const mergeX = 1320;
const splitX = 1600;
const lineWidth = 3.4;
const beamWidth = 4.2;
const rayWidth = 5;
const rayLength = 1200;
const rayBlend = 60;
const raySpread = (8 * Math.PI) / 180;
const rayAngles = filmSignals.map((_, k) => (k - 2) * raySpread);

const titleOut = 2800;
const braid = 3000;

const strand = (i: number, x: number, t: number) => {
	const base = (i - 2) * 58;
	const converge = smooth((x - 320) / 560);
	const twist = 24 * smooth((x - 380) / 260) * (1 - smooth((x - 860) / 460));
	const phase = (i * Math.PI * 2) / 5 + x * 0.03 - t * 0.0024;
	const drift = 5 * Math.sin(x * 0.021 - t * 0.0016 + i * 1.3) * (1 - converge);
	return { y: base * (1 - converge) + twist * Math.sin(phase) + drift, depth: twist > 0.5 ? Math.cos(phase) : 0 };
};

const accel = (t: number) => 140 + 1340 * (Math.max(0, t - braid) / 3800) ** 2.2;
const leadAt = (x: number) => 230 - 160 * smooth((x - 1150) / 300);

const hitTime = (() => {
	for (let t = braid; t < 12_000; t += 1) if (accel(t) + leadAt(accel(t)) >= splitX) return t;
	return 7500;
})();
const hitX = accel(hitTime);
const hitSpeed = accel(hitTime) - accel(hitTime - 1);
const brake = 240;
const drift = 0.006;
const settleMs = 2200;
const overviewZoom = 0.8;

export const filmTiming = {
	titleOut,
	braid,
	blend: 5400,
	hit: hitTime,
	split: hitTime + 600,
	settled: hitTime + settleMs,
};

const baseCamera = (t: number): FilmCamera => {
	if (t < hitTime) return { x: accel(t), y: 0, z: 1, r: 0 };
	const dt = t - hitTime;
	return {
		x: hitX + drift * dt + (hitSpeed - drift) * brake * (1 - Math.exp(-dt / brake)),
		y: 0,
		z: lerp(1, overviewZoom, smooth(dt / settleMs)),
		r: 0,
	};
};

const headAt = (t: number) => {
	if (t < braid) return Math.max(...filmSignals.map((_, i) => -60 + 430 * easeOut((t - i * 150) / 2000)));
	if (t >= hitTime) return splitX;
	const x = accel(t);
	return Math.max(370, x + leadAt(x));
};

const reach = 100;
export const fillZoom = 136;
export const filmDiveMs = 1800;
export const filmHopMs = 1500;

const anchorOf = (k: number): FilmCamera => {
	const a = rayAngles[k]!;
	return { x: splitX + reach * Math.cos(a), y: reach * Math.sin(a), z: fillZoom, r: a };
};

const turn = ([x, y]: Point, r: number): Point => [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];

const toScreen = (cam: FilmCamera, x: number, y: number): Point => {
	const [sx, sy] = turn([x - cam.x, y - cam.y], -cam.r);
	return [sx * cam.z, sy * cam.z];
};

const toWorld = (cam: FilmCamera, sx: number, sy: number): Point => {
	const [dx, dy] = turn([(sx - filmWidth / 2) / cam.z, (sy - filmHeight / 2) / cam.z], cam.r);
	return [cam.x + dx, cam.y + dy];
};

const between = (a: FilmCamera, b: FilmCamera, p: number): FilmCamera => {
	const e = easeInOut(p);
	const z = Math.exp(lerp(Math.log(a.z), Math.log(b.z), e));
	const r = lerp(a.r, b.r, e);
	const ratio = Math.log(b.z / a.z);
	if (Math.abs(ratio) < 0.01) return { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), z, r };
	const zoomingIn = ratio > 0;
	const anchor = zoomingIn ? b : a;
	const other = zoomingIn ? a : b;
	const offset = toScreen(other, anchor.x, anchor.y);
	const glide = easeInOut(zoomingIn ? p * 1.2 : p * 1.2 - 0.2);
	const share = zoomingIn ? 1 - glide : glide;
	const [dx, dy] = turn([(offset[0] * share) / z, (offset[1] * share) / z], r);
	return { x: anchor.x - dx, y: anchor.y - dy, z, r };
};

const transition = (cue: FilmCue, from: FilmCamera, t: number) => {
	const to = cue.signal < 0 ? baseCamera(t) : anchorOf(cue.signal);
	const duration = from.z > 20 && to.z > 20 ? filmHopMs : filmDiveMs;
	return between(from, to, clamp((t - cue.at) / duration));
};

export const cameraAt = (t: number, cues: readonly FilmCue[]): FilmCamera => {
	let from: FilmCamera | null = null;
	let live = -1;
	for (let i = 0; i < cues.length && cues[i]!.at <= t; i++) {
		from = i === 0 ? baseCamera(cues[0]!.at) : transition(cues[i - 1]!, from!, cues[i]!.at);
		live = i;
	}
	return live < 0 ? baseCamera(t) : transition(cues[live]!, from!, t);
};

export const cardReveal = (cam: FilmCamera) => {
	const low = Math.log(fillZoom * 0.3);
	return smooth((Math.log(cam.z) - low) / (Math.log(fillZoom) - low));
};

export const narrationVeil = (cam: FilmCamera) => 1 - smooth(Math.log(cam.z) / Math.log(4));

export const cardPlacement = (cam: FilmCamera, k: number) => {
	const anchor = anchorOf(k);
	return { y: toScreen(cam, anchor.x, anchor.y)[1], tilt: ((anchor.r - cam.r) * 180) / Math.PI };
};

const rayProgress = (t: number, k: number) => easeOut((t - hitTime - Math.abs(k - 2) * 90) / 1400);

export const signalUnder = (cam: FilmCamera, t: number, sx: number, sy: number): number | null => {
	const [wx, wy] = toWorld(cam, sx, sy);
	const hit = rayAngles.findIndex((a, k) => {
		const along = (wx - splitX) * Math.cos(a) + wy * Math.sin(a);
		const across = -(wx - splitX) * Math.sin(a) + wy * Math.cos(a);
		return along > rayBlend && along < rayLength * rayProgress(t, k) && Math.abs(across) < rayWidth / 2;
	});
	return hit < 0 ? null : hit;
};

const drawBraid = (ctx: CanvasRenderingContext2D, t: number, from: number, to: number) => {
	const segments: { a: Point; b: Point; i: number; depth: number }[] = [];
	filmSignals.forEach((_, i) => {
		let previous: Point | null = null;
		for (let x = Math.max(-60, from); x <= to; x += 3) {
			const { y, depth } = strand(i, x, t);
			const point: Point = [x, y];
			if (previous) segments.push({ a: previous, b: point, i, depth });
			previous = point;
		}
	});
	segments.sort((m, n) => m.depth - n.depth);
	ctx.lineWidth = lineWidth;
	for (const { a, b, i, depth } of segments) {
		ctx.strokeStyle = shade(filmSignals[i]!.rgb, 0.8 + (0.2 * (depth + 1)) / 2);
		ctx.beginPath();
		ctx.moveTo(...a);
		ctx.lineTo(...b);
		ctx.stroke();
	}
};

const drawBeam = (ctx: CanvasRenderingContext2D, head: number) => {
	const start = mergeX - 40;
	const fade = ctx.createLinearGradient(start, 0, mergeX + 20, 0);
	fade.addColorStop(0, 'rgba(251,247,241,0)');
	fade.addColorStop(1, light);
	ctx.strokeStyle = fade;
	ctx.lineWidth = beamWidth;
	ctx.lineCap = 'butt';
	ctx.beginPath();
	ctx.moveTo(start, 0);
	ctx.lineTo(Math.min(head, splitX), 0);
	ctx.stroke();
	ctx.lineCap = 'round';
};

const drawRays = (ctx: CanvasRenderingContext2D, t: number) => {
	ctx.lineWidth = rayWidth;
	ctx.lineCap = 'butt';
	filmSignals.forEach((signal, k) => {
		const p = rayProgress(t, k);
		if (p <= 0) return;
		const [dx, dy] = [Math.cos(rayAngles[k]!), Math.sin(rayAngles[k]!)];
		const fade = ctx.createLinearGradient(splitX, 0, splitX + dx * rayBlend, dy * rayBlend);
		fade.addColorStop(0, light);
		fade.addColorStop(1, signal.color);
		ctx.strokeStyle = fade;
		ctx.beginPath();
		ctx.moveTo(splitX, 0);
		ctx.lineTo(splitX + dx * rayLength * p, dy * rayLength * p);
		ctx.stroke();
	});
	ctx.lineCap = 'round';
};

export const drawFilm = (ctx: CanvasRenderingContext2D, t: number, cam: FilmCamera, pixelRatio: number) => {
	ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
	ctx.fillStyle = shade(background, 1);
	ctx.fillRect(0, 0, filmWidth, filmHeight);
	ctx.translate(filmWidth / 2, filmHeight / 2);
	ctx.scale(cam.z, cam.z);
	ctx.rotate(-cam.r);
	ctx.translate(-cam.x, -cam.y);
	ctx.lineCap = 'round';
	ctx.lineJoin = 'round';

	const radius = Math.hypot(filmWidth, filmHeight) / 2 / cam.z + 20;
	const head = headAt(t);
	if (cam.x - radius < mergeX + 40) drawBraid(ctx, t, cam.x - radius, Math.min(head, mergeX + 20, cam.x + radius));
	if (head > mergeX - 40) drawBeam(ctx, head);
	if (t > hitTime) drawRays(ctx, t);
};
