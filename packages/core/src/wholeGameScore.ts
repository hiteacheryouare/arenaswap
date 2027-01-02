export interface PowerScoreSample {
	timestamp: number;
	total: number;
}

const longestHoldMs = 3 * 60_000;
const finalMomentWeight = 3;
const bestShare = 0.1;
const minCoveredMs = 60 * 60_000;
const minCoveredShare = 0.5;

const sumOf = (values: number[]): number => values.reduce((sum, value) => sum + value, 0);

export const wholeGamePowerScore = (samples: readonly PowerScoreSample[]): number | null => {
	const ordered = samples.toSorted((a, b) => a.timestamp - b.timestamp);
	const first = ordered[0];
	const last = ordered.at(-1);
	if (!first || !last) return null;

	const spanMs = last.timestamp - first.timestamp;
	const stretches = ordered.slice(0, -1).map((sample, index) => {
		const heldMs = Math.min(longestHoldMs, ordered[index + 1]!.timestamp - sample.timestamp);
		const elapsedShare = (sample.timestamp - first.timestamp) / Math.max(1, spanMs);
		return {
			score: Math.min(100, Math.max(0, sample.total)),
			heldMs,
			weight: heldMs * (1 + (finalMomentWeight - 1) * elapsedShare),
		};
	});

	const coveredMs = sumOf(stretches.map(stretch => stretch.heldMs));
	if (coveredMs < minCoveredMs || coveredMs < spanMs * minCoveredShare) return null;

	const bestWeight = sumOf(stretches.map(stretch => stretch.weight)) * bestShare;
	let unfilled = bestWeight;
	let weightedScore = 0;
	for (const { score, weight } of stretches.toSorted((a, b) => b.score - a.score)) {
		const used = Math.min(unfilled, weight);
		weightedScore += used * score;
		unfilled -= used;
		if (unfilled <= 0) break;
	}
	return Math.round(weightedScore / bestWeight);
};
