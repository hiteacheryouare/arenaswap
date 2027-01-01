import { wholeGamePowerScore } from '@arenaswap/core';
import type { PowerScoreSample } from '@arenaswap/core';
import type { Game, PowerScoreSnapshot } from '@arenaswap/core/types';

export const finalScoresKey = 'arenaswap.finalScores';

export const finalScoreRetentionMs = 15 * 24 * 60 * 60 * 1000;

const lateStartMs = 45 * 60_000;
const missedEndingMs = 10 * 60_000;
const mostMisses = 3;
const missRetryMs = 15 * 60_000;

export interface finalScoreRecord {
	at: number;
	seen?: boolean;
	total?: number;
	misses?: number;
}

type finalScoreRecords = Record<string, finalScoreRecord>;

const readRecords = (stored: unknown): finalScoreRecords => {
	if (typeof stored !== 'object' || stored === null) return {};
	return Object.fromEntries(Object.entries(stored as Record<string, Partial<finalScoreRecord> | null>).flatMap(([id, record]) => {
		if (typeof record?.at !== 'number' || !Number.isFinite(record.at)) return [];
		return [[id, {
			at: record.at,
			...(record.seen === true ? { seen: true } : {}),
			...(typeof record.total === 'number' && Number.isFinite(record.total) ? { total: record.total } : {}),
			...(typeof record.misses === 'number' ? { misses: record.misses } : {}),
		}]];
	}));
};

const sawStartAndEnd = (game: Game, samples: readonly PowerScoreSnapshot[], now: number): boolean => {
	const first = samples[0];
	const last = samples.at(-1);
	if (!first || !last || !game.startTime) return false;
	return first.timestamp - new Date(game.startTime).getTime() <= lateStartMs && now - last.timestamp <= missedEndingMs;
};

const hasFinalScore = (game: Game): boolean => game.status === 'post' && game.disruption !== 'postponed' && game.disruption !== 'canceled';

export const createFinalScores = ({ save }: { save: (records: finalScoreRecords) => Promise<unknown> }) => {
	let records: finalScoreRecords = {};

	const write = async (gameId: string, change: Partial<finalScoreRecord>, now: number) => {
		const kept = Object.entries(records).filter(([, record]) => now - record.at <= finalScoreRetentionMs);
		records = { ...Object.fromEntries(kept), [gameId]: { ...records[gameId], ...change, at: now } };
		await save(records);
	};

	return {
		restore: (stored: unknown) => { records = readRecords(stored); },
		isHidden: (game: Game): boolean => hasFinalScore(game) && records[game.id]?.seen !== true,
		markSeen: async (gameId: string, now: number) => {
			if (records[gameId]?.seen) return;
			await write(gameId, { seen: true }, now);
		},
		rate: async (game: Game, samples: readonly PowerScoreSnapshot[], now: number) => {
			if (!hasFinalScore(game) || game.disruption || records[game.id]?.total !== undefined || !sawStartAndEnd(game, samples, now)) return;
			const total = wholeGamePowerScore(samples);
			if (total !== null) await write(game.id, { total }, now);
		},
		needsRating: (game: Game, now: number): boolean => {
			const { total, misses = 0, at = 0 } = records[game.id] ?? {};
			return hasFinalScore(game) && !game.disruption && total === undefined && misses < mostMisses && (misses === 0 || now - at >= missRetryMs);
		},
		rateRebuilt: async (gameId: string, samples: readonly PowerScoreSample[], now: number) => {
			const total = wholeGamePowerScore(samples);
			await write(gameId, total === null ? { misses: (records[gameId]?.misses ?? 0) + 1 } : { total }, now);
		},
		withRating: (game: Game): Game => {
			const total = game.status === 'post' ? records[game.id]?.total : undefined;
			return total === undefined ? game : { ...game, wholeGameScore: total };
		},
	};
};
