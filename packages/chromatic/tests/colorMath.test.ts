import { blackInkContrast, colorDifference, contrastBetween, hexToLab, hexToRgb, hexLuminance, isHex, labChroma, labDifference, rgbLuminance, rgbToHex, whiteInkContrast } from '../src/colorMath';
import type { Lab } from '../src/colorMath';

describe('the ink shortcuts agree with the general contrast', () => {
	const surfaces = ['#000000', '#0d1117', '#111827', '#0C2340', '#860038', '#C8102E', '#4B9CD3', '#FFB81C', '#f8fafc', '#ffffff'];

	test('white and black ink measure the same as the general contrast against white and black', () => {
		const disagreements: string[] = [];
		for (const surface of surfaces) {
			const backdrop = hexLuminance(surface);
			if (Math.abs(whiteInkContrast(backdrop) - contrastBetween(hexLuminance('#ffffff'), backdrop)) > 1e-10) disagreements.push(`white ink on ${surface}`);
			if (Math.abs(blackInkContrast(backdrop) - contrastBetween(hexLuminance('#000000'), backdrop)) > 1e-10) disagreements.push(`black ink on ${surface}`);
		}
		expect(disagreements).toEqual([]);
	});
});

describe('hexToRgb and rgbToHex', () => {
	test('clamps a channel driven out of range and rounds a fractional one', () => {
		expect(rgbToHex(300, -20, 255.4)).toBe('#ff00ff');
		expect(rgbToHex(0.6, 1.4, 2.5)).toBe('#010103');
	});

	test('carries every byte through every channel, leading zeros and all', () => {
		for (let value = 0; value < 256; value++) {
			const byte = value.toString(16).padStart(2, '0');
			expect(rgbToHex(value, 0, 0)).toBe(`#${byte}0000`);
			expect(rgbToHex(0, value, 0)).toBe(`#00${byte}00`);
			expect(rgbToHex(0, 0, value)).toBe(`#0000${byte}`);
			expect(hexToRgb(rgbToHex(value, 255 - value, value ^ 0x5a))).toEqual({ red: value, green: 255 - value, blue: value ^ 0x5a });
		}
	});
});

describe('isHex', () => {
	test('takes six-digit colours in either case and refuses everything else', () => {
		expect(isHex('#0C2340')).toBe(true);
		expect(isHex('#0c2340')).toBe(true);
		const accepted = ['0C2340', '#0C234', '#0C23400', '#abc', 'rgb(1,2,3)', 'red', '', null, undefined].filter((value) => isHex(value));
		expect(accepted).toEqual([]);
	});
});

describe('rgbLuminance', () => {
	test('weights the three primaries the way sRGB does', () => {
		expect(rgbLuminance(255, 0, 0)).toBeCloseTo(0.2126, 10);
		expect(rgbLuminance(0, 255, 0)).toBeCloseTo(0.7152, 10);
		expect(rgbLuminance(0, 0, 255)).toBeCloseTo(0.0722, 10);
	});
});

describe('labDifference', () => {
	const pairs: [Lab, Lab, number][] = [
		[{ lightness: 50, a: 2.6772, b: -79.7751 }, { lightness: 50, a: 0, b: -82.7485 }, 2.0425],
		[{ lightness: 50, a: 2.4900, b: -0.0010 }, { lightness: 50, a: -2.4900, b: 0.0009 }, 7.1792],
		[{ lightness: 50, a: 2.4900, b: -0.0010 }, { lightness: 50, a: -2.4900, b: 0.0011 }, 7.2195],
		[{ lightness: 50, a: -0.0010, b: 2.4900 }, { lightness: 50, a: 0.0009, b: -2.4900 }, 4.8045],
		[{ lightness: 50, a: 0, b: 0 }, { lightness: 50, a: -1, b: 2 }, 2.3669],
		[{ lightness: 50, a: 2.5, b: 0 }, { lightness: 73, a: 25, b: -18 }, 27.1492],
		[{ lightness: 2.0776, a: 0.0795, b: -1.1350 }, { lightness: 0.9033, a: -0.0636, b: -0.5514 }, 0.9082],
	];

	test.each(pairs)('matches the published value for pair %#', (one, two, expected) => {
		expect(labDifference(one, two)).toBeCloseTo(expected, 4);
	});

	test('is symmetric', () => {
		for (const [one, two] of pairs) expect(labDifference(two, one)).toBeCloseTo(labDifference(one, two), 10);
	});
});

describe('colorDifference', () => {
	test('is zero for self, infinite for a malformed colour, and ranks two navies closer than a red and a maroon', () => {
		expect(colorDifference('#1D428A', '#1D428A')).toBe(0);
		expect(colorDifference('navy', '#1D428A')).toBe(Number.POSITIVE_INFINITY);
		expect(colorDifference('#0D2B56', '#132448')).toBeLessThan(colorDifference('#E31937', '#5A1414'));
	});
});

describe('hexToLab', () => {
	test('puts white at the top of the lightness scale, black at the bottom, and gives a grey no chroma', () => {
		expect(hexToLab('#FFFFFF')!.lightness).toBeCloseTo(100, 2);
		expect(hexToLab('#000000')!.lightness).toBeCloseTo(0, 5);
		expect(labChroma(hexToLab('#808080')!)).toBeLessThan(0.01);
	});
});
