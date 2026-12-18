import * as z from 'zod/mini';
import { computeFantasyPoints, fantasySportOf } from 'powerscore';
import type { FantasyPlayerState, PregameLine, ScoringContext, Side, TeamStakes, TeamStanding } from 'powerscore';
import { getHistoryWindowMsForGame, isCollegeLeagueId, rosterInGame } from '@arenaswap/core';
import type { BasketballSituation, BasketballTeamSituation, FantasyRosterEntry, FantasyScoringOverrides, Game, LeagueId } from '@arenaswap/core';
import { boxScoreLineId, readFantasyBoxScore } from './fantasyBoxScore';

export type { BasketballSituation, BasketballTeamSituation };

const espnNumber = z.union([z.number(), z.string()]);

const OddsSideSchema = z.object({
	favorite: z.optional(z.boolean()),
	moneyLine: z.optional(z.number()),
});

const SummaryExtrasSchema = z.object({
	pickcenter: z.catch(z.optional(z.array(z.object({
		spread: z.optional(z.number()),
		homeTeamOdds: z.optional(OddsSideSchema),
		awayTeamOdds: z.optional(OddsSideSchema),
		drawOdds: z.optional(z.object({ moneyLine: z.optional(z.number()) })),
	}))), undefined),
	boxscore: z.catch(z.optional(z.object({
		teams: z.optional(z.array(z.object({
			statistics: z.optional(z.array(z.object({ name: z.optional(z.string()), displayValue: z.optional(z.string()) }))),
		}))),
	})), undefined),
});

export const readPregameLine = (summary: unknown): PregameLine | undefined => {
	const parsed = SummaryExtrasSchema.safeParse(summary);
	const line = parsed.success ? parsed.data.pickcenter?.[0] : undefined;
	if (!line) return undefined;
	const homeFavored = line.homeTeamOdds?.favorite === true;
	const awayFavored = line.awayTeamOdds?.favorite === true;
	if (homeFavored === awayFavored) return undefined;
	const favorite: Side = homeFavored ? 'home' : 'away';
	const favoriteOdds = homeFavored ? line.homeTeamOdds : line.awayTeamOdds;
	const underdogOdds = homeFavored ? line.awayTeamOdds : line.homeTeamOdds;
	return {
		favorite,
		...(line.spread !== undefined && line.spread !== 0 ? { spread: Math.abs(line.spread) } : {}),
		...(favoriteOdds?.moneyLine !== undefined && underdogOdds?.moneyLine !== undefined
			? { favoriteMoneyline: favoriteOdds.moneyLine, underdogMoneyline: underdogOdds.moneyLine }
			: {}),
		...(line.drawOdds?.moneyLine !== undefined ? { drawMoneyline: line.drawOdds.moneyLine } : {}),
	};
};

export const readBoxLeadChanges = (summary: unknown): number | undefined => {
	const parsed = SummaryExtrasSchema.safeParse(summary);
	if (!parsed.success) return undefined;
	for (const team of parsed.data.boxscore?.teams ?? []) {
		const stat = team.statistics?.find(entry => entry.name === 'leadChanges');
		const value = Number(stat?.displayValue);
		if (stat && Number.isFinite(value)) return value;
	}
	return undefined;
};

const HockeySituationSchema = z.object({
	powerPlay: z.optional(z.boolean()),
	emptyNet: z.optional(z.boolean()),
});

export const readHockeySituation = (situation: unknown): { powerPlay?: boolean; emptyNet?: boolean } => {
	const parsed = HockeySituationSchema.safeParse(situation);
	return parsed.success ? parsed.data : {};
};

const situationCount = z.catch(z.optional(z.int().check(z.nonnegative())), undefined);

const BasketballSideSchema = z.object({
	timeouts: z.catch(z.optional(z.object({ timeoutsRemainingCurrent: situationCount })), undefined),
	fouls: z.catch(z.optional(z.object({
		teamFoulsCurrent: situationCount,
		foulsToGive: situationCount,
		bonusState: z.catch(z.optional(z.string()), undefined),
	})), undefined),
});

const readBasketballSide = (timeouts: unknown, fouls: unknown): BasketballTeamSituation => {
	const parsed = BasketballSideSchema.safeParse({ timeouts, fouls });
	if (!parsed.success) return {};
	const { timeouts: timeoutBlock, fouls: foulBlock } = parsed.data;
	const bonus = foulBlock?.bonusState === 'BONUS' ? 'bonus' : foulBlock?.bonusState === 'DOUBLE' ? 'double' : undefined;
	return {
		...(timeoutBlock?.timeoutsRemainingCurrent !== undefined ? { timeoutsLeft: timeoutBlock.timeoutsRemainingCurrent } : {}),
		...(bonus ? { bonus } : {}),
		...(foulBlock?.foulsToGive !== undefined ? { foulsToGive: foulBlock.foulsToGive } : {}),
		...(foulBlock?.teamFoulsCurrent !== undefined ? { periodFouls: foulBlock.teamFoulsCurrent } : {}),
	};
};

export const readBasketballSituation = (situation: unknown): BasketballSituation | undefined => {
	if (typeof situation !== 'object' || situation === null) return undefined;
	const raw = situation as Record<string, unknown>;
	const home = readBasketballSide(raw.homeTimeouts, raw.homeFouls);
	const away = readBasketballSide(raw.awayTimeouts, raw.awayFouls);
	if (Object.keys(home).length === 0 && Object.keys(away).length === 0) return undefined;
	return { home, away };
};

const StandingsEntrySchema = z.object({
	team: z.object({ id: espnNumber }),
	note: z.optional(z.object({ description: z.optional(z.string()) })),
	stats: z.optional(z.array(z.object({
		name: z.optional(z.string()),
		value: z.optional(z.number()),
		displayValue: z.optional(z.string()),
	}))),
});

interface StandingsNode {
	name?: string;
	standings?: { entries?: unknown[] };
	children?: StandingsNode[];
}

type StandingsEntry = z.infer<typeof StandingsEntrySchema>;

const statOf = (entry: StandingsEntry, name: string): number | undefined => {
	const stat = entry.stats?.find(s => s.name === name);
	if (typeof stat?.value === 'number' && Number.isFinite(stat.value)) return stat.value;
	const parsed = Number(stat?.displayValue);
	return Number.isFinite(parsed) ? parsed : undefined;
};

const clincherOf = (entry: StandingsEntry): string | undefined => entry.stats?.find(s => s.name === 'clincher')?.displayValue;

const tablesOf = (node: StandingsNode): StandingsEntry[][] => {
	const own = (node.standings?.entries ?? [])
		.map(entry => StandingsEntrySchema.safeParse(entry))
		.filter(result => result.success)
		.map(result => result.data!);
	const children = (node.children ?? []).flatMap(tablesOf);
	return own.length > 0 && children.length === 0 ? [own] : children;
};

const leaguesWithNoRegularSeasonTitle: ReadonlySet<LeagueId> = new Set<LeagueId>(['ligamx']);

const emptyNetConfirmPolls = 2;

const seasonLength: Partial<Record<LeagueId, number>> = {
	mlb: 162, nfl: 17, epl: 38, laliga: 38, seriea: 38, bundesliga: 34, mls: 34, nwsl: 30, ligamx: 17,
};

// Quirk: The NBA, NHL and WNBA standings tables send no magic numbers or playoff odds.
export const hasStandingsRaces = (league: LeagueId): boolean => seasonLength[league] !== undefined;

const inRaceWindow = (league: LeagueId, entry: StandingsEntry): boolean => {
	const length = seasonLength[league];
	const played = statOf(entry, 'gamesPlayed') ?? ((statOf(entry, 'wins') ?? 0) + (statOf(entry, 'losses') ?? 0) + (statOf(entry, 'ties') ?? 0));
	if (!length || !played) return false;
	return length - played <= Math.max(4, Math.ceil(0.15 * length));
};

const lineKind = (above: string | undefined, below: string | undefined): TeamStakes['nearLine'] => {
	const text = `${above ?? ''} ${below ?? ''}`;
	if (/relegat/i.test(text)) return 'relegation';
	if (/champions league/i.test(text)) return 'topQualification';
	return 'other';
};

const soccerStakes = (table: StandingsEntry[], stakes: Map<string, TeamStakes>, league: LeagueId, hasTitleLine: boolean) => {
	const ordered = table.toSorted((a, b) => (statOf(a, 'rank') ?? 99) - (statOf(b, 'rank') ?? 99));
	const mark = (entry: StandingsEntry, kind: TeamStakes['nearLine']) => {
		if (!inRaceWindow(league, entry)) return;
		const id = String(entry.team.id);
		const current = stakes.get(id)?.nearLine;
		const rank = { title: 3, relegation: 3, topQualification: 2, other: 1 } as const;
		if (!current || rank[kind!] > rank[current]) stakes.set(id, { ...stakes.get(id), nearLine: kind });
	};
	for (let i = 0; i < ordered.length - 1; i++) {
		const upper = ordered[i]!;
		const lower = ordered[i + 1]!;
		const isTitleLine = i === 0 && hasTitleLine;
		const crossesZone = upper.note?.description !== lower.note?.description;
		if (!isTitleLine && !crossesZone) continue;
		const kind = isTitleLine ? 'title' : lineKind(upper.note?.description, lower.note?.description);
		const pointsOf = (entry: StandingsEntry) => statOf(entry, 'points') ?? 0;
		for (const entry of ordered.slice(0, i + 1)) if (pointsOf(entry) - pointsOf(lower) <= 3) mark(entry, kind);
		for (const entry of ordered.slice(i + 1)) if (pointsOf(upper) - pointsOf(entry) <= 3) mark(entry, kind);
	}
};

const nflStakes = (tables: StandingsEntry[][], stakes: Map<string, TeamStakes>) => {
	const conference = tables.flat();
	const seventh = conference.find(entry => statOf(entry, 'playoffSeed') === 7);
	const winsOf = (entry: StandingsEntry) => (statOf(entry, 'wins') ?? 0) + 0.5 * (statOf(entry, 'ties') ?? 0);
	for (const entry of conference) {
		const seed = statOf(entry, 'playoffSeed');
		if (!seventh || seed === undefined || seed < 5 || seed > 10 || !inRaceWindow('nfl', entry)) continue;
		if (Math.abs(winsOf(entry) - winsOf(seventh)) <= 1) stakes.set(String(entry.team.id), { inRace: true });
	}
};

export const readStandingsStakes = (standings: unknown, league: LeagueId, sportType: Game['sportType']): Map<string, TeamStakes> => {
	const stakes = new Map<string, TeamStakes>();
	if (typeof standings !== 'object' || standings === null) return stakes;
	const root = standings as StandingsNode;
	if (sportType === 'soccer') {
		const tables = tablesOf(root);
		const hasTitleLine = tables.length === 1 && !leaguesWithNoRegularSeasonTitle.has(league);
		for (const table of tables) soccerStakes(table, stakes, league, hasTitleLine);
		return stakes;
	}
	if (league === 'nfl') {
		for (const conference of root.children ?? []) nflStakes(tablesOf(conference), stakes);
		return stakes;
	}
	for (const entry of tablesOf(root).flat()) {
		const clincher = clincherOf(entry);
		if (clincher === 'e' || clincher === 'z' || !inRaceWindow(league, entry)) continue;
		const division = statOf(entry, 'magicNumberDivision');
		const wildcard = statOf(entry, 'magicNumberWildcard');
		const odds = statOf(entry, 'playoffPercent');
		const canClinch = division === 1 || wildcard === 1;
		const inRace = odds !== undefined && odds >= 10 && odds <= 90;
		if (canClinch || inRace) stakes.set(String(entry.team.id), { ...(canClinch ? { canClinch } : {}), ...(inRace ? { inRace } : {}) });
	}
	return stakes;
};

const tableUpsetLeagues: ReadonlySet<LeagueId> = new Set<LeagueId>(['nba', 'wnba', 'nhl']);

export const fetchesLeagueStandings = (league: LeagueId): boolean => hasStandingsRaces(league) || tableUpsetLeagues.has(league);

const placeStat: Partial<Record<Game['sportType'], string>> = { soccer: 'rank' };
const placedLeagues: Partial<Record<LeagueId, string>> = { nba: 'playoffSeed', wnba: 'playoffSeed' };

const standingOf = (entry: StandingsEntry, league: LeagueId, sportType: Game['sportType'], table: string): TeamStanding | undefined => {
	const wins = statOf(entry, 'wins');
	if (wins === undefined) return undefined;
	const ties = statOf(entry, 'ties') ?? 0;
	const played = statOf(entry, 'gamesPlayed') ?? (wins + (statOf(entry, 'losses') ?? 0) + ties + (statOf(entry, 'otLosses') ?? 0));
	const placeName = placedLeagues[league] ?? placeStat[sportType];
	const place = placeName ? statOf(entry, placeName) : undefined;
	return { wins: wins + ties / 2, played, table, ...(place !== undefined && place > 0 ? { place } : {}) };
};

export const readTeamStandings = (standings: unknown, league: LeagueId, sportType: Game['sportType']): Map<string, TeamStanding> => {
	const teams = new Map<string, TeamStanding>();
	if (typeof standings !== 'object' || standings === null) return teams;
	const root = standings as StandingsNode;
	const groups = root.children?.length ? root.children : [root];
	groups.forEach((group, index) => {
		const table = group.name ?? String(index);
		for (const entry of tablesOf(group).flat()) {
			const standing = standingOf(entry, league, sportType, table);
			if (standing) teams.set(String(entry.team.id), standing);
		}
	});
	return teams;
};

const parseRecord = (record: string | undefined): { wins: number; played: number } | undefined => {
	const parts = record?.split('-').map(Number);
	if (!parts || parts.length < 2 || parts.some(part => !Number.isInteger(part) || part < 0)) return undefined;
	const [wins, losses, ties = 0] = parts as [number, number, number?];
	return { wins: wins + ties / 2, played: wins + losses + ties };
};

const conferenceStanding = (team: Game['homeTeam']): TeamStanding | undefined => {
	const parsed = parseRecord(team.conferenceRecord);
	if (!parsed || !team.conferenceId) return undefined;
	return { ...parsed, record: team.conferenceRecord!, conference: true, table: team.conferenceId };
};

const withRecord = (standing: TeamStanding | undefined, record: string | undefined): TeamStanding | undefined => (
	standing && record ? { ...standing, record } : standing
);

const standingsFor = (game: Game, leagueStandings: Map<string, TeamStanding> | undefined): ScoringContext['standings'] => {
	if (isCollegeLeagueId(game.league)) {
		const home = conferenceStanding(game.homeTeam);
		const away = conferenceStanding(game.awayTeam);
		return home && away && home.table === away.table ? { home, away } : undefined;
	}
	const home = withRecord(leagueStandings?.get(game.homeTeam.id), game.homeTeam.record);
	const away = withRecord(leagueStandings?.get(game.awayTeam.id), game.awayTeam.record);
	return home && away ? { home, away } : undefined;
};

interface GameExtras {
	pregameLine?: PregameLine;
	boxLeadChanges: { ts: number; count: number }[];
	powerPlay?: boolean;
	emptyNetPolls: number;
	timeouts?: { home?: number; away?: number };
	fantasyLines: Map<string, Record<string, number>>;
	fantasyEvents: Map<string, { at: number; points: number }[]>;
	fantasyInactive: Set<string>;
}

const recentLeadChanges = (game: Game, state: GameExtras, now: number): ScoringContext['recentLeadChanges'] => {
	const samples = state.boxLeadChanges;
	const latest = samples[samples.length - 1];
	const cutoff = now - getHistoryWindowMsForGame(game);
	if (!latest || latest.ts < cutoff) return undefined;
	const baseline = samples.findLast(sample => sample.ts < cutoff) ?? samples[0]!;
	if (latest.count <= baseline.count) return undefined;
	const firstShowingIndex = samples.findIndex(sample => sample.count === latest.count);
	const firstShowing = samples[firstShowingIndex]!;
	const lastPollBefore = samples[firstShowingIndex - 1] ?? firstShowing;
	return { count: latest.count - baseline.count, lastAt: Math.round((lastPollBefore.ts + firstShowing.ts) / 2) };
};

export const createLiveExtras = () => {
	const games = new Map<string, GameExtras>();
	const forgottenAt = new Map<string, number>();
	const stakesByLeague = new Map<LeagueId, Map<string, TeamStakes>>();
	const standingsByLeague = new Map<LeagueId, Map<string, TeamStanding>>();
	let roster: FantasyRosterEntry[] = [];
	let fantasyScoring: FantasyScoringOverrides = {};

	const setRoster = (entries: FantasyRosterEntry[]) => {
		roster = entries;
	};
	const setFantasyScoring = (overrides: FantasyScoringOverrides) => {
		fantasyScoring = overrides;
	};

	const stateOf = (gameId: string): GameExtras => {
		let state = games.get(gameId);
		if (!state) {
			state = { boxLeadChanges: [], emptyNetPolls: 0, fantasyLines: new Map(), fantasyEvents: new Map(), fantasyInactive: new Set() };
			games.set(gameId, state);
		}
		return state;
	};

	const ingestFantasy = (game: Game, state: GameExtras, summary: unknown, ts: number) => {
		const players = rosterInGame(roster, game);
		const sport = fantasySportOf(game.sportType);
		if (players.length === 0 || !sport) return;
		const box = readFantasyBoxScore(summary, game);
		const rules = fantasyScoring[sport];
		// Quirk: Football box scores list only players with a stat, so absence means nothing there.
		const absent = players.filter(player => (
			sport !== 'football' && player.position !== 'DST' && box.teamsWithLineups.has(player.teamId) && !box.lines.has(player.athleteId)
		));
		state.fantasyInactive = new Set([...box.inactive, ...absent.map(player => player.athleteId)]);
		for (const player of players) {
			const id = boxScoreLineId(player);
			const line = box.lines.get(id);
			if (!line) continue;
			const previousLine = state.fantasyLines.get(id);
			state.fantasyLines.set(id, line);
			if (!previousLine) continue;
			const total = computeFantasyPoints(sport, line, rules);
			const previous = computeFantasyPoints(sport, previousLine, rules);
			if (total === previous) continue;
			const events = [...(state.fantasyEvents.get(id) ?? []), { at: ts, points: total - previous }].slice(-20);
			state.fantasyEvents.set(id, events);
		}
	};

	const ingestSummary = (game: Pick<Game, 'id' | 'sportType'> & Partial<Game>, summary: unknown, ts: number) => {
		const state = stateOf(game.id);
		state.pregameLine ??= readPregameLine(summary);
		if (game.homeTeam && game.awayTeam && game.league) ingestFantasy(game as Game, state, summary, ts);
		if (game.sportType !== 'basketball') return;
		const count = readBoxLeadChanges(summary);
		const last = state.boxLeadChanges[state.boxLeadChanges.length - 1];
		if (count === undefined) return;
		state.boxLeadChanges.push({ ts, count: Math.max(count, last?.count ?? 0) });
		if (state.boxLeadChanges.length > 40) state.boxLeadChanges.shift();
	};

	const ingestSituation = (gameId: string, situation: unknown, askedAt = Number.NEGATIVE_INFINITY): boolean => {
		const forgotAt = forgottenAt.get(gameId);
		if (forgotAt !== undefined) {
			if (askedAt <= forgotAt) return false;
			forgottenAt.delete(gameId);
		}
		const state = stateOf(gameId);
		const { powerPlay, emptyNet } = readHockeySituation(situation);
		state.powerPlay = powerPlay;
		state.emptyNetPolls = emptyNet ? state.emptyNetPolls + 1 : 0;
		const basketball = readBasketballSituation(situation);
		if (!basketball) return false;
		const timeouts = { home: basketball.home.timeoutsLeft, away: basketball.away.timeoutsLeft };
		const moved = timeouts.home !== state.timeouts?.home || timeouts.away !== state.timeouts?.away;
		state.timeouts = timeouts;
		return moved;
	};

	const withTimeouts = (game: Game): Game => {
		const timeouts = games.get(game.id)?.timeouts;
		if (!timeouts || game.status !== 'in') return game;
		return {
			...game,
			homeTeam: timeouts.home === undefined ? game.homeTeam : { ...game.homeTeam, timeouts: timeouts.home },
			awayTeam: timeouts.away === undefined ? game.awayTeam : { ...game.awayTeam, timeouts: timeouts.away },
		};
	};

	const ingestStandings = (league: LeagueId, sportType: Game['sportType'], standings: unknown) => {
		stakesByLeague.set(league, readStandingsStakes(standings, league, sportType));
		standingsByLeague.set(league, readTeamStandings(standings, league, sportType));
	};

	const fantasyFor = (game: Game, state: GameExtras | undefined): FantasyPlayerState[] => rosterInGame(roster, game).map(player => {
		const id = boxScoreLineId(player);
		const side: Side = player.teamId === game.homeTeam.id ? 'home' : 'away';
		const batter = game.atBat?.batter?.name;
		const pitcher = game.atBat?.pitcher?.name;
		const role = batter === player.name ? 'atBat' : pitcher === player.name ? 'pitching' : undefined;
		const events = state?.fantasyEvents.get(id);
		return {
			id,
			name: player.name,
			side,
			position: player.position,
			...(state?.fantasyInactive.has(id) ? { active: false } : {}),
			...(role ? { role } : {}),
			...(events ? { pointEvents: events } : {}),
		};
	});

	const contextFor = (game: Game, now: number): Partial<ScoringContext> => {
		const state = games.get(game.id);
		const fantasy = roster.length > 0 ? fantasyFor(game, state) : [];
		const leagueStakes = stakesByLeague.get(game.league);
		const homeStakes = leagueStakes?.get(game.homeTeam.id);
		const awayStakes = leagueStakes?.get(game.awayTeam.id);
		const leadChanges = state ? recentLeadChanges(game, state, now) : undefined;
		const standings = standingsFor(game, standingsByLeague.get(game.league));
		return {
			...(state?.pregameLine ? { pregameLine: state.pregameLine } : {}),
			...(homeStakes || awayStakes ? { stakes: { ...(homeStakes ? { home: homeStakes } : {}), ...(awayStakes ? { away: awayStakes } : {}) } } : {}),
			...(standings ? { standings } : {}),
			...(state?.powerPlay ? { powerPlay: true } : {}),
			...(state && state.emptyNetPolls >= emptyNetConfirmPolls ? { emptyNet: true } : {}),
			...(leadChanges ? { recentLeadChanges: leadChanges } : {}),
			...(fantasy.length > 0 ? { fantasy } : {}),
		};
	};

	const forget = (gameId: string, at: number = Date.now()) => {
		games.delete(gameId);
		forgottenAt.set(gameId, at);
	};

	const hasRosteredPlayer = (game: Game): boolean => rosterInGame(roster, game).length > 0;

	return { ingestSummary, ingestSituation, ingestStandings, contextFor, withTimeouts, forget, setRoster, setFantasyScoring, hasRosteredPlayer };
};

export type LiveExtras = ReturnType<typeof createLiveExtras>;
