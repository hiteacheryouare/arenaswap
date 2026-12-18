import { ringPath } from '../src/components/wordmarkPose';
import { chevronFrom, chevronTo, headFrom, headTo, ringPoints } from '../src/components/wordmarkShapes';

const pointsOf = (d: string): [number, number][] => {
	expect(d.endsWith('Z')).toBe(true);
	return d.slice(0, -1).split(/[ML]/).filter(Boolean).map(pair => {
		const [x, y] = pair.split(',').map(Number);
		return [x!, y!];
	});
};

const roundingStep = 0.05 + 1e-9;
const expectWithinRounding = (actual: number, expected: number): void => {
	expect(Math.abs(actual - expected)).toBeLessThanOrEqual(roundingStep);
};

const rings: [string, number[], number[]][] = [
	['the chevron', chevronFrom, chevronTo],
	['the arrowhead', headFrom, headTo],
];

describe.each(rings)('%s', (_label, from, to) => {
	test('is a matched pair drawing one closed contour, one vertex per stored point, with a real number in every coordinate at every point in the run', () => {
		expect(from).toHaveLength(ringPoints * 2);
		expect(to).toHaveLength(ringPoints * 2);
		for (const k of [0, 0.5, 1]) {
			const d = ringPath(from, to, k);
			expect(pointsOf(d)).toHaveLength(ringPoints);
			expect(d.indexOf('M')).toBe(0);
			expect(d.slice(1).includes('M')).toBe(false);
		}
		for (let step = 0; step <= 20; step++) {
			const d = ringPath(from, to, step / 20);
			expect(d).not.toMatch(/NaN|undefined|Infinity/);
			for (const [x, y] of pointsOf(d)) {
				expect(Number.isFinite(x)).toBe(true);
				expect(Number.isFinite(y)).toBe(true);
			}
		}
	});

	test('rests on the wordmark outline at 0 and the icon outline at 1, and walks each vertex straight between them', () => {
		const atRest = pointsOf(ringPath(from, to, 0));
		const collapsed = pointsOf(ringPath(from, to, 1));
		const half = pointsOf(ringPath(from, to, 0.5));
		for (let index = 0; index < ringPoints; index++) {
			expectWithinRounding(atRest[index]![0], from[index * 2]!);
			expectWithinRounding(atRest[index]![1], from[index * 2 + 1]!);
			expectWithinRounding(collapsed[index]![0], to[index * 2]!);
			expectWithinRounding(collapsed[index]![1], to[index * 2 + 1]!);
			expectWithinRounding(half[index]![0], (from[index * 2]! + to[index * 2]!) / 2);
			expectWithinRounding(half[index]![1], (from[index * 2 + 1]! + to[index * 2 + 1]!) / 2);
		}
	});
});
