export type StandbyStreamDecision =
	| 'switchToStandby'
	| 'stayOnStandby'
	| 'resume'
	| 'none';

interface StandbyScore {
	total: number;
	totalWithoutFavorite?: number;
}

export const clearsStandby = (score: StandbyScore, threshold: number): boolean => (
	(score.totalWithoutFavorite ?? score.total) >= threshold
);

export const everyGameBelowStandby = (scores: readonly StandbyScore[], threshold: number): boolean => (
	!scores.some(score => clearsStandby(score, threshold))
);

interface StandbyStreamDecisionParams {
	standbyStreamEnabled: boolean;
	standbyStreamTabId: number | null;
	standbyStreamThreshold: number;
	registeredScores: StandbyScore[];
	onStandbyStream: boolean;
	activeTabIsStandby: boolean;
}

export const usableStandbyTabId = (
	standbyStreamTabId: number | null,
	openTabIds: ReadonlySet<number>,
	registry: readonly { tabId: number }[],
): number | null => (
	standbyStreamTabId !== null
	&& openTabIds.has(standbyStreamTabId)
	&& !registry.some(reg => reg.tabId === standbyStreamTabId)
		? standbyStreamTabId
		: null
);

export const computeStandbyStreamDecision = ({
	standbyStreamEnabled,
	standbyStreamTabId,
	standbyStreamThreshold,
	registeredScores,
	onStandbyStream,
	activeTabIsStandby,
}: StandbyStreamDecisionParams): StandbyStreamDecision => {
	if (!standbyStreamEnabled || standbyStreamTabId === null || registeredScores.length === 0) {
		return 'none';
	}

	if (onStandbyStream && !activeTabIsStandby) return 'resume';

	const allBelowThreshold = everyGameBelowStandby(registeredScores, standbyStreamThreshold);

	if (allBelowThreshold && !onStandbyStream) return 'switchToStandby';
	if (allBelowThreshold && onStandbyStream) return 'stayOnStandby';
	if (!allBelowThreshold && onStandbyStream) return 'resume';

	return 'none';
};
