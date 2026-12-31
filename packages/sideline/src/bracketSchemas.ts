import * as z from 'zod/mini';
import type { BracketTeam } from './bracket';
import { readDisruption } from './disruption';
import { espnNumericText } from './espnSchemas';
import { resolveTeamColors } from './scoreboardEvent';

const BracketTeamSchema = z.object({
	displayName: z.optional(z.string()),
	shortDisplayName: z.optional(z.string()),
	abbreviation: z.optional(z.string()),
	logo: z.optional(z.string()),
	color: z.optional(z.string()),
	alternateColor: z.optional(z.string()),
});

const BracketCompetitorSchema = z.object({
	id: espnNumericText,
	winner: z.optional(z.boolean()),
	score: z.optional(espnNumericText),
	curatedRank: z.optional(z.object({ current: z.optional(z.number()) })),
	team: z.optional(BracketTeamSchema),
});

const BracketCompetitionSchema = z.object({
	competitors: z.array(BracketCompetitorSchema),
	status: z.optional(z.object({ type: z.optional(z.object({ name: z.optional(z.string()), state: z.optional(z.string()) })) })),
	notes: z.optional(z.array(z.object({ type: z.optional(z.string()), headline: z.optional(z.string()) }))),
	tournamentId: z.optional(z.catch(espnNumericText, '')),
	series: z.catch(z.optional(z.object({
		totalCompetitions: z.optional(z.number()),
		completed: z.optional(z.boolean()),
	})), undefined),
});

const BracketEventSchema = z.object({
	id: espnNumericText,
	date: z.optional(z.string()),
	season: z.optional(z.object({ type: z.optional(z.number()) })),
	competitions: z.array(BracketCompetitionSchema),
});

const ScoreboardShellSchema = z.object({ events: z.optional(z.array(z.unknown())) });

export interface BracketSide {
	teamId: string;
	team?: BracketTeam;
	rank?: number;
	score?: number;
	winner: boolean;
}

export interface BracketRow {
	id: string;
	date?: string;
	state: 'pre' | 'in' | 'post';
	headline?: string;
	seasonType?: number;
	tournamentId?: string;
	seriesTotal?: number;
	seriesCompleted: boolean;
	sides: BracketSide[];
}

const withoutRank = 99;

// Quirk: A game whose teams are not known yet sends competitors with negative ids and a team
// named "TBD".
const isPlaceholderCompetitor = (id: string, abbreviation: string | undefined): boolean => (
	id.startsWith('-') || abbreviation?.toUpperCase() === 'TBD'
);

const toRowState = (type: { name?: string; state?: string } | undefined): BracketRow['state'] => {
	const normalized = type?.state?.trim().toLowerCase();
	const state = normalized === 'in' || normalized === 'post' ? normalized : 'pre';
	const disruption = readDisruption(type?.name, state);
	return disruption && disruption !== 'forfeit' ? 'pre' : state;
};

const toSide = (competitor: z.infer<typeof BracketCompetitorSchema>, state: BracketRow['state']): BracketSide => {
	const raw = competitor.team;
	const placeholder = isPlaceholderCompetitor(competitor.id, raw?.abbreviation);
	const rank = competitor.curatedRank?.current;
	const score = Number.parseInt(competitor.score ?? '', 10);
	const team: BracketTeam | undefined = raw && !placeholder
		? {
			id: competitor.id,
			name: raw.shortDisplayName ?? raw.displayName ?? raw.abbreviation ?? '',
			abbreviation: raw.abbreviation ?? raw.displayName?.slice(0, 3).toUpperCase() ?? '',
			...(raw.logo ? { logo: raw.logo } : {}),
			...resolveTeamColors(raw.color, raw.alternateColor),
		}
		: undefined;
	return {
		teamId: competitor.id,
		team,
		rank: rank !== undefined && rank > 0 && rank !== withoutRank ? rank : undefined,
		score: state !== 'pre' && Number.isFinite(score) ? score : undefined,
		winner: competitor.winner === true,
	};
};

const readHeadline = (notes: { type?: string; headline?: string }[] | undefined): string | undefined => {
	const typed = notes?.find(n => n.type === 'event' && n.headline?.trim());
	return (typed ?? notes?.find(n => n.headline?.trim()))?.headline?.trim();
};

export const parseBracketRows = (raw: unknown): BracketRow[] => {
	const shell = ScoreboardShellSchema.safeParse(raw);
	if (!shell.success) return [];
	const rows: BracketRow[] = [];
	for (const candidate of shell.data.events ?? []) {
		const parsed = BracketEventSchema.safeParse(candidate);
		const competition = parsed.success ? parsed.data.competitions[0] : undefined;
		if (!parsed.success || !competition || competition.competitors.length !== 2) continue;
		const state = toRowState(competition.status?.type);
		rows.push({
			id: parsed.data.id,
			date: parsed.data.date,
			state,
			headline: readHeadline(competition.notes),
			seasonType: parsed.data.season?.type,
			tournamentId: competition.tournamentId || undefined,
			seriesTotal: competition.series?.totalCompetitions,
			seriesCompleted: competition.series?.completed === true,
			sides: competition.competitors.map(c => toSide(c, state)),
		});
	}
	return rows;
};

const StandingsTeamSchema = z.object({
	id: espnNumericText,
	displayName: z.optional(z.string()),
	shortDisplayName: z.optional(z.string()),
	abbreviation: z.optional(z.string()),
	logos: z.optional(z.array(z.object({ href: z.optional(z.string()), rel: z.optional(z.array(z.string())) }))),
});

const StandingsEntrySchema = z.object({
	team: StandingsTeamSchema,
	stats: z.optional(z.array(z.object({ name: z.optional(z.string()), value: z.optional(z.number()) }))),
});

const StandingsNodeSchema = z.object({
	name: z.optional(z.string()),
	standings: z.optional(z.object({ entries: z.optional(z.array(z.unknown())) })),
	children: z.optional(z.array(z.unknown())),
});

export interface StandingsTeam {
	team: BracketTeam;
	seed?: number;
	division: string;
}

export interface StandingsConference {
	name: string;
	teams: StandingsTeam[];
}

const readStandingsEntries = (node: z.infer<typeof StandingsNodeSchema>, division: string): StandingsTeam[] => {
	const teams: StandingsTeam[] = [];
	for (const candidate of node.standings?.entries ?? []) {
		const parsed = StandingsEntrySchema.safeParse(candidate);
		if (!parsed.success) continue;
		const { team } = parsed.data;
		const seed = parsed.data.stats?.find(stat => stat.name === 'playoffSeed')?.value;
		const logo = team.logos?.find(l => l.rel?.includes('default'))?.href ?? team.logos?.[0]?.href;
		teams.push({
			team: {
				id: team.id,
				name: team.shortDisplayName ?? team.displayName ?? '',
				abbreviation: team.abbreviation ?? '',
				...(logo ? { logo } : {}),
			},
			seed: seed !== undefined && seed > 0 ? seed : undefined,
			division,
		});
	}
	return teams;
};

const collectTeams = (candidate: unknown, division: string): StandingsTeam[] => {
	const parsed = StandingsNodeSchema.safeParse(candidate);
	if (!parsed.success) return [];
	const name = parsed.data.name ?? division;
	return [
		...readStandingsEntries(parsed.data, name),
		...(parsed.data.children ?? []).flatMap(child => collectTeams(child, name)),
	];
};

// Quirk: The league node holds the conferences and each conference holds its divisions, in the
// order AFC, AL and East come first.
export const parseStandingsConferences = (raw: unknown): StandingsConference[] => {
	const root = StandingsNodeSchema.safeParse(raw);
	if (!root.success) return [];
	const conferences: StandingsConference[] = [];
	for (const candidate of root.data.children ?? []) {
		const conference = StandingsNodeSchema.safeParse(candidate);
		if (!conference.success) continue;
		conferences.push({ name: conference.data.name ?? '', teams: collectTeams(candidate, conference.data.name ?? '') });
	}
	return conferences.filter(c => c.teams.length > 0);
};

const CoreCompetitionSchema = z.object({
	tournamentMatchup: z.optional(z.object({
		bracketLocation: z.optional(z.number()),
		winnerAdvancesTo: z.optional(espnNumericText),
	})),
});

export interface BracketLink {
	location?: number;
	advancesTo?: string;
}

export const parseBracketLink = (raw: unknown): BracketLink | undefined => {
	const parsed = CoreCompetitionSchema.safeParse(raw);
	const matchup = parsed.success ? parsed.data.tournamentMatchup : undefined;
	return matchup ? { location: matchup.bracketLocation, advancesTo: matchup.winnerAdvancesTo } : undefined;
};
