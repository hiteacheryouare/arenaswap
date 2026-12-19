import { hexLuminance } from '../src/colorMath';
import { crestInkReads, crestInkVanishes, deadInkFraction, pickMonoMark, strongInkFraction } from '../src/logoTint';

const pixels = (...entries: [number, number, number, number?][]): Uint8ClampedArray => (
	new Uint8ClampedArray(entries.flatMap(([r, g, b, a]) => [r, g, b, a ?? 255]))
);

const times = (count: number, pixel: [number, number, number]): [number, number, number][] => (
	Array.from({ length: count }, () => pixel)
);

const popup = hexLuminance('#0d1117');
const lightCard = hexLuminance('#f8fafc');
const rangersBackdrop = hexLuminance('#01265a');
const philliesBackdrop = hexLuminance('#a81320');

describe('hexLuminance', () => {
	test('agrees with the pinned values and reads an unparseable colour as black', () => {
		expect(hexLuminance('#ffffff')).toBeCloseTo(1, 5);
		expect(hexLuminance('#000000')).toBeCloseTo(0, 5);
		expect(hexLuminance('#0d1117')).toBeCloseTo(0.0055, 3);
		expect(hexLuminance('#f8fafc')).toBeCloseTo(0.9536, 3);
		expect(hexLuminance('not-a-color')).toBe(0);
		expect(hexLuminance('#fff')).toBe(0);
	});
});

describe('strongInkFraction', () => {
	test('reports the share of strong ink rather than a verdict, and answers differently on a different surface', () => {
		expect(strongInkFraction(pixels([12, 35, 64], [12, 35, 64]), popup)).toBe(0);
		expect(strongInkFraction(pixels([255, 182, 18], [255, 182, 18]), popup)).toBe(1);
		expect(strongInkFraction(pixels([255, 182, 18], [12, 35, 64]), popup)).toBeCloseTo(0.5, 5);
		const navy = pixels([12, 35, 64], [12, 35, 64]);
		expect(strongInkFraction(navy, popup)).toBe(0);
		expect(strongInkFraction(navy, lightCard)).toBe(1);
	});

	test('ignores the transparent background a cut-out crest is mostly made of, and treats a crest with no ink as reading', () => {
		expect(strongInkFraction(pixels([255, 182, 18], [12, 35, 64, 0], [12, 35, 64, 12]), popup)).toBe(1);
		expect(strongInkFraction(pixels([12, 35, 64, 0]), popup)).toBe(1);
		expect(strongInkFraction(new Uint8ClampedArray(), popup)).toBe(1);
	});

	test('gets the cases a gentle floor had the wrong way round right', () => {
		expect(strongInkFraction(pixels([80, 120, 185], [90, 130, 190], [100, 140, 200]), rangersBackdrop)).toBe(0);
		const commanders = pixels([90, 20, 20], [90, 20, 20], [90, 20, 20], [255, 182, 18]);
		expect(strongInkFraction(commanders, hexLuminance('#421012'))).toBeCloseTo(0.25, 5);
		expect(strongInkFraction(pixels([232, 24, 40], [200, 30, 45]), philliesBackdrop)).toBe(0);
		const dbacks = pixels([170, 170, 170], [175, 172, 165], [140, 20, 35], [140, 20, 35]);
		expect(strongInkFraction(dbacks, hexLuminance('#7b1323'))).toBeCloseTo(0.5, 5);
	});
});

describe('deadInkFraction', () => {
	const rockiesPurple = hexLuminance('#260253');
	const guideBar = hexLuminance('#21262d');

	test('reports the share of a crest that vanished into the surface, none for a visible crest, and calls ink absent only where it really is', () => {
		const rockies = pixels([8, 8, 12], [8, 8, 12], [8, 8, 12], [255, 255, 255]);
		expect(deadInkFraction(rockies, rockiesPurple)).toBeCloseTo(0.75, 5);
		expect(strongInkFraction(rockies, rockiesPurple)).toBeCloseTo(0.25, 5);
		expect(deadInkFraction(pixels([255, 182, 18], [255, 255, 255]), popup)).toBe(0);
		expect(deadInkFraction(pixels([8, 8, 12], [255, 255, 255, 0]), popup)).toBe(1);
		expect(deadInkFraction(new Uint8ClampedArray(), popup)).toBe(0);
		expect(deadInkFraction(pixels([1, 1, 2]), guideBar)).toBe(0);
		expect(deadInkFraction(pixels([1, 1, 2]), rockiesPurple)).toBe(1);
	});
});

describe('crestInkReads', () => {
	const guideBar = hexLuminance('#21262d');
	const rockiesPurple = hexLuminance('#260253');

	test('gives the right verdict on real crests, including the calibration cases that shipped wrong', () => {
		expect(crestInkReads(pixels([8, 8, 12], [8, 8, 12], [8, 8, 12], [255, 255, 255]), rockiesPurple)).toBe(false);
		expect(crestInkReads(pixels([8, 8, 12], [255, 255, 255]), rockiesPurple)).toBe(true);
		expect(crestInkReads(pixels([80, 120, 185], [90, 130, 190]), hexLuminance('#01265a'))).toBe(false);

		const marlinsOnBar = pixels(
			...times(5, [0, 163, 224]),
			...times(41, [1, 1, 2]),
			...times(18, [0, 41, 57]),
			...times(36, [0, 88, 120]),
		);
		expect(strongInkFraction(marlinsOnBar, guideBar)).toBeCloseTo(0.05, 5);
		expect(deadInkFraction(marlinsOnBar, guideBar)).toBeCloseTo(0.18, 5);
		expect(crestInkReads(marlinsOnBar, guideBar)).toBe(true);

		const rockiesOnPurple = pixels(
			...times(29, [255, 255, 255]),
			...times(60, [1, 1, 2]),
			...times(11, [120, 90, 160]),
		);
		expect(strongInkFraction(rockiesOnPurple, rockiesPurple)).toBeCloseTo(0.29, 5);
		expect(deadInkFraction(rockiesOnPurple, rockiesPurple)).toBeCloseTo(0.6, 5);
		expect(crestInkReads(rockiesOnPurple, rockiesPurple)).toBe(false);

		const metsOnBar = pixels(
			...times(15, [255, 89, 16]),
			...times(55, [0, 41, 57]),
			...times(30, [0, 88, 120]),
		);
		expect(deadInkFraction(metsOnBar, guideBar)).toBeCloseTo(0.55, 5);
		expect(crestInkReads(metsOnBar, guideBar)).toBe(true);

		const panthersOnPopup = pixels(
			...times(6, [0, 133, 202]),
			...times(70, [16, 16, 16]),
			...times(24, [16, 80, 110]),
		);
		expect(strongInkFraction(panthersOnPopup, popup)).toBeCloseTo(0.06, 5);
		expect(deadInkFraction(panthersOnPopup, popup)).toBeCloseTo(0.7, 5);
		expect(crestInkReads(panthersOnPopup, popup)).toBe(false);

		const grizzliesOnBar = pixels(
			...times(1, [180, 190, 205]),
			...times(150, [12, 20, 40]),
			...times(149, [70, 90, 130]),
		);
		expect(strongInkFraction(grizzliesOnBar, guideBar)).toBeCloseTo(0.0033, 4);
		expect(crestInkReads(grizzliesOnBar, guideBar)).toBe(false);
	});
});

describe('crestInkVanishes', () => {
	const pennStateNavy = hexLuminance('#061440');
	const burntOrange = hexLuminance('#af5c37');

	test('calls a crest gone only when the whole of it matches the field, and keeps one whose detail or quieter shade still reads', () => {
		expect(crestInkVanishes(pixels(...times(10, [191, 87, 0])), burntOrange)).toBe(true);
		const shield = pixels(...times(6, [0, 0, 64]), ...times(3, [224, 224, 224]));
		expect(crestInkReads(shield, pennStateNavy)).toBe(false);
		expect(crestInkVanishes(shield, pennStateNavy)).toBe(false);
		expect(crestInkVanishes(pixels(...times(10, [80, 120, 185])), hexLuminance('#01265a'))).toBe(false);
	});
});

describe('the floor is capped at what the surface can deliver', () => {
	test('relaxes where the surface allows, finding the ink a mid-tone backdrop can show and a team drawn in its own second colour', () => {
		expect(strongInkFraction(pixels([12, 35, 64], [12, 35, 64]), hexLuminance('#0177a5'))).toBe(1);
		expect(strongInkFraction(pixels([157, 34, 53]), hexLuminance('#b89123'))).toBe(1);
		expect(strongInkFraction(pixels([0, 56, 49]), hexLuminance('#ad8219'))).toBe(1);
	});

	test('holds the full floor on dark surfaces, and cannot be had by lowering the floor instead', () => {
		expect(strongInkFraction(pixels([70, 70, 70], [70, 70, 70]), popup)).toBe(0);
		expect(strongInkFraction(pixels([131, 131, 131]), hexLuminance('#21262d'))).toBe(0);
		expect(strongInkFraction(pixels([123, 123, 123]), popup)).toBe(0);
		expect(strongInkFraction(pixels([223, 70, 1]), hexLuminance('#21262d'))).toBe(0);
		expect(strongInkFraction(pixels([100, 140, 200]), rangersBackdrop)).toBe(0);
	});
});

describe('pickMonoMark', () => {
	const marks = { white: 'white.png', black: 'black.png' };

	test('takes the white mark on dark surfaces and the black mark on light ones, and always finds a mark', () => {
		const darkBackgrounds = ['#0d1117', '#21262d', '#0b0f14', '#421012', '#01265a', '#a81320', '#05313b'];
		expect(darkBackgrounds.map((background) => pickMonoMark(marks, background))).toEqual(darkBackgrounds.map(() => 'white.png'));
		expect(['#b88510', '#ad8219', '#ffffff'].map((background) => pickMonoMark(marks, background))).toEqual(['black.png', 'black.png', 'black.png']);
		const unmarked: number[] = [];
		for (let step = 0; step <= 100; step++) {
			const channel = Math.round((step / 100) * 255).toString(16).padStart(2, '0');
			if (pickMonoMark(marks, `#${channel}${channel}${channel}`) === undefined) unmarked.push(step);
		}
		expect(unmarked).toEqual([]);
		expect(pickMonoMark(marks, 'not-a-color')).toBe('white.png');
	});

	test('offers nothing for a team with no marks, and will not use the one mark it has if that mark does not read', () => {
		expect(pickMonoMark(undefined, '#0d1117')).toBeUndefined();
		expect(pickMonoMark({}, '#0d1117')).toBeUndefined();
		expect(pickMonoMark({ white: 'white.png' }, '#b88510')).toBeUndefined();
		expect(pickMonoMark({ black: 'black.png' }, '#0d1117')).toBeUndefined();
		expect(pickMonoMark({ black: 'black.png' }, '#b88510')).toBe('black.png');
	});
});
