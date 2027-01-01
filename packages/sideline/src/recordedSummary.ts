const recordedSummaryBlocks = ['winprobability', 'pickcenter', 'boxscore', 'predictor', 'header', 'injuries'] as const;

export const recordedSummaryOf = (summary: unknown): Record<string, unknown> => {
	const blocks = (summary ?? {}) as Record<string, unknown>;
	return Object.fromEntries(recordedSummaryBlocks.map(block => [block, blocks[block]]));
};
