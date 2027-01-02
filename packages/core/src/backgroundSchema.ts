import * as z from 'zod/mini';
// Quirk: zod/mini names the `.default()` equivalent `_default`, `default` being a reserved word.
import { _default as withDefault } from 'zod/mini';
import {
	isGameArray,
	isLeagueLogoMap,
	normalizeGameBoosts,
	normalizeLeagueLastGoodAt,
	normalizeMissingTabs,
	normalizePowerScoreHistory,
	normalizeScoreHistory,
	normalizeScores,
	normalizeStuckSince,
} from './typeGuards';
import { normalizeCatchUp } from './catchUp';
import { noHiddenResults, normalizeHiddenResults } from './hiddenResults';
import type { PlayBreakSport } from './playBreaks';
import type { BackgroundState, LeagueId } from './types';

const defaultState = (): BackgroundState => ({
	games: [],
	scores: [],
	leagueLogos: {},
	scoreHistory: {},
	powerScoreHistory: {},
	gameBoosts: {},
	onStandbyStream: false,
	standbyStreamTabId: null,
	slateShedLeagues: [],
	leagueLastGoodAt: {},
	stuckSince: {},
	heldSwitch: null,
	missingTabs: [],
	catchUp: null,
	hiddenResults: noHiddenResults,
});

// Quirk: zod/mini has no method chain, so a defaulted-then-normalized field is a pipe rather than
// `.default().transform()`.
const normalized = <T>(fallback: unknown, normalize: (value: unknown) => T) =>
	z.pipe(withDefault(z.unknown(), fallback), z.transform(normalize));

const playBreakSports: readonly PlayBreakSport[] = ['baseball', 'football', 'basketball', 'hockey'];

const normalizeHeldSwitch = (value: unknown): BackgroundState['heldSwitch'] => {
	const held = value as { gameId?: unknown; sport?: unknown } | null;
	if (typeof held?.gameId !== 'string' || !playBreakSports.includes(held.sport as PlayBreakSport)) return null;
	return { gameId: held.gameId, sport: held.sport as PlayBreakSport };
};

export const BackgroundStateSchema = z.catch(z.object({
	games:              normalized([], v => isGameArray(v) ? v : []),
	scores:             normalized([], normalizeScores),
	leagueLogos:        normalized({}, v => isLeagueLogoMap(v) ? v : {}),
	scoreHistory:       normalized({}, normalizeScoreHistory),
	powerScoreHistory:  normalized({}, normalizePowerScoreHistory),
	gameBoosts:         normalized({}, normalizeGameBoosts),
	onStandbyStream:    normalized(false, v => v === true),
	standbyStreamTabId: normalized(null, v => typeof v === 'number' ? v : null),
	slateShedLeagues:   normalized([], v => Array.isArray(v) ? v.filter((id): id is LeagueId => typeof id === 'string') : []),
	leagueLastGoodAt:   normalized({}, normalizeLeagueLastGoodAt),
	stuckSince:         normalized({}, normalizeStuckSince),
	heldSwitch:         normalized(null, normalizeHeldSwitch),
	missingTabs:        normalized([], normalizeMissingTabs),
	catchUp:            normalized(null, normalizeCatchUp),
	hiddenResults:      normalized(noHiddenResults, normalizeHiddenResults),
}), defaultState);
