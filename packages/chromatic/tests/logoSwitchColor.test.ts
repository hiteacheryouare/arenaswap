import { switchColorFromPixels } from '../src/logoSwitchColor';
import { colorDifference } from '../src/colorMath';

const crest = (...inks: [string, number][]): Uint8ClampedArray => {
	const pixels: number[] = [];
	for (const [hex, count] of inks) {
		const packed = Number.parseInt(hex.slice(1), 16);
		for (let index = 0; index < count; index++) pixels.push((packed >> 16) & 255, (packed >> 8) & 255, packed & 255, 255);
	}
	return new Uint8ClampedArray(pixels);
};

const maryland = '#CE1126';

describe('switchColorFromPixels', () => {
	test('picks the secondary ink out of a crest, black included', () => {
		const gold = switchColorFromPixels(crest([maryland, 600], ['#F8DB3F', 200], ['#000000', 150], ['#FFFFFF', 50]), maryland);
		expect(colorDifference(gold!, '#F8DB3F')).toBeLessThan(2);
		const louisville = switchColorFromPixels(crest(['#C9001F', 500], ['#050403', 300], ['#FDB913', 40], ['#FFFFFF', 160]), '#C9001F');
		expect(colorDifference(louisville!, '#050403')).toBeLessThan(2);
	});

	test('finds no switch colour when there is none to find', () => {
		const pinks: [string, number][] = [['#D84050', 20], ['#E87080', 20], ['#F0A0A8', 20], ['#F8C8CC', 20]];
		expect(switchColorFromPixels(crest(['#C6011F', 700], ['#FFFFFF', 200], ...pinks), '#C6011F')).toBeNull();
		expect(switchColorFromPixels(crest(['#003E7E', 900], ['#FFFFFF', 80], ['#FDB71A', 20]), '#003E7E')).toBeNull();
	});

	test('skips transparent pixels', () => {
		const pixels = crest([maryland, 300], ['#F8DB3F', 100]);
		const transparent = new Uint8ClampedArray(4000).fill(0);
		expect(switchColorFromPixels(new Uint8ClampedArray([...pixels, ...transparent]), maryland)).not.toBeNull();
	});
});
