import planFlight, { angularPath, crossing, marginRun, openBands, type flightArea, type flightPoint } from '../entrypoints/multiview/multiviewFlights';

const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const page: flightArea = { x: 0, y: 0, width: 1440, height: 900 };
const twoBoxes: flightArea = { x: 0, y: 228, width: 1440, height: 444 };
const fourBoxes: flightArea = { x: 0, y: 85, width: 1440, height: 730 };
const fiveBoxes: flightArea = { x: 30, y: 0, width: 1380, height: 900 };

const offPage = ({ x, y }: flightPoint) => x < 0 || y < 0 || x > page.width || y > page.height;

const pathEnds = (path: string) => {
	const numbers = path.match(/-?\d+(\.\d+)?/g)!.map(Number);
	return { start: { x: numbers[0], y: numbers[1] }, end: { x: numbers.at(-2)!, y: numbers.at(-1)! } };
};

describe('multiview flights', () => {
	test('the margins two boxes leave are the strips above and below them, a filled grid leaves none, and no boxes leave the whole window open', () => {
		const bands = openBands(page, twoBoxes);
		expect(bands.map(band => band.outer)).toEqual(['top', 'bottom']);
		expect(bands[0].height).toBe(228);
		expect(openBands(page, fiveBoxes)).toEqual([]);
		expect(openBands(page, null).map(band => band.outer)).toEqual(['top', 'bottom', 'left', 'right']);
	});

	test.each([['two', twoBoxes], ['four', fourBoxes]])('every run along the margins %s boxes leave starts and ends out of sight and turns where it can be seen', (_, grid) => {
		const random = seeded(3);
		for (let run = 0; run < 200; run++) {
			for (const band of openBands(page, grid)) {
				const points = marginRun(band, page, random);
				expect(offPage(points[0])).toBe(true);
				expect(offPage(points.at(-1)!)).toBe(true);
				for (const turn of points.slice(1, -1)) {
					expect(turn.x).toBeGreaterThanOrEqual(band.x);
					expect(turn.x).toBeLessThanOrEqual(band.x + band.width);
					expect(turn.y).toBeGreaterThanOrEqual(band.y);
					expect(turn.y).toBeLessThanOrEqual(band.y + band.height);
				}
			}
		}
	});

	test('a crossing enters and leaves through different sides and turns inside the window', () => {
		const random = seeded(11);
		const sideOf = ({ x, y }: flightPoint) => x < 0 ? 'left' : x > page.width ? 'right' : y < 0 ? 'top' : 'bottom';
		for (let run = 0; run < 200; run++) {
			const points = crossing(page, random);
			expect(sideOf(points[0])).not.toBe(sideOf(points.at(-1)!));
			expect(points.length).toBeGreaterThanOrEqual(4);
			for (const turn of points.slice(1, -1)) expect(offPage(turn)).toBe(false);
		}
	});

	test('rounds each turn by the nominal radius, or by half the gap to its neighbours when they are closer', () => {
		const numbersOf = (path: string) => path.match(/-?\d+(\.\d+)?/g)!.map(Number);
		const distance = (a: flightPoint, b: flightPoint) => Math.hypot(a.x - b.x, a.y - b.y);
		const spacious = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }];
		const cramped = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }];

		for (const [points, cut] of [[spacious, 8], [cramped, 5]] as const) {
			const [startX, startY, beforeX, beforeY, controlX, controlY, afterX, afterY, endX, endY] = numbersOf(angularPath(points, 8));
			expect({ x: startX, y: startY }).toEqual(points[0]);
			expect({ x: endX, y: endY }).toEqual(points[2]);
			expect({ x: controlX, y: controlY }).toEqual(points[1]);
			expect(distance({ x: beforeX!, y: beforeY! }, points[1]!)).toBeCloseTo(cut, 6);
			expect(distance({ x: afterX!, y: afterY! }, points[1]!)).toBeCloseTo(cut, 6);
		}
	});

	test('when the boxes fill the window, every flight still comes in and goes out of sight', () => {
		const random = seeded(5);
		for (let id = 0; id < 100; id++) {
			const { start, end } = pathEnds(planFlight(id, page, fiveBoxes, random).path);
			expect(offPage(start)).toBe(true);
			expect(offPage(end)).toBe(true);
		}
	});
});
