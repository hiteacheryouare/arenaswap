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
	test('agrees with the values this project has pinned elsewhere', () => {
		expect(hexLuminance('#ffffff')).toBeCloseTo(1, 5);
		expect(hexLuminance('#000000')).toBeCloseTo(0, 5);
		expect(hexLuminance('#0d1117')).toBeCloseTo(0.0055, 3);
		expect(hexLuminance('#f8fafc')).toBeCloseTo(0.9536, 3);
	});

	test('reads an unparseable colour as black rather than throwing', () => {
		expect(hexLuminance('not-a-color')).toBe(0);
		expect(hexLuminance('#fff')).toBe(0);
	});
});

describe('strongInkFraction', () => {
	test('reports none of a navy crest standing off the popup', () => {
		expect(strongInkFraction(pixels([12, 35, 64], [12, 35, 64]), popup)).toBe(0);
	});

	test('reports all of a gold crest standing off it', () => {
		expect(strongInkFraction(pixels([255, 182, 18], [255, 182, 18]), popup)).toBe(1);
	});

	test('reports the share rather than a verdict', () => {
		expect(strongInkFraction(pixels([255, 182, 18], [12, 35, 64]), popup)).toBeCloseTo(0.5, 5);
	});

	test('answers differently for the same ink on a different surface', () => {
		const ink = pixels([12, 35, 64], [12, 35, 64]);
		expect(strongInkFraction(ink, popup)).toBe(0);
		expect(strongInkFraction(ink, lightCard)).toBe(1);
	});

	test('ignores the transparent background a cut-out crest is mostly made of', () => {
		expect(strongInkFraction(pixels([255, 182, 18], [12, 35, 64, 0], [12, 35, 64, 12]), popup)).toBe(1);
	});

	test('treats a crest with no ink at all as reading', () => {
		expect(strongInkFraction(pixels([12, 35, 64, 0]), popup)).toBe(1);
		expect(strongInkFraction(new Uint8ClampedArray(), popup)).toBe(1);
	});

	describe('the cases a gentle floor got the wrong way round', () => {
		test('finds no strong ink in a navy crest on its own navy', () => {
			expect(strongInkFraction(pixels([80, 120, 185], [90, 130, 190], [100, 140, 200]), rangersBackdrop)).toBe(0);
		});

		test('finds the gold in a mark that is mostly dark', () => {
			const commanders = pixels([90, 20, 20], [90, 20, 20], [90, 20, 20], [255, 182, 18]);
			expect(strongInkFraction(commanders, hexLuminance('#421012'))).toBeCloseTo(0.25, 5);
		});

		test('finds no strong ink in a red crest on its own red', () => {
			expect(strongInkFraction(pixels([232, 24, 40], [200, 30, 45]), philliesBackdrop)).toBe(0);
		});

		test('counts the pale detail that carries a crest on its own red', () => {
			const dbacks = pixels([170, 170, 170], [175, 172, 165], [140, 20, 35], [140, 20, 35]);
			expect(strongInkFraction(dbacks, hexLuminance('#7b1323'))).toBeCloseTo(0.5, 5);
		});
	});
});

describe('deadInkFraction', () => {
	const rockiesPurple = hexLuminance('#260253');

	test('reports the share of a crest that has vanished into the surface', () => {
		const rockies = pixels([8, 8, 12], [8, 8, 12], [8, 8, 12], [255, 255, 255]);
		expect(deadInkFraction(rockies, rockiesPurple)).toBeCloseTo(0.75, 5);
		expect(strongInkFraction(rockies, rockiesPurple)).toBeCloseTo(0.25, 5);
	});

	test('reports none for a crest drawn entirely in something visible', () => {
		expect(deadInkFraction(pixels([255, 182, 18], [255, 255, 255]), popup)).toBe(0);
	});

	test('ignores transparent pixels, and reports none for a crest with no ink', () => {
		expect(deadInkFraction(pixels([8, 8, 12], [255, 255, 255, 0]), popup)).toBe(1);
		expect(deadInkFraction(new Uint8ClampedArray(), popup)).toBe(0);
	});
});

describe('crestInkReads', () => {
	test('wants a crest to stand out and to still be there', () => {
		const rockiesPurple = hexLuminance('#260253');
		expect(crestInkReads(pixels([8, 8, 12], [8, 8, 12], [8, 8, 12], [255, 255, 255]), rockiesPurple)).toBe(false);
		expect(crestInkReads(pixels([8, 8, 12], [255, 255, 255]), rockiesPurple)).toBe(true);
		expect(crestInkReads(pixels([80, 120, 185], [90, 130, 190]), hexLuminance('#01265a'))).toBe(false);
	});
});

describe('crestInkVanishes', () => {
	const pennStateNavy = hexLuminance('#061440');
	const burntOrange = hexLuminance('#af5c37');

	test('calls a crest gone only when the whole of it matches the field', () => {
		expect(crestInkVanishes(pixels(...times(10, [191, 87, 0])), burntOrange)).toBe(true);
	});

	test('keeps a crest whose detail still reads, however much of it has gone', () => {
		const shield = pixels(...times(6, [0, 0, 64]), ...times(3, [224, 224, 224]));
		expect(crestInkReads(shield, pennStateNavy)).toBe(false);
		expect(crestInkVanishes(shield, pennStateNavy)).toBe(false);
	});

	test('keeps a crest drawn in a quieter shade that has not gone', () => {
		expect(crestInkVanishes(pixels(...times(10, [80, 120, 185])), hexLuminance('#01265a'))).toBe(false);
	});
});

describe('a crest whose colour lives in a thin stroke', () => {
	const guideBar = hexLuminance('#21262d');
	const rockiesPurple = hexLuminance('#260253');

	test('calls ink absent only where it really is', () => {
		expect(deadInkFraction(pixels([1, 1, 2]), guideBar)).toBe(0);
		expect(deadInkFraction(pixels([1, 1, 2]), rockiesPurple)).toBe(1);
	});

	test('keeps the colours of a mark carried by a thin bright stroke', () => {
		const marlinsOnBar = pixels(
			...times(5, [0, 163, 224]),
			...times(41, [1, 1, 2]),
			...times(18, [0, 41, 57]),
			...times(36, [0, 88, 120]),
		);
		expect(strongInkFraction(marlinsOnBar, guideBar)).toBeCloseTo(0.05, 5);
		expect(deadInkFraction(marlinsOnBar, guideBar)).toBeCloseTo(0.18, 5);
		expect(crestInkReads(marlinsOnBar, guideBar)).toBe(true);
	});

	test('gives up a letterform with holes in it', () => {
		const rockiesOnPurple = pixels(
			...times(29, [255, 255, 255]),
			...times(60, [1, 1, 2]),
			...times(11, [120, 90, 160]),
		);
		expect(strongInkFraction(rockiesOnPurple, rockiesPurple)).toBeCloseTo(0.29, 5);
		expect(deadInkFraction(rockiesOnPurple, rockiesPurple)).toBeCloseTo(0.6, 5);
		expect(crestInkReads(rockiesOnPurple, rockiesPurple)).toBe(false);
	});

	test('keeps a mark that is merely half gone', () => {
		const metsOnBar = pixels(
			...times(15, [255, 89, 16]),
			...times(55, [0, 41, 57]),
			...times(30, [0, 88, 120]),
		);
		expect(deadInkFraction(metsOnBar, guideBar)).toBeCloseTo(0.55, 5);
		expect(crestInkReads(metsOnBar, guideBar)).toBe(true);
	});

	test('still gives up a crest that has mostly gone', () => {
		const panthersOnPopup = pixels(
			...times(6, [0, 133, 202]),
			...times(70, [16, 16, 16]),
			...times(24, [16, 80, 110]),
		);
		expect(strongInkFraction(panthersOnPopup, popup)).toBeCloseTo(0.06, 5);
		expect(deadInkFraction(panthersOnPopup, popup)).toBeCloseTo(0.7, 5);
		expect(crestInkReads(panthersOnPopup, popup)).toBe(false);
	});

	test('gives up a crest whose only bright pixel is a catchlight', () => {
		const grizzliesOnBar = pixels(
			...times(1, [180, 190, 205]),
			...times(150, [12, 20, 40]),
			...times(149, [70, 90, 130]),
		);
		expect(strongInkFraction(grizzliesOnBar, guideBar)).toBeCloseTo(0.0033, 4);
		expect(crestInkReads(grizzliesOnBar, guideBar)).toBe(false);
	});

	test('cannot be had by lowering the floor instead', () => {
		expect(strongInkFraction(pixels([223, 70, 1]), guideBar)).toBe(0);
		expect(strongInkFraction(pixels([100, 140, 200]), rangersBackdrop)).toBe(0);
	});
});

describe('the floor is capped at what the surface can deliver', () => {
	const marlinsBlue = hexLuminance('#0177a5');

	test('finds the ink a mid-tone backdrop can actually show', () => {
		const navyOnBlue = pixels([12, 35, 64], [12, 35, 64]);
		expect(strongInkFraction(navyOnBlue, marlinsBlue)).toBe(1);
	});

	test('leaves every dark surface exactly where it was', () => {
		const middling = pixels([70, 70, 70], [70, 70, 70]);
		expect(strongInkFraction(middling, popup)).toBe(0);
	});

	test('does not relax a floor a surface was capable of', () => {
		expect(strongInkFraction(pixels([232, 24, 40], [200, 30, 45]), philliesBackdrop)).toBe(0);
	});

	test('finds a team drawn in its own second colour', () => {
		expect(strongInkFraction(pixels([157, 34, 53]), hexLuminance('#b89123'))).toBe(1);
		expect(strongInkFraction(pixels([0, 56, 49]), hexLuminance('#ad8219'))).toBe(1);
	});

	test('still holds the full floor on the darkest surfaces', () => {
		expect(strongInkFraction(pixels([131, 131, 131]), hexLuminance('#21262d'))).toBe(0);
		expect(strongInkFraction(pixels([123, 123, 123]), popup)).toBe(0);
	});
});

describe('pickMonoMark', () => {
	const marks = { white: 'white.png', black: 'black.png' };

	test('takes the white mark on a dark surface', () => {
		for (const background of ['#0d1117', '#21262d', '#0b0f14', '#421012', '#01265a', '#a81320', '#05313b']) {
			expect(pickMonoMark(marks, background)).toBe('white.png');
		}
	});

	test('takes the black mark on a light surface', () => {
		expect(pickMonoMark(marks, '#b88510')).toBe('black.png');
		expect(pickMonoMark(marks, '#ad8219')).toBe('black.png');
		expect(pickMonoMark(marks, '#ffffff')).toBe('black.png');
	});

	test('always finds a mark, whatever the backdrop', () => {
		for (let step = 0; step <= 100; step++) {
			const channel = Math.round((step / 100) * 255).toString(16).padStart(2, '0');
			expect(pickMonoMark(marks, `#${channel}${channel}${channel}`)).toBeDefined();
		}
	});

	test('offers nothing for a team that has no marks', () => {
		expect(pickMonoMark(undefined, '#0d1117')).toBeUndefined();
		expect(pickMonoMark({}, '#0d1117')).toBeUndefined();
	});

	test('will not use the one mark it has if that mark does not read', () => {
		expect(pickMonoMark({ white: 'white.png' }, '#b88510')).toBeUndefined();
		expect(pickMonoMark({ black: 'black.png' }, '#0d1117')).toBeUndefined();
		expect(pickMonoMark({ black: 'black.png' }, '#b88510')).toBe('black.png');
	});

	test('treats a colour it cannot read as black, which is the darkest a surface can be', () => {
		expect(pickMonoMark(marks, 'not-a-color')).toBe('white.png');
	});
});
