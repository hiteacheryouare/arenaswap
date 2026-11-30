import { isCollegeLeagueId, type SportType } from '@arenaswap/core';

// Quirk: The `/summary` response carries a `standings` block, but the feed pre-filters it to the
// matchup's own division.

interface RawStat {
	name?: string;
	description?: string;
	displayValue?: unknown;
}

interface RawLogo {
	href?: string;
	rel?: unknown;
}

// Quirk: The `/summary` block sends the team as a bare short name and no abbreviation at all; the
// league endpoint sends a real team object.
interface RawTeamObject {
	id?: unknown;
	location?: unknown;
	shortDisplayName?: unknown;
	displayName?: unknown;
	logos?: RawLogo[];
}

interface RawEntry {
	team?: unknown;
	id?: unknown;
	stats?: RawStat[];
	logo?: RawLogo[];
}

interface RawGroup {
	header?: unknown;
	standings?: { entries?: RawEntry[] };
}

interface RawSummary {
	standings?: { groups?: RawGroup[] };
}

interface RawNode {
	name?: unknown;
	abbreviation?: unknown;
	isConference?: unknown;
	standings?: { entries?: RawEntry[] };
	children?: RawNode[];
}

interface columnSpec {
	statName: string;
	labelKey: string;
	derive?: (entry: RawEntry) => string;
}

export interface StandingsColumn {
	labelKey: StandingsLabelKey;
	description: string;
}

export interface StandingsRow {
	teamId: string;
	name: string;
	logo: string | undefined;
	values: string[];
	rank: string | null;
}

export interface StandingsGroup {
	header: string;
	conference: string | null;
	columns: StandingsColumn[];
	rows: StandingsRow[];
}

export const emptyStandings: StandingsGroup[] = [];

// Quirk: A one-team group is the feed answering out of season — college hockey returns exactly
// that in September.
const minimumRows = 2;

// Quirk: `stats` arrives alphabetized.
const numericSpecs = {
	football: [
		{ statName: 'wins', labelKey: 'standings.wins' },
		{ statName: 'losses', labelKey: 'standings.losses' },
		{ statName: 'ties', labelKey: 'standings.ties' },
		{ statName: 'winPercent', labelKey: 'standings.winPercent' },
	],
	basketball: [
		{ statName: 'wins', labelKey: 'standings.wins' },
		{ statName: 'losses', labelKey: 'standings.losses' },
		{ statName: 'winPercent', labelKey: 'standings.winPercent' },
		{ statName: 'gamesBehind', labelKey: 'standings.gamesBehind' },
	],
	hockey: [
		{ statName: 'wins', labelKey: 'standings.wins' },
		{ statName: 'losses', labelKey: 'standings.losses' },
		{ statName: 'otLosses', labelKey: 'standings.otLosses' },
		{ statName: 'points', labelKey: 'standings.points' },
	],
	baseball: [
		{ statName: 'wins', labelKey: 'standings.wins' },
		{ statName: 'losses', labelKey: 'standings.losses' },
		{ statName: 'winPercent', labelKey: 'standings.winPercent' },
		{ statName: 'gamesBehind', labelKey: 'standings.gamesBehind' },
	],
	softball: [
		{ statName: 'wins', labelKey: 'standings.wins' },
		{ statName: 'losses', labelKey: 'standings.losses' },
		{ statName: 'winPercent', labelKey: 'standings.winPercent' },
		{ statName: 'gamesBehind', labelKey: 'standings.gamesBehind' },
	],
	// Quirk: `ties` is the feed's name for a draw in every sport.
	soccer: [
		{ statName: 'gamesPlayed', labelKey: 'standings.gamesPlayed' },
		{ statName: 'wins', labelKey: 'standings.wins' },
		{ statName: 'ties', labelKey: 'standings.draws' },
		{ statName: 'losses', labelKey: 'standings.losses' },
		{ statName: 'pointDifferential', labelKey: 'standings.goalDifference' },
		{ statName: 'points', labelKey: 'standings.soccerPoints' },
	],
} as const satisfies Record<SportType, readonly columnSpec[]>;

// Quirk: A college division sends two record strings instead of a win column, and nothing countable.
const recordSpecs = [
	{ statName: 'vs. Conf.', labelKey: 'standings.conference' },
	{ statName: 'overall', labelKey: 'standings.overall' },
] as const satisfies readonly columnSpec[];

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

const statValue = (entry: RawEntry, statName: string): RawStat | undefined => (
	entry.stats?.find(stat => stat.name === statName)
);

const displayOf = (stat: RawStat | undefined): string => {
	const value = stat?.displayValue;
	return typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '';
};

const numberOf = (entry: RawEntry, statName: string): number | null => {
	const value = Number.parseFloat(displayOf(statValue(entry, statName)));
	return Number.isFinite(value) ? value : null;
};

// Quirk: men's college hockey sends `tiegames`, women's sends `ties`. The NHL sends neither.
const collegeTieStats = ['tiegames', 'ties'] as const;

const collegeTies = (entry: RawEntry): number | null => {
	for (const statName of collegeTieStats) {
		const ties = numberOf(entry, statName);
		if (ties !== null) return ties;
	}
	return null;
};

const isCollegeHockeyTable = (entries: RawEntry[]): boolean => entries.some(entry => collegeTies(entry) !== null);

// Quirk: College hockey counts a tie as half a win. The feed's own `winPercent` leaves ties out, which
// would put a 6-0-1 team at 1.000, and its `points` is 0.0 for every team all season.
const tiedPercentOf = (entry: RawEntry): number | null => {
	const wins = numberOf(entry, 'wins');
	const losses = numberOf(entry, 'losses');
	if (wins === null || losses === null) return null;
	const ties = collegeTies(entry) ?? 0;
	const played = wins + losses + ties;
	return played > 0 ? (wins + ties / 2) / played : null;
};

const formatPercent = (percent: number | null): string => (
	percent === null ? '-' : percent.toFixed(3).replace(/^0/, '')
);

const collegeHockeySpecs = [
	{ statName: 'wins', labelKey: 'standings.wins' },
	{ statName: 'losses', labelKey: 'standings.losses' },
	...collegeTieStats.map(statName => ({ statName, labelKey: 'standings.ties' as const })),
	{ statName: 'winPercent', labelKey: 'standings.winPercent', derive: entry => formatPercent(tiedPercentOf(entry)) },
] as const satisfies readonly columnSpec[];

type AnyStandingsSpec =
	| { [S in SportType]: typeof numericSpecs[S][number] }[SportType]
	| typeof recordSpecs[number]
	| typeof collegeHockeySpecs[number];

export type StandingsLabelKey = AnyStandingsSpec['labelKey'];

const valueOf = (entry: RawEntry, spec: AnyStandingsSpec): string => (
	'derive' in spec ? spec.derive(entry) : displayOf(statValue(entry, spec.statName))
);

const logoFrom = (logos: RawLogo[] | undefined): string | undefined => {
	const list = Array.isArray(logos) ? logos : [];
	const plain = list.find(logo => {
		const rel = Array.isArray(logo.rel) ? logo.rel : [];
		return rel.includes('default') && !rel.includes('dark');
	});
	const href = (plain ?? list[0])?.href;
	return typeof href === 'string' && href.length > 0 ? href : undefined;
};

// Quirk: The feed sends headers like "2026 NFC North Standings" in English whatever the locale.
const trimStandingsSuffix = (header: string): string => (
	header.replace(/\s+standings\s*$/i, '').trim()
);

type Standing = (entry: RawEntry) => number[] | null;

const keyed = (value: number | null): number[] | null => (value === null ? null : [value]);

const recordPercent = (record: string): number | null => {
	const [wins = Number.NaN, losses = Number.NaN, ties = 0] = record.split('-').map(Number);
	const played = wins + losses + ties;
	if (!Number.isFinite(played)) return null;
	return played > 0 ? (wins + ties / 2) / played : 0.5;
};

const winPercent: Standing = entry => keyed(numberOf(entry, 'winPercent'));

const sportStandings = {
	football: winPercent,
	basketball: winPercent,
	baseball: winPercent,
	softball: winPercent,
	hockey: entry => keyed(numberOf(entry, 'points')),
	soccer: entry => {
		const rank = numberOf(entry, 'rank');
		return rank === null ? null : [-rank];
	},
} as const satisfies Record<SportType, Standing>;

const conferenceStanding: Standing = entry => keyed(recordPercent(displayOf(statValue(entry, 'vs. Conf.'))));

const collegeHockeyStanding: Standing = entry => {
	const percent = tiedPercentOf(entry);
	if (percent === null) return null;
	return [percent, numberOf(entry, 'wins') ?? 0, -(numberOf(entry, 'losses') ?? 0)];
};

const tableFor = (sportType: SportType, entries: RawEntry[]): { specs: AnyStandingsSpec[]; standing: Standing } => {
	const present = (specs: readonly AnyStandingsSpec[]) => specs.filter(spec => (
		entries.some(entry => valueOf(entry, spec).length > 0)
	));
	if (sportType === 'hockey' && isCollegeHockeyTable(entries)) {
		return { specs: present(collegeHockeySpecs), standing: collegeHockeyStanding };
	}
	const numeric = present(numericSpecs[sportType] as readonly AnyStandingsSpec[]);
	// Quirk: College basketball's summary sends `gamesBehind` beside its two records.
	return numeric.some(spec => spec.statName !== 'gamesBehind')
		? { specs: numeric, standing: sportStandings[sportType] }
		: { specs: present(recordSpecs), standing: conferenceStanding };
};

// Quirk: The feed sends some tables in order and others alphabetized or by playoff seed — MLB
// divisions, MLS conferences.
const compareStandings = (a: number[], b: number[]): number => {
	for (let index = 0; index < Math.max(a.length, b.length); index++) {
		const left = a[index] ?? 0;
		const right = b[index] ?? 0;
		if (left !== right) return right - left;
	}
	return 0;
};

const inStandingsOrder = (entries: RawEntry[], standing: Standing): RawEntry[] => (
	entries
		.map(entry => ({ entry, keys: standing(entry) ?? [Number.NEGATIVE_INFINITY] }))
		.toSorted((a, b) => compareStandings(a.keys, b.keys))
		.map(({ entry }) => entry)
);

const buildRows = (
	entries: RawEntry[],
	specs: AnyStandingsSpec[],
	identify: (entry: RawEntry) => { teamId: string; name: string; logo: string | undefined },
): StandingsRow[] => entries.flatMap<StandingsRow>(entry => {
	const identity = identify(entry);
	if (!identity.name) return [];
	return [{
		...identity,
		values: specs.map(spec => valueOf(entry, spec)),
		rank: displayOf(statValue(entry, 'rank')) || null,
	}];
});

const describeColumns = (entries: RawEntry[], specs: AnyStandingsSpec[]): StandingsColumn[] => (
	specs.map(spec => ({
		labelKey: spec.labelKey,
		description: entries
			.map(entry => text(statValue(entry, spec.statName)?.description))
			.find(description => description.length > 0) ?? '',
	}))
);

const teamObjectIdentity = (entry: RawEntry) => {
	const team = (entry.team ?? {}) as RawTeamObject;
	return {
		teamId: text(team.id),
		name: text(team.location) || text(team.shortDisplayName) || text(team.displayName),
		logo: logoFrom(team.logos),
	};
};

const collectNodes = (
	node: RawNode,
	sportType: SportType,
	conference: string | null,
	into: StandingsGroup[],
): void => {
	const entries = node.standings?.entries ?? [];
	if (entries.length >= minimumRows) {
		const { specs, standing } = tableFor(sportType, entries);
		const rows = specs.length === 0 ? [] : buildRows(inStandingsOrder(entries, standing), specs, teamObjectIdentity);
		if (rows.length >= minimumRows) {
			into.push({
				header: trimStandingsSuffix(text(node.name)),
				conference,
				columns: describeColumns(entries, specs),
				rows,
			});
		}
	}

	const childConference = node.isConference === true ? text(node.name) : conference;
	for (const child of node.children ?? []) collectNodes(child, sportType, childConference, into);
};

// Quirk: gzipped, the whole-table payloads for these three are 257KB, 261KB and 64KB against 4-15KB
// for a professional league, and men's college basketball is 6.2MB of JSON for 365 teams across 31
// conferences.
const summaryOnlyLeagues: ReadonlySet<string> = new Set(['ncaab', 'ncaaw', 'ncaaf']);

export const usesFullLeagueStandings = (league: string): boolean => !summaryOnlyLeagues.has(league);

export const parseLeagueStandings = (
	data: unknown,
	sportType: SportType | undefined,
): StandingsGroup[] => {
	if (!sportType || !numericSpecs[sportType]) return emptyStandings;
	const root = data as RawNode | undefined;
	if (!root || typeof root !== 'object') return emptyStandings;
	const groups: StandingsGroup[] = [];
	collectNodes(root, sportType, null, groups);
	return groups;
};

export const standingsForMatchup = (
	groups: StandingsGroup[],
	league: string,
	homeTeamId: string,
	awayTeamId: string,
): StandingsGroup[] => (
	isCollegeLeagueId(league)
		? groups.filter(group => group.rows.some(row => row.teamId === homeTeamId || row.teamId === awayTeamId))
		: groups
);

const summaryIdentity = (entry: RawEntry) => ({
	teamId: text(entry.id),
	name: text(entry.team),
	logo: logoFrom(entry.logo),
});

const buildSummaryGroup = (
	group: RawGroup,
	sportType: SportType,
	matchupIds: ReadonlySet<string>,
): StandingsGroup | null => {
	const entries = group.standings?.entries ?? [];
	if (entries.length === 0) return null;

	// Quirk: The feed returns a group holding neither team for a World Cup knockout tie, where the
	// two sides came out of different groups.
	if (!entries.some(entry => matchupIds.has(text(entry.id)))) return null;

	const { specs, standing } = tableFor(sportType, entries);
	// Quirk: Olympic hockey sends the four teams in the group and an empty `stats` on every one of them.
	if (specs.length === 0) return null;

	const rows = buildRows(inStandingsOrder(entries, standing), specs, summaryIdentity);
	if (rows.length === 0) return null;

	return {
		header: trimStandingsSuffix(text(group.header)),
		conference: null,
		columns: describeColumns(entries, specs),
		rows,
	};
};

export const parseStandings = (
	data: unknown,
	sportType: SportType | undefined,
	homeTeamId: string,
	awayTeamId: string,
): StandingsGroup[] => {
	if (!sportType || !numericSpecs[sportType]) return emptyStandings;
	const groups = (data as RawSummary)?.standings?.groups;
	if (!Array.isArray(groups)) return emptyStandings;

	const matchupIds = new Set([homeTeamId, awayTeamId].filter(Boolean));
	if (matchupIds.size === 0) return emptyStandings;

	return groups.flatMap(group => {
		const parsed = buildSummaryGroup(group, sportType, matchupIds);
		return parsed ? [parsed] : [];
	});
};
