import type { LiveScore, PowerScoreSnapshot } from '@arenaswap/core/types';

export const toPowerScoreSnapshot = (score: LiveScore, timestamp: number): PowerScoreSnapshot => ({
	gameId: score.gameId,
	timestamp,
	total: score.total,
	closeness: score.closeness,
	lateGame: score.lateGame,
	momentum: score.momentum,
	leadChanges: score.leadChanges,
	comeback: score.comeback,
	...(score.winProbabilityVariance !== undefined ? { winProbabilityVariance: score.winProbabilityVariance } : {}),
	signalsSubtotal: score.signalsSubtotal ?? score.total,
	favoriteBonus: score.favoriteBonus ?? 0,
	favoriteTeamCount: score.favoriteTeamCount ?? 0,
	gameBoost: score.gameBoost ?? 0,
	scoringOpportunityBoost: score.scoringOpportunityBoost ?? 0,
	postseasonBoost: score.postseasonBoost ?? 0,
	onBreak: score.onBreak ?? false,
	reason: score.reason,
	...(score.breakdown ? {
		modeId: score.breakdown.modeId,
		...(score.breakdown.modeId === 'classic' ? {} : { signals: Object.fromEntries(score.breakdown.signals.map(signal => [signal.id, signal.points])) }),
		boosts: Object.fromEntries(score.breakdown.boosts.filter(boost => boost.points > 0).map(boost => [boost.id, boost.points])),
		reasons: score.breakdown.reasons,
	} : {}),
});
