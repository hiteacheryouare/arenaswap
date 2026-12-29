import { normalizePowerScoreResult } from 'powerscore';
import { isLeagueId } from './constants';
import type { ChannelPrefs, Game, LeagueLastGoodAt, LeagueLogoMap, LiveScore, MissingTab, PowerScoreHistoryMap, PowerScoreResult, PowerScoreSnapshot, ReasonFragment, ScoreBreakdown, ScoreHistoryMap, ScoreSnapshot } from './types';

export const isObjectRecord = (value: unknown): value is Record<string, unknown> => (
	typeof value === 'object' && value !== null
);

export const isPlainRecord = (value: unknown): value is Record<string, unknown> => (
	typeof value === 'object' && value !== null && !Array.isArray(value)
);

export const isFiniteNumber = (value: unknown): value is number => (
	typeof value === 'number' && Number.isFinite(value)
);

export const isScoreSnapshotLike = (value: unknown): value is ScoreSnapshot => (
	isObjectRecord(value)
	&& typeof value.gameId === 'string'
	&& isFiniteNumber(value.timestamp)
	&& isFiniteNumber(value.homeScore)
	&& isFiniteNumber(value.awayScore)
);

const isNumberRecord = (value: unknown): value is Record<string, number> => (
	isObjectRecord(value) && Object.values(value).every(isFiniteNumber)
);

const isReasonFragment = (value: unknown): value is ReasonFragment => (
	isObjectRecord(value) && typeof value.key === 'string'
	&& (value.params === undefined || (isObjectRecord(value.params) && Object.values(value.params).every(param => typeof param === 'string' || isFiniteNumber(param))))
);

export const isPowerScoreSnapshotLike = (value: unknown): value is PowerScoreSnapshot => (
	isObjectRecord(value)
	&& typeof value.gameId === 'string'
	&& isFiniteNumber(value.timestamp)
	&& isFiniteNumber(value.total)
	&& isFiniteNumber(value.closeness)
	&& isFiniteNumber(value.lateGame)
	&& isFiniteNumber(value.momentum)
	&& isFiniteNumber(value.leadChanges)
	&& isFiniteNumber(value.comeback)
	&& isFiniteNumber(value.signalsSubtotal)
	&& isFiniteNumber(value.favoriteBonus)
	&& isFiniteNumber(value.favoriteTeamCount)
	&& typeof value.reason === 'string'
	&& (value.gameBoost === undefined || isFiniteNumber(value.gameBoost))
	&& (value.scoringOpportunityBoost === undefined || isFiniteNumber(value.scoringOpportunityBoost))
	&& (value.postseasonBoost === undefined || isFiniteNumber(value.postseasonBoost))
	&& (value.onBreak === undefined || typeof value.onBreak === 'boolean')
	&& (value.breakPenalty === undefined || isFiniteNumber(value.breakPenalty))
	&& (value.winProbabilityVariance === undefined || isFiniteNumber(value.winProbabilityVariance))
	&& (value.modeId === undefined || typeof value.modeId === 'string')
	&& (value.signals === undefined || isNumberRecord(value.signals))
	&& (value.boosts === undefined || isNumberRecord(value.boosts))
	&& (value.reasons === undefined || (Array.isArray(value.reasons) && value.reasons.every(isReasonFragment)))
);

const isScoredItem = (value: unknown): value is { id: string; points: number; ceiling?: unknown } => (
	isObjectRecord(value) && typeof value.id === 'string' && isFiniteNumber(value.points)
	&& (value.details === undefined || Array.isArray(value.details))
);

const isBlendResult = (value: unknown): value is ScoreBreakdown['blend'] => (
	isObjectRecord(value)
	&& (value.kind === 'floor' || value.kind === 'mix' || value.kind === 'boost')
	&& isFiniteNumber(value.weight) && isFiniteNumber(value.ownTotal) && isFiniteNumber(value.classicTotal)
	&& (value.floorApplied === undefined || typeof value.floorApplied === 'boolean')
);

const isRivalryResult = (value: unknown): value is NonNullable<ScoreBreakdown['rivalry']> => (
	isObjectRecord(value)
	&& (value.kind === 'beatdown' || value.kind === 'winning' || value.kind === 'ordinary')
	&& (value.side === undefined || value.side === 'home' || value.side === 'away')
	&& (value.blownLead === undefined || typeof value.blownLead === 'boolean')
	&& isFiniteNumber(value.before) && isFiniteNumber(value.after)
);

const normalizeBreakdown = (value: unknown): ScoreBreakdown | undefined => {
	if (!isObjectRecord(value) || typeof value.modeId !== 'string') return undefined;
	const { signals, boosts, reasons } = value;
	if (!Array.isArray(signals) || !signals.every(signal => isScoredItem(signal) && isFiniteNumber(signal.ceiling))) return undefined;
	if (!Array.isArray(boosts) || !boosts.every(isScoredItem)) return undefined;
	if (!Array.isArray(reasons) || !reasons.every(isReasonFragment)) return undefined;
	return {
		modeId: value.modeId,
		signals: signals as ScoreBreakdown['signals'],
		boosts: boosts as ScoreBreakdown['boosts'],
		reasons: reasons as ReasonFragment[],
		frozen: value.frozen === true,
		scaledSubtotal: isFiniteNumber(value.scaledSubtotal) ? value.scaledSubtotal : 0,
		signalCeiling: isFiniteNumber(value.signalCeiling) ? value.signalCeiling : 0,
		...(isFiniteNumber(value.classicTotal) ? { classicTotal: value.classicTotal } : {}),
		...(isBlendResult(value.blend) ? { blend: value.blend } : {}),
		...(isRivalryResult(value.rivalry) ? { rivalry: value.rivalry } : {}),
	};
};

export const normalizeGameBoosts = (value: unknown): Record<string, number> => {
	if (!isObjectRecord(value)) return {};
	const result: Record<string, number> = {};
	for (const [k, v] of Object.entries(value)) {
		if (isFiniteNumber(v) && v > 0) result[k] = v;
	}
	return result;
};

export const normalizeLeagueLastGoodAt = (value: unknown): LeagueLastGoodAt => {
	if (!isObjectRecord(value)) return {};
	const result: LeagueLastGoodAt = {};
	for (const [league, at] of Object.entries(value)) {
		if (isLeagueId(league) && isFiniteNumber(at)) result[league] = at;
	}
	return result;
};

export const normalizeStuckSince = (value: unknown): Record<string, number> => {
	if (!isObjectRecord(value)) return {};
	return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, number] => isFiniteNumber(entry[1])));
};

const readStringList = (value: unknown): string[] => (
	Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : []
);

export const channelPrefsOf = ({ channelPicks, channelStopAt }: ChannelPrefs): ChannelPrefs => ({
	...(channelPicks?.length ? { channelPicks } : {}),
	...(channelStopAt === undefined ? {} : { channelStopAt }),
});

export const normalizeMissingTabs = (value: unknown): MissingTab[] => {
	if (!Array.isArray(value)) return [];
	return value.flatMap((entry): MissingTab[] => {
		if (!isObjectRecord(entry) || typeof entry.url !== 'string' || entry.url === '') return [];
		if (typeof entry.gameId !== 'string') return [{ url: entry.url }];
		const prefs = channelPrefsOf({
			channelPicks: readStringList(entry.channelPicks),
			channelStopAt: isFiniteNumber(entry.channelStopAt) ? entry.channelStopAt : undefined,
		});
		return [{ url: entry.url, gameId: entry.gameId, ...prefs }];
	});
};

export const isGameArray = (value: unknown): value is Game[] => Array.isArray(value);

export const isLeagueLogoMap = (value: unknown): value is LeagueLogoMap => isObjectRecord(value);

const isPowerScoreLike = (value: unknown): value is Partial<PowerScoreResult> & Pick<PowerScoreResult, 'gameId'> => (
	isObjectRecord(value) && typeof value.gameId === 'string'
);

export const normalizeScores = (value: unknown): LiveScore[] => {
	if (!Array.isArray(value)) return [];
	return value
		.filter(isPowerScoreLike)
		.map(score => {
			const breakdown = normalizeBreakdown((score as { breakdown?: unknown }).breakdown);
			const normalized = normalizePowerScoreResult(score, { allowTotalOverflow: true });
			const { totalWithoutFavorite } = score as { totalWithoutFavorite?: unknown };
			return {
				...normalized,
				...(breakdown ? { breakdown } : {}),
				...(isFiniteNumber(totalWithoutFavorite) ? { totalWithoutFavorite } : {}),
			};
		});
};

export const normalizeScoreHistory = (value: unknown): ScoreHistoryMap => {
	if (!isObjectRecord(value)) return {};
	return Object.entries(value).reduce<ScoreHistoryMap>((acc, [gameId, snapshots]) => {
		if (!Array.isArray(snapshots)) return acc;
		acc[gameId] = snapshots.filter(isScoreSnapshotLike);
		return acc;
	}, {});
};

export const normalizePowerScoreHistory = (value: unknown): PowerScoreHistoryMap => {
	if (!isObjectRecord(value)) return {};
	return Object.entries(value).reduce<PowerScoreHistoryMap>((acc, [gameId, snapshots]) => {
		if (!Array.isArray(snapshots)) return acc;
		acc[gameId] = snapshots.filter(isPowerScoreSnapshotLike);
		return acc;
	}, {});
};
