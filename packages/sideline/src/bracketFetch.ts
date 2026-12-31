import { leagueConfigMap } from '@arenaswap/core';
import type { LeagueId } from '@arenaswap/core';
import type { Bracket, BracketGame, BracketKind } from './bracket';
import { bracketKindOf } from './bracketKind';
import { proBracket } from './bracketPro';
import type { ProKind } from './bracketPro';
import type { BracketLink } from './bracketSchemas';
import { parseBracketLink, parseBracketRows, parseStandingsConferences } from './bracketSchemas';
import { cfpBracket, cfpPlaceholderIds, ncaaBracket, ncaaLinkIds } from './bracketTournament';
import { coreApiBase, espnBase, standingsUrl } from './endpoints';
import { settledInPool, takeRequestSlot } from './requestPool';
import { fetchSharedJson } from './summaryFetch';

const leagueOf = (kind: BracketKind): LeagueId => (kind === 'cfp' ? 'ncaaf' : kind);

// Quirk: The football and college seasons are named for the year they start in, and their
// playoffs finish in the next calendar year. The other pro leagues name theirs for the year they end.
export const bracketSeasonYear = (kind: BracketKind, startTime: string | undefined): number => {
	const parsed = new Date(startTime ?? Number.NaN);
	const date = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
	const year = date.getUTCFullYear();
	const startsInAutumn = kind === 'cfp' || kind === 'nfl';
	return startsInAutumn && date.getUTCMonth() < 7 ? year - 1 : year;
};

const scoreboardLimit = 500;

// Quirk: A date range answers 400, a whole year answers the regular season, and a month answers
// the regular season too, so each month the playoffs touch is fetched and filtered by season type.
const scoreboardDates = (kind: BracketKind, season: number): string[] => {
	if (kind === 'cfp') return [`${season}`];
	if (kind === 'ncaab' || kind === 'ncaaw') return [`${season}03`, `${season}04`];
	if (kind === 'nfl') return [`${season + 1}01`, `${season + 1}02`];
	if (kind === 'mlb') return [`${season}0928`, `${season}0929`, `${season}0930`, `${season}10`, `${season}11`];
	return [`${season}04`, `${season}05`, `${season}06`];
};

const collegeGroups: Partial<Record<BracketKind, string>> = { cfp: '80', ncaab: '100', ncaaw: '100' };

const scoreboardUrls = (kind: BracketKind, season: number): string[] => {
	const path = leagueConfigMap[leagueOf(kind)].espnPath;
	const groups = collegeGroups[kind];
	return scoreboardDates(kind, season).map(dates => (
		`${espnBase}/${path}/scoreboard?dates=${dates}&seasontype=3&limit=${scoreboardLimit}${groups ? `&groups=${groups}` : ''}`
	));
};

const getJson = async (url: string): Promise<unknown> => {
	await takeRequestSlot();
	return fetchSharedJson(url);
};

const allOrThrow = async (urls: string[]): Promise<unknown[]> => {
	const settled = await settledInPool(urls, getJson);
	return settled.map(result => {
		if (result.status === 'rejected') throw result.reason;
		return result.value;
	});
};

const coreEventUrl = (espnPath: string, id: string): string => {
	const [sport, league] = espnPath.split('/');
	return `${coreApiBase}/${sport}/leagues/${league}/events/${id}/competitions/${id}`;
};

const eventLinks = async (espnPath: string, ids: string[]): Promise<Map<string, BracketLink>> => {
	const settled = await settledInPool(ids, id => getJson(coreEventUrl(espnPath, id)));
	const links = new Map<string, BracketLink>();
	settled.forEach((result, i) => {
		const link = result.status === 'fulfilled' ? parseBracketLink(result.value) : undefined;
		if (link) links.set(ids[i] as string, link);
	});
	return links;
};

const hasGames = (bracket: Bracket): boolean => (
	bracket.sections.some(section => section.rounds.some(round => round.matchups.some(matchup => matchup.gameIds.length > 0)))
);

const isLive = (bracket: Bracket): boolean => (
	bracket.sections.some(section => section.rounds.some(round => round.matchups.some(matchup => matchup.status === 'in')))
);

const buildBracket = async (kind: BracketKind, season: number): Promise<Bracket | null> => {
	const isPro = kind === 'nfl' || kind === 'nba' || kind === 'nhl' || kind === 'mlb';
	const standingsRequest = isPro
		? getJson(`${standingsUrl(leagueConfigMap[leagueOf(kind)].espnPath)}&season=${season}`)
		: Promise.resolve(undefined);
	const [boards, standings] = await Promise.all([allOrThrow(scoreboardUrls(kind, season)), standingsRequest]);
	const seen = new Set<string>();
	const rows = boards.flatMap(parseBracketRows).filter(row => !seen.has(row.id) && seen.add(row.id));

	let bracket: Bracket;
	if (kind === 'cfp') {
		const links = await eventLinks(leagueConfigMap.ncaaf.espnPath, cfpPlaceholderIds(rows));
		bracket = cfpBracket(rows, new Map([...links].flatMap(([id, link]) => (link.location === undefined ? [] : [[id, link.location] as [string, number]]))));
	} else if (kind === 'ncaab' || kind === 'ncaaw') bracket = ncaaBracket(kind, rows, await eventLinks(leagueConfigMap[kind].espnPath, ncaaLinkIds(rows)));
	else bracket = proBracket(kind as ProKind, rows, parseStandingsConferences(standings));
	return hasGames(bracket) ? bracket : null;
};

const liveFreshMs = 60_000;
const settledFreshMs = 5 * 60_000;

interface CachedBracket {
	at: number;
	freshMs: number;
	bracket: Promise<Bracket | null>;
}

const cache = new Map<string, CachedBracket>();

export const clearBracketCache = (): void => {
	cache.clear();
};

const withSignal = <T>(promise: Promise<T>, signal: AbortSignal | undefined): Promise<T> => {
	if (!signal) return promise;
	return new Promise<T>((resolve, reject) => {
		if (signal.aborted) {
			reject(signal.reason);
			return;
		}
		const abort = () => reject(signal.reason);
		signal.addEventListener('abort', abort, { once: true });
		promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
	});
};

export const fetchBracket = async (game: BracketGame, init: { signal?: AbortSignal } = {}): Promise<Bracket | null> => {
	const kind = bracketKindOf(game);
	if (!kind) return null;
	const season = bracketSeasonYear(kind, game.startTime);
	const key = `${kind}:${season}`;
	const cached = cache.get(key);
	if (cached && Date.now() - cached.at < cached.freshMs) return withSignal(cached.bracket, init.signal);

	const entry: CachedBracket = { at: Date.now(), freshMs: liveFreshMs, bracket: buildBracket(kind, season) };
	cache.set(key, entry);
	entry.bracket.then(
		bracket => {
			if (!bracket) {
				if (cache.get(key) === entry) cache.delete(key);
				return;
			}
			entry.at = Date.now();
			entry.freshMs = isLive(bracket) ? liveFreshMs : settledFreshMs;
		},
		() => {
			if (cache.get(key) === entry) cache.delete(key);
		},
	);
	return withSignal(entry.bracket, init.signal);
};
