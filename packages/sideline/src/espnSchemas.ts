import * as z from 'zod/mini';

// Quirk: The feed is inconsistent about whether a numeric-looking field arrives as a JSON number
// or a quoted string, and it varies by sport and by endpoint.
export const espnNumericText = z.pipe(z.union([z.string(), z.number()]), z.transform(String));

const EspnLeagueLogoSchema = z.object({
	href: z.optional(z.string()),
	rel: z.optional(z.array(z.string())),
});

const EspnCalendarSpanSchema = z.object({
	startDate: z.optional(z.string()),
	endDate: z.optional(z.string()),
});

const EspnCalendarGroupSchema = z.object({
	value: z.optional(z.string()),
	startDate: z.optional(z.string()),
	endDate: z.optional(z.string()),
	entries: z.optional(z.array(EspnCalendarSpanSchema)),
});

// Quirk: `calendar` is a list of game days in most leagues and a list of week groups in the gridiron and
// tournament ones.
const EspnLeagueSchema = z.object({
	id: z.optional(z.string()),
	logos: z.optional(z.array(EspnLeagueLogoSchema)),
	calendar: z.optional(z.catch(z.array(z.union([z.string(), EspnCalendarGroupSchema])), [])),
});

const EspnTeamSchema = z.object({
	displayName: z.string(),
	// Quirk: `shortDisplayName` is the school in college and the nickname in the pros.
	name: z.optional(z.string()),
	shortDisplayName: z.optional(z.string()),
	location: z.optional(z.string()),
	abbreviation: z.optional(z.string()),
	logo: z.optional(z.string()),
	color: z.optional(z.string()),
	alternateColor: z.optional(z.string()),
	conferenceId: z.optional(espnNumericText),
});

const EspnAthleteRefSchema = z.object({
	displayName: z.optional(z.string()),
	shortName: z.optional(z.string()),
	jersey: z.optional(espnNumericText),
	headshot: z.optional(z.string()),
});

// Quirk: Baseball sends `probableStartingPitcher`, hockey `probableStartingGoalie`, and no other
// sport sends anything here. `record` is pre-formatted by the feed as "(7-7, 5.17)" for a pitcher
// and always empty for a goalie. `status` is hockey-only.
const EspnProbableSchema = z.object({
	name: z.optional(z.string()),
	athlete: z.optional(EspnAthleteRefSchema),
	record: z.optional(z.string()),
	status: z.optional(z.object({ type: z.optional(z.string()) })),
	statistics: z.optional(z.catch(z.array(z.object({
		name: z.optional(z.string()),
		abbreviation: z.optional(z.string()),
		displayValue: z.optional(espnNumericText),
	})), [])),
});

// Quirk: `type` is open-ended: `total` in most leagues, `ytd` in the NHL, `standingsoverall` in the AFL,
// alongside `home`, `road`, `vsconf`, `homerecord` and `awayrecord`.
const EspnRecordEntrySchema = z.object({
	name: z.optional(z.string()),
	type: z.optional(z.string()),
	summary: z.optional(z.string()),
	displayValue: z.optional(z.string()),
});

const EspnLeaderCategorySchema = z.object({
	name: z.optional(z.string()),
	shortDisplayName: z.optional(z.string()),
	abbreviation: z.optional(z.string()),
	leaders: z.optional(z.catch(z.array(z.object({
		displayValue: z.optional(espnNumericText),
		athlete: z.optional(EspnAthleteRefSchema),
	})), [])),
});

const EspnCompetitorSchema = z.object({
	id: espnNumericText,
	homeAway: z.string(),
	score: z.optional(espnNumericText),
	// Quirk: Soccer shootouts only, where `score` stays frozen at the 120-minute scoreline.
	shootoutScore: z.optional(z.number()),
	team: EspnTeamSchema,
	probables: z.optional(z.catch(z.array(EspnProbableSchema), [])),
	records: z.optional(z.catch(z.array(EspnRecordEntrySchema), [])),
	// Quirk: cricket returns a `$ref` string here where every other sport returns an array.
	leaders: z.optional(z.catch(z.array(EspnLeaderCategorySchema), [])),
	// Quirk: The feed sends poll position for the pro leagues too, where it is permanently 99, its
	// code for unranked.
	curatedRank: z.optional(z.object({ current: z.optional(z.number()) })),
	hits: z.catch(z.optional(z.number()), undefined),
	errors: z.catch(z.optional(z.number()), undefined),
});

// Quirk: MLB also sends `type: 'season'` for a
// regular-season series, which is not a series anyone can be eliminated from.
const EspnSeriesSchema = z.object({
	type: z.optional(z.string()),
	totalCompetitions: z.optional(z.number()),
	completed: z.optional(z.boolean()),
	competitors: z.optional(z.array(z.object({ id: espnNumericText, wins: z.optional(z.number()) }))),
});

const EspnCompetitionDetailSchema = z.object({
	redCard: z.optional(z.boolean()),
	scoringPlay: z.optional(z.boolean()),
	ownGoal: z.optional(z.boolean()),
	penaltyKick: z.optional(z.boolean()),
	shootout: z.optional(z.boolean()),
	clock: z.optional(z.object({ value: z.optional(z.number()), displayValue: z.optional(z.string()) })),
	team: z.optional(z.object({ id: z.optional(espnNumericText) })),
	athletesInvolved: z.optional(z.array(z.object({ displayName: z.optional(z.string()), shortName: z.optional(z.string()) }))),
});

const EspnCompetitionStatusSchema = z.object({
	period: z.optional(z.number()),
	displayClock: z.optional(z.string()),
	type: z.optional(z.object({
		state: z.optional(z.string()),
		name: z.optional(z.string()),
		description: z.optional(z.string()),
		shortDetail: z.optional(z.string()),
		completed: z.optional(z.boolean()),
	})),
});

// Quirk: `yardLine` here and on the drive is an absolute field coordinate: 0 is the home team's own
// goal line and 100 is the away team's, whichever team is holding the ball.
const EspnDriveSchema = z.object({
	start: z.optional(z.object({ yardLine: z.optional(z.number()) })),
	description: z.optional(z.string()),
});

const EspnLastPlaySchema = z.object({
	id: z.catch(z.optional(espnNumericText), undefined),
	type: z.catch(z.optional(z.object({ text: z.optional(z.string()) })), undefined),
	team: z.optional(z.object({ id: z.optional(espnNumericText) })),
	scoreValue: z.catch(z.optional(z.number()), undefined),
	drive: z.optional(EspnDriveSchema),
	// Quirk: The play sentence routinely carries a leading space and an embedded newline, since a
	// penalty is two sentences.
	text: z.optional(z.string()),
	// Quirk: Basketball and football send the home win chance, baseball only now and then, hockey
	// and soccer never.
	probability: z.catch(z.optional(z.object({ homeWinPercentage: z.optional(z.number()) })), undefined),
});

// Quirk: The pitcher and batter carry a `position` that is a bare string, "RP" or "CF", where the
// same key inside `leaders` is an object.
const EspnSituationAthleteSchema = z.object({
	displayName: z.optional(z.string()),
	shortName: z.optional(z.string()),
	jersey: z.optional(espnNumericText),
	headshot: z.optional(z.string()),
	position: z.optional(z.string()),
});

// Quirk: Baseball and softball only. `summary` is pre-formatted by the feed, "1.1 IP, 0 ER, H, BB"
// for the pitcher and "0-2, K" for the batter.
const EspnSituationPlayerSchema = z.object({
	playerId: z.catch(z.optional(espnNumericText), undefined),
	athlete: z.optional(EspnSituationAthleteSchema),
	summary: z.optional(z.string()),
});

const EspnSituationSchema = z.object({
	onFirst: z.optional(z.boolean()),
	onSecond: z.optional(z.boolean()),
	onThird: z.optional(z.boolean()),
	balls: z.optional(z.number()),
	strikes: z.optional(z.number()),
	outs: z.optional(z.number()),
	down: z.optional(z.number()),
	distance: z.optional(z.number()),
	yardLine: z.optional(z.number()),
	isRedZone: z.optional(z.boolean()),
	shortDownDistanceText: z.optional(z.string()),
	// Quirk: The feed also ships these pre-joined into `downDistanceText`, but that string is
	// English-only.
	possessionText: z.optional(z.string()),
	// Quirk: The team id holding the ball is dropped at every dead ball, timeouts and the end of a
	// period, while `yardLine` survives.
	possession: z.optional(espnNumericText),
	// Quirk: Football only, and only while a game is live. Counted down from 3 in both gridiron
	// leagues.
	homeTimeouts: z.optional(z.number()),
	awayTimeouts: z.optional(z.number()),
	pitcher: z.optional(EspnSituationPlayerSchema),
	batter: z.optional(EspnSituationPlayerSchema),
	// Quirk: The next hitters arrive already in the order they come up, and their `batOrder` slots
	// wrap (9, 1, 2).
	dueUp: z.optional(z.catch(z.array(EspnSituationPlayerSchema), [])),
	lastPlay: z.optional(EspnLastPlaySchema),
});

// Quirk: The NFL and NHL send `state` as abbreviations, MLB sends full names, and leagues outside
// North America send no state at all and lean on `country` instead.
const EspnVenueAddressSchema = z.object({
	city: z.optional(z.string()),
	state: z.optional(z.string()),
	country: z.optional(z.string()),
});

const EspnCompetitionVenueSchema = z.object({
	fullName: z.optional(z.string()),
	name: z.optional(z.string()),
	address: z.optional(EspnVenueAddressSchema),
	indoor: z.optional(z.boolean()),
});

const EspnWeatherSchema = z.object({
	displayValue: z.optional(z.string()),
	temperature: z.optional(z.number()),
	highTemperature: z.optional(z.number()),
	conditionId: z.optional(z.string()),
});

const EspnCompetitionBroadcastSchema = z.object({
	names: z.optional(z.array(z.string())),
});

const EspnCompetitionGeoBroadcastSchema = z.object({
	type: z.optional(z.object({
		shortName: z.optional(z.string()),
	})),
	media: z.optional(z.object({
		shortName: z.optional(z.string()),
		logo: z.optional(z.string()),
		darkLogo: z.optional(z.string()),
	})),
});

const EspnOddsProviderLogoSchema = z.object({
	href: z.optional(z.string()),
	rel: z.optional(z.array(z.string())),
});

const EspnOddsProviderSchema = z.object({
	name: z.optional(z.string()),
	displayName: z.optional(z.string()),
	logos: z.optional(z.array(EspnOddsProviderLogoSchema)),
});

const EspnOddsQuoteSchema = z.object({
	line: z.optional(espnNumericText),
	odds: z.optional(z.union([z.string(), z.number()])),
});

const EspnOddsMarketSideSchema = z.optional(z.object({
	close: z.optional(EspnOddsQuoteSchema),
}));

const EspnCompetitionOddsSchema = z.object({
	details: z.optional(z.string()),
	overUnder: z.optional(z.union([z.number(), z.string()])),
	provider: z.optional(EspnOddsProviderSchema),
	moneyline: z.catch(z.optional(z.object({
		home: EspnOddsMarketSideSchema,
		away: EspnOddsMarketSideSchema,
		draw: EspnOddsMarketSideSchema,
	})), undefined),
	pointSpread: z.catch(z.optional(z.object({
		home: EspnOddsMarketSideSchema,
		away: EspnOddsMarketSideSchema,
	})), undefined),
	total: z.catch(z.optional(z.object({
		over: EspnOddsMarketSideSchema,
		under: EspnOddsMarketSideSchema,
	})), undefined),
});

// Quirk: `type` is `'event'` on every round-bearing note sampled; zod strips undeclared keys, so it
// has to be declared to be readable at all.
const EspnCompetitionNoteSchema = z.object({
	type: z.optional(z.string()),
	headline: z.optional(z.string()),
});

const EspnCompetitionSchema = z.object({
	competitors: z.array(EspnCompetitorSchema),
	status: EspnCompetitionStatusSchema,
	// Quirk: present on every state, but 0 until the game is final; the feed fills the real figure
	// in at the same time it flips the status.
	attendance: z.optional(z.number()),
	situation: z.optional(EspnSituationSchema),
	venue: z.optional(EspnCompetitionVenueSchema),
	broadcasts: z.optional(z.array(EspnCompetitionBroadcastSchema)),
	geoBroadcasts: z.optional(z.array(EspnCompetitionGeoBroadcastSchema)),
	odds: z.optional(z.array(z.nullable(EspnCompetitionOddsSchema))),
	notes: z.optional(z.array(EspnCompetitionNoteSchema)),
	series: z.catch(z.optional(EspnSeriesSchema), undefined),
	details: z.catch(z.optional(z.array(z.catch(EspnCompetitionDetailSchema, {}))), undefined),
	neutralSite: z.optional(z.boolean()),
	conferenceCompetition: z.optional(z.boolean()),
	groups: z.catch(z.optional(z.object({ id: z.optional(espnNumericText), shortName: z.optional(z.string()) })), undefined),
});

const EspnSeasonSchema = z.object({
	year: z.optional(z.number()),
	type: z.optional(z.number()),
	slug: z.optional(z.string()),
});

export const EspnEventSchema = z.object({
	id: espnNumericText,
	date: z.optional(z.string()),
	status: z.optional(z.object({
		type: z.optional(z.object({
			state: z.optional(z.string()),
		})),
	})),
	season: z.optional(EspnSeasonSchema),
	competitions: z.array(EspnCompetitionSchema),
	weather: z.optional(EspnWeatherSchema),
});

const EspnScoreboardShellSchema = z.object({
	events: z.optional(z.array(z.unknown())),
	leagues: z.optional(z.catch(z.array(EspnLeagueSchema), [])),
});

export interface EspnScoreboardResponse {
	events: EspnEvent[];
	leagues: EspnLeague[];
	droppedEvents: number;
}

// Quirk: The feed routinely ships one malformed row inside an otherwise healthy scoreboard.
export const parseScoreboard = (raw: unknown): EspnScoreboardResponse => {
	const shell = EspnScoreboardShellSchema.safeParse(raw);
	if (!shell.success) return { events: [], leagues: [], droppedEvents: 0 };

	const events: EspnEvent[] = [];
	let droppedEvents = 0;
	for (const candidate of shell.data.events ?? []) {
		const parsed = EspnEventSchema.safeParse(candidate);
		if (parsed.success) events.push(parsed.data);
		else droppedEvents++;
	}

	return { events, leagues: shell.data.leagues ?? [], droppedEvents };
};

const EspnSummaryPlaySchema = z.catch(z.object({
	id: z.optional(z.string()),
	period: z.optional(z.object({ number: z.optional(z.number()), type: z.optional(z.string()) })),
	clock: z.optional(z.object({ displayValue: z.optional(z.string()) })),
}), {});

const EspnSummaryDriveSchema = z.catch(z.object({ plays: z.optional(z.array(EspnSummaryPlaySchema)) }), {});

export type EspnSummaryPlay = z.infer<typeof EspnSummaryPlaySchema>;

export const EspnSummarySchema = z.object({
	winprobability: z.optional(z.array(
		z.catch(z.object({ homeWinPercentage: z.optional(z.number()), playId: z.optional(z.string()) }), {}),
	)),
	plays: z.optional(z.catch(z.array(EspnSummaryPlaySchema), [])),
	drives: z.optional(z.catch(z.object({
		previous: z.optional(z.array(EspnSummaryDriveSchema)),
		current: z.optional(EspnSummaryDriveSchema),
	}), {})),
});

const EspnTeamsShellSchema = z.object({
	sports: z.optional(z.array(z.object({
		leagues: z.optional(z.array(z.object({
			teams: z.optional(z.array(z.unknown())),
		}))),
	}))),
});

const EspnTeamsRowSchema = z.object({
	team: z.object({
		id: z.string(),
		displayName: z.string(),
		shortDisplayName: z.optional(z.string()),
		abbreviation: z.optional(z.string()),
		// Quirk: `rel` names the variant — `default`, `dark`, `primary_logo_white` and a dozen more.
		logos: z.optional(z.array(z.object({
			href: z.string(),
			rel: z.optional(z.array(z.string())),
		}))),
	}),
});

export interface EspnTeamsResult {
	teams: EspnTeamsRow[];
	droppedTeams: number;
}

export const parseTeams = (raw: unknown): EspnTeamsResult => {
	const shell = EspnTeamsShellSchema.safeParse(raw);
	if (!shell.success) return { teams: [], droppedTeams: 0 };

	const teams: EspnTeamsRow[] = [];
	let droppedTeams = 0;
	for (const candidate of shell.data.sports?.[0]?.leagues?.[0]?.teams ?? []) {
		const parsed = EspnTeamsRowSchema.safeParse(candidate);
		if (parsed.success) teams.push(parsed.data);
		else droppedTeams++;
	}

	return { teams, droppedTeams };
};

export type EspnLeague = z.infer<typeof EspnLeagueSchema>;
export type EspnCalendarGroup = z.infer<typeof EspnCalendarGroupSchema>;
export type EspnSituationPlayer = z.infer<typeof EspnSituationPlayerSchema>;
export type EspnProbable = z.infer<typeof EspnProbableSchema>;
export type EspnCompetitor = z.infer<typeof EspnCompetitorSchema>;
export type EspnSituation = z.infer<typeof EspnSituationSchema>;
export type EspnLastPlay = z.infer<typeof EspnLastPlaySchema>;
export type EspnVenueAddress = z.infer<typeof EspnVenueAddressSchema>;
export type EspnOddsProvider = z.infer<typeof EspnOddsProviderSchema>;
export type EspnCompetition = z.infer<typeof EspnCompetitionSchema>;
export type EspnEvent = z.infer<typeof EspnEventSchema>;
export type EspnTeamsRow = z.infer<typeof EspnTeamsRowSchema>;
