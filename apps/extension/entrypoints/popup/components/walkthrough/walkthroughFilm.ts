import signalColors from '@arenaswap/ui/src/components/signalColors';

export const filmSignalIds = ['lateGame', 'leadChanges', 'closeness', 'momentum', 'comeback'] as const;

export type filmSignalId = (typeof filmSignalIds)[number];

export const filmWidth = 320;
export const filmHeight = 560;

type Rgb = readonly [number, number, number];
type Point = readonly [number, number];

const background: Rgb = [13, 17, 23];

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
const lineWidth = 3.4;
const beamWidth = 4.2;
const rayWidth = 5;
const rayLength = 1200;

const strand = (i: number, x: number, t: number) => {
	const base = (i - 2) * 58;
	const converge = smooth((x - 320) / 560);
	const braid = 24 * smooth((x - 380) / 260) * (1 - smooth((x - 860) / 460));
	const phase = (i * Math.PI * 2) / 5 + x * 0.03 - t * 0.0032;
	const drift = 5 * Math.sin(x * 0.021 - t * 0.0021 + i * 1.3) * (1 - converge);
	return { y: base * (1 - converge) + braid * Math.sin(phase) + drift, depth: braid > 0.5 ? Math.cos(phase) : 0 };
};

const prism = (() => {
	const apex: Point = [1640, -96];
	const left: Point = [1556, 50];
	const right: Point = [1724, 50];
	const depth: Point = [20, -13];
	const entryShare = (0 - left[1]) / (apex[1] - left[1]);
	const entry: Point = [left[0] + (apex[0] - left[0]) * entryShare, 0];
	const inside = Math.tan((9 * Math.PI) / 180);
	const exitFor = (offset: number): Point => {
		for (let x = entry[0]; x < 1760; x += 0.25) {
			const y = (x - entry[0]) * (inside + offset);
			const share = (y - apex[1]) / (right[1] - apex[1]);
			if (x >= apex[0] + (right[0] - apex[0]) * share) return [x, y];
		}
		return [1690, 0];
	};
	const exits = filmSignals.map((_, k) => exitFor((k - 2) * 0.035));
	const angles = filmSignals.map((_, k) => ((11 + k * 6.5) * Math.PI) / 180);
	return { apex, left, right, depth, entry, exits, angles };
})();

const accel = (t: number) => 140 + 1340 * (Math.max(0, t - 2600) / 2800) ** 2.2;
const leadAt = (x: number) => 230 - 160 * smooth((x - 1150) / 300);

const hitTime = (() => {
	for (let t = 2600; t < 9000; t += 1) if (accel(t) + leadAt(accel(t)) >= prism.entry[0]) return t;
	return 6000;
})();
const hitX = accel(hitTime);
const hitSpeed = accel(hitTime) - accel(hitTime - 1);
const brake = 170;
const drift = 0.006;
const overview = { y: 44, z: 0.8 };

export const filmTiming = {
	titleOut: 2500,
	braid: 2600,
	hit: hitTime,
	split: hitTime + 450,
	settled: hitTime + 1700,
};

const baseCamera = (t: number): FilmCamera => {
	if (t < hitTime) return { x: accel(t), y: 0, z: 1, r: 0 };
	const dt = t - hitTime;
	const settle = smooth(dt / 1700);
	return {
		x: hitX + drift * dt + (hitSpeed - drift) * brake * (1 - Math.exp(-dt / brake)),
		y: overview.y * settle,
		z: lerp(1, overview.z, settle),
		r: 0,
	};
};

const headAt = (t: number) => {
	if (t < 2600) return Math.max(...filmSignals.map((_, i) => -60 + 430 * easeOut((t - i * 110) / 1500)));
	if (t >= hitTime) return prism.entry[0];
	const x = accel(t);
	return Math.max(370, x + leadAt(x));
};

const reach = 100;
export const fillZoom = 136;
export const filmDiveMs = 1500;
export const filmHopMs = 1250;

const anchorOf = (k: number): FilmCamera => {
	const [ex, ey] = prism.exits[k]!;
	const a = prism.angles[k]!;
	return { x: ex + reach * Math.cos(a), y: ey + reach * Math.sin(a), z: fillZoom, r: a };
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

const rayProgress = (t: number, k: number) => easeOut((t - hitTime - k * 45) / 900);

export const signalUnder = (cam: FilmCamera, t: number, sx: number, sy: number): number | null => {
	const [wx, wy] = toWorld(cam, sx, sy);
	const hit = filmSignals.findIndex((_, k) => {
		const [ex, ey] = prism.exits[k]!;
		const a = prism.angles[k]!;
		const along = (wx - ex) * Math.cos(a) + (wy - ey) * Math.sin(a);
		const across = -(wx - ex) * Math.sin(a) + (wy - ey) * Math.cos(a);
		return along > 0 && along < rayLength * rayProgress(t, k) && Math.abs(across) < rayWidth / 2;
	});
	return hit < 0 ? null : hit;
};

const path = (ctx: CanvasRenderingContext2D, points: readonly Point[]) => {
	ctx.beginPath();
	ctx.moveTo(...points[0]!);
	for (const p of points.slice(1)) ctx.lineTo(...p);
	ctx.closePath();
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
	fade.addColorStop(1, 'rgba(251,247,241,1)');
	ctx.strokeStyle = fade;
	ctx.lineWidth = beamWidth;
	ctx.lineCap = 'butt';
	ctx.beginPath();
	ctx.moveTo(start, 0);
	ctx.lineTo(Math.min(head, prism.entry[0]), 0);
	ctx.stroke();
	ctx.lineCap = 'round';
};

const drawPrism = (ctx: CanvasRenderingContext2D, hit: number) => {
	const { apex, left, right, depth, entry, exits } = prism;
	const back = (p: Point): Point => [p[0] + depth[0], p[1] + depth[1]];
	const lit = clamp(hit / 300);

	ctx.lineWidth = 0.8;
	ctx.strokeStyle = 'rgba(205,225,255,.16)';
	path(ctx, [back(apex), back(left), back(right)]);
	ctx.stroke();

	const side = ctx.createLinearGradient(apex[0], apex[1], right[0] + depth[0], right[1]);
	side.addColorStop(0, 'rgba(190,215,255,.16)');
	side.addColorStop(0.55, 'rgba(150,180,230,.06)');
	side.addColorStop(1, 'rgba(120,150,210,.10)');
	ctx.fillStyle = side;
	path(ctx, [apex, back(apex), back(right), right]);
	ctx.fill();

	if (hit > 0) {
		filmSignals.forEach((signal, k) => {
			const [x, y] = exits[k]!;
			ctx.fillStyle = `rgba(${signal.rgb.join(',')},${0.62 * lit})`;
			ctx.beginPath();
			ctx.moveTo(entry[0], entry[1] - 1.6);
			ctx.lineTo(entry[0], entry[1] + 1.6);
			ctx.lineTo(x, y + 2.4);
			ctx.lineTo(x, y - 2.4);
			ctx.closePath();
			ctx.fill();
		});
	}

	const face = ctx.createLinearGradient(left[0], apex[1], right[0], left[1]);
	face.addColorStop(0, 'rgba(235,245,255,.13)');
	face.addColorStop(0.45, 'rgba(200,220,255,.05)');
	face.addColorStop(1, 'rgba(170,195,240,.09)');
	ctx.fillStyle = face;
	path(ctx, [apex, left, right]);
	ctx.fill();

	ctx.save();
	path(ctx, [apex, left, right]);
	ctx.clip();
	const band = ctx.createLinearGradient(1590, -60, 1630, -10);
	band.addColorStop(0, 'rgba(255,255,255,0)');
	band.addColorStop(0.5, 'rgba(255,255,255,.2)');
	band.addColorStop(1, 'rgba(255,255,255,0)');
	ctx.fillStyle = band;
	ctx.fillRect(1540, -100, 200, 160);
	const floor = ctx.createLinearGradient(0, 30, 0, 50);
	floor.addColorStop(0, 'rgba(255,255,255,0)');
	floor.addColorStop(1, 'rgba(255,255,255,.09)');
	ctx.fillStyle = floor;
	ctx.fillRect(1540, 30, 200, 20);
	ctx.restore();

	ctx.lineWidth = 0.9;
	ctx.strokeStyle = 'rgba(225,238,255,.38)';
	ctx.beginPath();
	ctx.moveTo(...apex);
	ctx.lineTo(...back(apex));
	ctx.moveTo(...right);
	ctx.lineTo(...back(right));
	ctx.moveTo(...back(apex));
	ctx.lineTo(...back(right));
	ctx.stroke();

	ctx.lineWidth = 1.3;
	ctx.strokeStyle = 'rgba(240,248,255,.62)';
	path(ctx, [apex, left, right]);
	ctx.stroke();
	ctx.lineWidth = 1.6;
	ctx.strokeStyle = 'rgba(255,255,255,.9)';
	ctx.beginPath();
	ctx.moveTo(...apex);
	ctx.lineTo(lerp(apex[0], left[0], 0.42), lerp(apex[1], left[1], 0.42));
	ctx.stroke();

	if (hit > 0) {
		const along = [left[0] - apex[0], left[1] - apex[1]] as const;
		const length = Math.hypot(...along);
		const [ux, uy] = [along[0] / length, along[1] / length];
		ctx.strokeStyle = `rgba(255,255,255,${0.95 * lit})`;
		ctx.lineWidth = 1.8;
		ctx.beginPath();
		ctx.moveTo(entry[0] - ux * 7, entry[1] - uy * 7);
		ctx.lineTo(entry[0] + ux * 7, entry[1] + uy * 7);
		ctx.stroke();
	}
};

const drawRays = (ctx: CanvasRenderingContext2D, t: number) => {
	ctx.lineWidth = rayWidth;
	ctx.lineCap = 'butt';
	filmSignals.forEach((signal, k) => {
		const p = rayProgress(t, k);
		if (p <= 0) return;
		const [ex, ey] = prism.exits[k]!;
		const a = prism.angles[k]!;
		ctx.strokeStyle = signal.color;
		ctx.beginPath();
		ctx.moveTo(ex, ey);
		ctx.lineTo(ex + Math.cos(a) * rayLength * p, ey + Math.sin(a) * rayLength * p);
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
	const hit = t - hitTime;
	if (cam.x + radius > prism.left[0] - 30) drawPrism(ctx, hit);
	if (hit > 0) drawRays(ctx, t);
};
