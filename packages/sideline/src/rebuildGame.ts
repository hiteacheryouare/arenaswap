import * as z from 'zod/mini';
import { leagueConfigMap, playsOvertimeUntilAGoal } from '@arenaswap/core';
import type { Game, LeagueId, Scoreline, TapeFrame, Team } from '@arenaswap/core';
import { espnNumericText } from './espnSchemas';
import type { EspnCompetitor, EspnEvent, EspnLastPlay, EspnSituation, EspnSituationPlayer } from './espnSchemas';
import { parseClockToSeconds } from './gameClock';
import { parseEvent } from './scoreboardEvent';

export const rebuildableLeagues: ReadonlySet<LeagueId> = new Set<LeagueId>(['nfl', 'ncaaf', 'nba', 'ncaab', 'nhl', 'mlb']);

const SpotSchema = z.object({
	down: z.optional(z.number()),
	distance: z.optional(z.number()),
	yardLine: z.optional(z.number()),
	shortDownDistanceText: z.optional(z.string()),
	possessionText: z.optional(z.string()),
	team: z.optional(z.object({ id: z.optional(espnNumericText) })),
});

const PlaySchema = z.catch(z.object({
	id: z.optional(espnNumericText),
	wallclock: z.optional(z.string()),
	text: z.optional(z.string()),
	type: z.optional(z.object({ text: z.optional(z.string()), type: z.optional(z.string()) })),
	alternativeType: z.optional(z.object({ type: z.optional(z.string()) })),
	scoringType: z.optional(z.object({ name: z.optional(z.string()) })),
	pointAfterAttempt: z.optional(z.object({ value: z.optional(z.number()) })),
	scoringPlay: z.optional(z.boolean()),
	scoreValue: z.optional(z.number()),
	homeScore: z.optional(z.number()),
	awayScore: z.optional(z.number()),
	period: z.optional(z.object({ number: z.optional(z.number()), type: z.optional(z.string()), displayValue: z.optional(z.string()) })),
	clock: z.optional(z.object({ displayValue: z.optional(z.string()) })),
	team: z.optional(z.object({ id: z.optional(espnNumericText) })),
	start: z.optional(SpotSchema),
	end: z.optional(SpotSchema),
	summaryType: z.optional(z.string()),
	outs: z.optional(z.number()),
	resultCount: z.optional(z.object({ balls: z.optional(z.number()), strikes: z.optional(z.number()) })),
	onFirst: z.optional(z.unknown()),
	onSecond: z.optional(z.unknown()),
	onThird: z.optional(z.unknown()),
	participants: z.optional(z.array(z.object({
		type: z.optional(z.string()),
		athlete: z.optional(z.object({ id: z.optional(espnNumericText) })),
	}))),
}), {});

const DriveSchema = z.catch(z.object({
	start: z.optional(z.object({ yardLine: z.optional(z.number()) })),
	plays: z.optional(z.array(PlaySchema)),
}), {});

const RosterEntrySchema = z.catch(z.object({
	jersey: z.optional(espnNumericText),
	position: z.optional(z.object({ abbreviation: z.optional(z.string()) })),
	athlete: z.optional(z.object({
		id: z.optional(espnNumericText),
		displayName: z.optional(z.string()),
		shortName: z.optional(z.string()),
		headshot: z.optional(z.object({ href: z.optional(z.string()) })),
	})),
}), {});

const RebuildSummarySchema = z.object({
	plays: z.optional(z.catch(z.array(PlaySchema), [])),
	drives: z.optional(z.catch(z.object({
		previous: z.optional(z.array(DriveSchema)),
		current: z.optional(DriveSchema),
	}), {})),
	winprobability: z.optional(z.catch(z.array(z.catch(z.object({
		playId: z.optional(espnNumericText),
		homeWinPercentage: z.optional(z.number()),
	}), {})), [])),
	rosters: z.optional(z.catch(z.array(z.catch(z.object({ roster: z.optional(z.array(RosterEntrySchema)) }), {})), [])),
});

type Play = z.infer<typeof PlaySchema>;
type Drive = z.infer<typeof DriveSchema>;
type Spot = z.infer<typeof SpotSchema>;
type RebuildSummary = z.infer<typeof RebuildSummarySchema>;

interface SourcePlay extends Play {
	drive?: Drive;
}

interface Row {
	at: number;
	progress: number;
	period: number;
	play: SourcePlay;
}

interface Moment {
	score: Scoreline;
	period: number;
	clock: string;
	onBreak?: boolean;
	inning?: string;
	hits?: Scoreline;
	situation?: EspnSituation;
}

interface Reveal {
	at: number;
	moment: Moment;
}

interface Source {
	finalGame: Game;
	allRows: Row[];
	winProbability: (play: Play) => number | undefined;
}

const nilNil: Scoreline = { home: 0, away: 0 };
const openingGraceSeconds = 120;
const leastUsableShare = 0.85;
const finalDelayMs = 1_000;

// Quirk: Football and baseball stamp a play when the ball is snapped or pitched, so its result has to wait
// for the play to finish. 9 in 10 college plays are over within 11 seconds of game clock.
const footballPlayMs = 12_000;
const baseballPlayMs = 8_000;

const sameScore = (a: Scoreline, b: Scoreline): boolean => a.home === b.home && a.away === b.away;
const typeOf = (play: Play): string => (play.type?.text ?? '').trim();
const periodEnd = /^(end period|period end|end of half|end of regulation)$/i;
const scoreOn = (play: Play): Scoreline => ({ home: play.homeScore ?? 0, away: play.awayScore ?? 0 });
const isShootout = (play: Play): boolean => play.period?.displayValue === 'SO';

const sourcePlays = (summary: RebuildSummary, isFootball: boolean): SourcePlay[] => {
	if (!isFootball) return summary.plays ?? [];
	const { previous = [], current } = summary.drives ?? {};
	return [...previous, ...(current ? [current] : [])].flatMap(drive => (drive.plays ?? []).map(play => ({ ...play, drive })));
};

const progressOf = (play: Play, index: number, game: Game): number | undefined => {
	const period = play.period?.number;
	if (game.sportType === 'baseball') return index;
	const clock = play.clock?.displayValue;
	if (period === undefined || clock === undefined) return undefined;
	const seconds = parseClockToSeconds(clock);
	return period * 10_000 + (game.sportType === 'hockey' ? seconds : -seconds);
};

const toRows = (plays: SourcePlay[], game: Game): Row[] => plays.flatMap((play, index) => {
	const at = Date.parse(play.wallclock ?? '');
	const period = play.period?.number;
	const progress = progressOf(play, index, game);
	if (!Number.isFinite(at) || period === undefined || period < 1 || progress === undefined) return [];
	if (play.homeScore === undefined || play.awayScore === undefined) return [];
	return [{ at, period, progress, play }];
});

// Quirk: A play our sources correct later can keep the time of the correction, along with the score at that
// moment. The longest run of plays where real time and game time both move forward leaves those out.
const inBothOrders = <T extends Row>(rows: T[]): T[] => {
	const sorted = rows.toSorted((a, b) => a.at - b.at);
	const tails: number[] = [];
	const previous: number[] = [];
	sorted.forEach((row, index) => {
		let low = 0;
		let high = tails.length;
		while (low < high) {
			const middle = (low + high) >> 1;
			if (sorted[tails[middle]!]!.progress <= row.progress) low = middle + 1;
			else high = middle;
		}
		previous[index] = low > 0 ? tails[low - 1]! : -1;
		tails[low] = index;
	});
	const kept: T[] = [];
	for (let index = tails.at(-1) ?? -1; index >= 0; index = previous[index]!) kept.unshift(sorted[index]!);
	return kept;
};

const pointsOn = (play: Play): number | undefined => {
	switch (play.scoringType?.name) {
		case 'touchdown': return 6 + (play.pointAfterAttempt?.value ?? 0);
		case 'field-goal': return 3;
		case 'safety': return 2;
		default: return play.scoreValue || undefined;
	}
};

const leadsTo = (score: Scoreline, play: Play, points: number): boolean => {
	const after = scoreOn(play);
	return score.home <= after.home && score.away <= after.away && score.home + score.away + points === after.home + after.away;
};

// Quirk: A play that scores nothing can carry the score of a free throw that comes after it, or one that was
// already taken back. It only counts when the next scoring play builds on it.
const settleScores = (rows: Row[], allRows: Row[]): Scoreline[] => {
	const scoringRows = allRows.filter(row => row.play.scoringPlay && !isShootout(row.play));
	const isStillToCome = (row: Row): boolean => scoringRows.some(scoring => (
		scoring.at > row.at && scoring.progress >= row.progress && sameScore(scoreOn(scoring.play), scoreOn(row.play))
	));
	const upcoming: (Play | undefined)[] = [];
	let shown = nilNil;
	let nextScoring: Play | undefined;
	for (let index = rows.length - 1; index >= 0; index--) {
		upcoming[index] = nextScoring;
		const { play } = rows[index]!;
		if (play.scoringPlay && !isShootout(play)) nextScoring = play;
	}
	const counts = (index: number): boolean => {
		const { play } = rows[index]!;
		const next = rows[index + 1]?.play;
		const scoring = upcoming[index];
		const points = scoring && pointsOn(scoring);
		if (play.scoringPlay || !next) return true;
		if (!sameScore(scoreOn(play), shown) && isStillToCome(rows[index]!)) return false;
		if (!scoring) return sameScore(scoreOn(play), scoreOn(rows.findLast(row => !isShootout(row.play))!.play));
		return points === undefined
			? next !== scoring && sameScore(scoreOn(next), scoreOn(play))
			: leadsTo(scoreOn(play), scoring, points);
	};
	return rows.map(({ play }, index) => {
		if (!isShootout(play) && counts(index)) shown = scoreOn(play);
		return shown;
	});
};

const revealAt = (rows: Row[], index: number, delayMs: number): number => {
	const { at } = rows[index]!;
	const next = rows.slice(index + 1).find(row => row.at > at);
	return Math.min(at + delayMs, next?.at ?? Infinity);
};

const lastPlayOf = (play: Play, teamId: string | undefined, probability: number | undefined): EspnLastPlay => ({
	id: play.id,
	type: { text: typeOf(play) },
	text: play.text,
	scoreValue: play.scoringPlay ? play.scoreValue : 0,
	...(teamId ? { team: { id: teamId } } : {}),
	probability: probability === undefined ? undefined : { homeWinPercentage: probability },
});

const goesOn = (period: number, score: Scoreline, game: Game): boolean => (
	period < leagueConfigMap[game.league].regularPeriods || score.home === score.away
);

const hockeyPeriodSeconds = (period: number, game: Game): number => (
	period > 3 && !playsOvertimeUntilAGoal(game) ? 300 : 1200
);

const fullClockSeconds = (period: number, game: Game): number => {
	if (game.sportType === 'hockey') return hockeyPeriodSeconds(period, game);
	const { regularPeriods, periodDurationSecs } = leagueConfigMap[game.league];
	return game.sportType === 'basketball' && period > regularPeriods ? 300 : periodDurationSecs;
};

const asClock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

const clockOn = ({ play, period }: Row, game: Game): string => {
	const stated = play.clock?.displayValue ?? '0:00';
	if (game.sportType !== 'hockey') return stated;
	return isShootout(play) ? '0:00' : asClock(Math.max(0, hockeyPeriodSeconds(period, game) - parseClockToSeconds(stated)));
};

const readClockSport = (rows: Row[], source: Source): Reveal[] => {
	const { finalGame, winProbability, allRows } = source;
	const scores = settleScores(rows, allRows);
	const reveals: Reveal[] = [];
	let probability: number | undefined;
	let breakAfter: number | undefined;
	rows.forEach((row, index) => {
		const { play, period, at } = row;
		const score = scores[index]!;
		const clock = clockOn(row, finalGame);
		probability = winProbability(play) ?? probability;
		const isWaiting = period === breakAfter
			|| (finalGame.sportType === 'basketball' && parseClockToSeconds(clock) === fullClockSeconds(period, finalGame));
		if (breakAfter !== undefined && isWaiting) return;
		breakAfter = periodEnd.test(typeOf(play)) && !isShootout(play) && goesOn(period, score, finalGame) ? period : undefined;
		reveals.push({ at, moment: {
			score, period, clock,
			onBreak: breakAfter !== undefined,
			situation: { lastPlay: lastPlayOf(play, play.team?.id, probability) },
		} });
	});
	return reveals;
};

const redZoneYards = 20;

const spotSituation = (spot: Spot | undefined, homeId: string): EspnSituation => {
	const { down, distance, yardLine, possessionText } = spot ?? {};
	const hasDown = down !== undefined && down >= 1;
	const toGo = yardLine === undefined ? undefined : spot?.team?.id === homeId ? 100 - yardLine : yardLine;
	return {
		down, distance, yardLine,
		shortDownDistanceText: hasDown ? spot?.shortDownDistanceText : undefined,
		possessionText,
		possession: spot?.team?.id,
		isRedZone: hasDown && toGo !== undefined && toGo <= redZoneYards,
	};
};

const withoutTry = (text: string | undefined): string | undefined => (
	/^[\s\S]*?\b(?:touchdown|for a TD)\b/i.exec(text ?? '')?.[0] ?? text?.replace(/\s*\([^()]*\)\s*$/, '')
);

const footballStoppage = /timeout|warning|^end /i;
const beforeTheTry = /^(timeout|penalty)$/i;
const timeoutCall = /^timeout #(\d) by ([a-z]+)/i;
const timeoutsPerHalf = 3;
const regularSeasonOvertimeTimeouts = 2;

// Quirk: College football files TV timeouts under a team's name, so only the NFL's numbered calls can be counted.
const countTimeouts = (rows: Row[], game: Game): (Scoreline | undefined)[] => {
	if (game.league !== 'nfl') return rows.map(() => undefined);
	const sides = new Map([[game.homeTeam.abbreviation, 'home' as const], [game.awayTeam.abbreviation, 'away' as const]]);
	let half = 1;
	let left: Scoreline = { home: timeoutsPerHalf, away: timeoutsPerHalf };
	let isReadable = true;
	const counts = rows.map(({ play, period }) => {
		const nextHalf = period > 4 ? 3 : period > 2 ? 2 : 1;
		if (nextHalf !== half) {
			const allowed = nextHalf === 3 && !game.isPostseason ? regularSeasonOvertimeTimeouts : timeoutsPerHalf;
			left = { home: allowed, away: allowed };
			half = nextHalf;
		}
		if (/^timeout$/i.test(typeOf(play))) {
			const call = timeoutCall.exec(play.text?.trim() ?? '');
			const side = sides.get(call?.[2] ?? '');
			if (side) left = { ...left, [side]: Math.max(0, Math.min(left[side] - 1, timeoutsPerHalf - Number(call![1]))) };
			else isReadable = false;
		}
		return left;
	});
	return isReadable ? counts : rows.map(() => undefined);
};

const snapClock = ({ play }: Row, shown: string): string => {
	const ended = play.clock?.displayValue ?? '0:00';
	const printed = /^\s*\((\d{1,2}:\d{2})\)/.exec(play.text ?? '')?.[1];
	if (!printed) return ended;
	const seconds = parseClockToSeconds(printed);
	return seconds >= parseClockToSeconds(ended) && seconds <= parseClockToSeconds(shown) ? printed : ended;
};

const readFootball = (rows: Row[], source: Source): Reveal[] => {
	const { finalGame, winProbability, allRows } = source;
	const scores = settleScores(rows, allRows);
	const timeouts = countTimeouts(rows, finalGame);
	const homeId = finalGame.homeTeam.id;
	const reveals: Reveal[] = [];
	let shown = nilNil;
	let isTryPending = false;
	let probability: number | undefined;
	let lastPlay: EspnLastPlay | undefined;
	let shownClock = asClock(fullClockSeconds(1, finalGame));
	rows.forEach((row, index) => {
		const { play, period, at } = row;
		const type = typeOf(play);
		const settled = scores[index]!;
		const before = scores[index - 1] ?? nilNil;
		const isStoppage = footballStoppage.test(type);
		const clock = play.clock?.displayValue ?? '0:00';
		const left = timeouts[index];
		const timeoutsLeft = { homeTimeouts: left?.home, awayTimeouts: left?.away };
		const driveStart = play.drive?.start?.yardLine;

		if (period !== rows[index - 1]?.period) shownClock = asClock(fullClockSeconds(period, finalGame));
		if (!isStoppage) {
			const isSameDrive = rows[index - 1]?.play.drive === play.drive;
			reveals.push({ at, moment: {
				score: shown, period, clock: snapClock(row, shownClock),
				situation: {
					...spotSituation(play.start, homeId), ...timeoutsLeft,
					...(lastPlay ? { lastPlay: { ...lastPlay, drive: isSameDrive ? { start: { yardLine: driveStart } } : undefined } } : {}),
				},
			} });
		}

		const gained = { home: settled.home - before.home, away: settled.away - before.away };
		const isTouchdown = play.scoringPlay === true && play.scoringType?.name === 'touchdown';
		const includesTry = isTouchdown && Math.max(gained.home, gained.away) > 6;
		if (isTouchdown) {
			shown = includesTry ? { home: before.home + Math.min(gained.home, 6), away: before.away + Math.min(gained.away, 6) } : settled;
			isTryPending = true;
		} else if (!isTryPending || !beforeTheTry.test(type)) {
			shown = settled;
			isTryPending = false;
		}
		if (!isTryPending) probability = winProbability(play) ?? probability;
		lastPlay = {
			...lastPlayOf(isTouchdown ? { ...play, text: withoutTry(play.text) } : play, play.end?.team?.id ?? play.start?.team?.id, probability),
			drive: { start: { yardLine: driveStart } },
		};
		shownClock = clock;
		reveals.push({ at: isStoppage ? at : revealAt(rows, index, footballPlayMs), moment: {
			score: shown, period, clock,
			onBreak: periodEnd.test(type) && goesOn(period, shown, finalGame),
			situation: { ...spotSituation(play.end, homeId), ...timeoutsLeft, lastPlay },
		} });
	});
	return reveals;
};

const halfLabels: Record<string, string> = { Top: 'Top', Mid: 'Mid', Middle: 'Mid', Bottom: 'Bot', End: 'End' };
const hitTypes = new Set(['single', 'double', 'triple', 'home-run', 'bunt-single', 'ground-rule-double']);
const runnerOutTypes = new Set(['caught-stealing', 'pick-off', 'pickoff-caught-stealing']);
const emptyBases = { onFirst: false, onSecond: false, onThird: false };
const noCount = { balls: 0, strikes: 0 };

const participantId = (play: Play, type: string): string | undefined => (
	play.participants?.find(person => person.type === type)?.athlete?.id
);

const readPlayers = (summary: RebuildSummary, plays: Play[]) => {
	const players = new Map<string, NonNullable<EspnSituationPlayer['athlete']>>();
	for (const play of plays) {
		const names = /^(.+?) pitches to (.+?)$/.exec(play.text?.trim() ?? '');
		const pitcher = participantId(play, 'pitcher');
		const batter = participantId(play, 'batter');
		if (names && pitcher) players.set(pitcher, { displayName: names[1] });
		if (names && batter) players.set(batter, { displayName: names[2] });
	}
	for (const { athlete, jersey, position } of (summary.rosters ?? []).flatMap(team => team.roster ?? [])) {
		if (!athlete?.id || !athlete.displayName) continue;
		players.set(athlete.id, {
			displayName: athlete.displayName, shortName: athlete.shortName, jersey,
			headshot: athlete.headshot?.href, position: position?.abbreviation,
		});
	}
	return (id: string | undefined): EspnSituationPlayer | undefined => {
		const athlete = id === undefined ? undefined : players.get(id);
		return athlete ? { playerId: id, athlete } : undefined;
	};
};

interface BaseballRow extends Row {
	moment: Moment;
	isResult: boolean;
}

// Quirk: Every pitch of an at-bat already carries the outs and score from the end of that at-bat, so the state
// is counted here from the results alone.
const readBaseballRows = (plays: SourcePlay[], summary: RebuildSummary, { finalGame, winProbability }: Omit<Source, 'allRows'>): BaseballRow[] => {
	const playerOf = readPlayers(summary, plays);
	const rowOf = new Map(toRows(plays, finalGame).map(row => [row.play, row]));
	const hits = { home: 0, away: 0 };
	let score = nilNil;
	let outs = 0;
	let half = '';
	let hasBatter = false;
	let atBat: Pick<EspnSituation, 'pitcher' | 'batter'> = {};
	let count = noCount;
	let probability: number | undefined;
	return plays.flatMap((play): BaseballRow[] => {
		const row = rowOf.get(play);
		const label = halfLabels[play.period?.type ?? ''];
		if (!row || !label) return [];
		const kind = play.type?.type;
		const result = play.alternativeType?.type;
		const inning = `${label} ${row.period}`;
		const isBreak = kind === 'end-inning';
		const isResult = kind === 'play-result';
		const isPitch = play.summaryType === 'P' && !/ball in play/i.test(play.text ?? '');
		if (inning !== half) {
			half = inning;
			outs = 0;
			hasBatter = false;
			atBat = {};
			count = noCount;
		}
		if (kind === 'start-batterpitcher') hasBatter = true;
		const endsAtBat = isResult && participantId(play, 'batter') !== undefined && result !== 'lineup-change';
		const batter = playerOf(participantId(play, 'batter'));
		if (batter) atBat = { pitcher: playerOf(participantId(play, 'pitcher')), batter };
		if (isPitch) count = { balls: Math.min(play.resultCount?.balls ?? 0, 3), strikes: Math.min(play.resultCount?.strikes ?? 0, 2) };
		else if (endsAtBat || kind === 'start-batterpitcher') count = noCount;
		if (endsAtBat) outs = play.outs ?? outs;
		else if (isResult && runnerOutTypes.has(result ?? '')) outs = Math.min(3, outs + 1);
		if (isResult && play.scoringPlay) score = scoreOn(play);
		if (isResult && hitTypes.has(result ?? '')) hits[label === 'Top' ? 'away' : 'home']++;
		probability = winProbability(play) ?? probability;

		const isShown = isBreak || isPitch || kind === 'start-inning' || kind === 'start-batterpitcher' || (isResult && (hasBatter || result !== 'lineup-change'));
		if (!isShown) return [];
		return [{ ...row, isResult: isResult || isBreak, moment: {
			score, inning, period: row.period, clock: '0:00', hits: { ...hits },
			situation: {
				...count, ...atBat, outs,
				...(isBreak ? emptyBases : { onFirst: Boolean(play.onFirst), onSecond: Boolean(play.onSecond), onThird: Boolean(play.onThird) }),
				lastPlay: lastPlayOf(play, play.team?.id, probability),
			},
		} }];
	});
};

const readBaseball = (rows: BaseballRow[], finalGame: Game): Reveal[] => {
	const last = rows.at(-1)?.moment.hits;
	const areHitsRight = last !== undefined && last.home === finalGame.homeTeam.hits && last.away === finalGame.awayTeam.hits;
	const played = rows.at(-1)?.play.type?.type === 'end-inning' ? rows.slice(0, -1) : rows;
	return played.map(({ at, moment, isResult }, index) => ({
		at: isResult ? revealAt(rows, index, baseballPlayMs) : at,
		moment: areHitsRight ? moment : { ...moment, hits: undefined },
	}));
};

const openingOf = (rows: Row[], game: Game): Reveal | undefined => {
	const first = rows[0];
	if (!first || first.period !== 1) return undefined;
	if (game.sportType === 'baseball') {
		if (first.play.period?.type !== 'Top' || first.play.type?.type !== 'start-inning') return undefined;
		return { at: first.at, moment: {
			score: nilNil, period: 1, clock: '0:00', inning: 'Top 1',
			...(game.homeTeam.hits === undefined ? {} : { hits: nilNil }),
			situation: { ...emptyBases, ...noCount, outs: 0 },
		} };
	}
	const full = fullClockSeconds(1, game);
	const played = full - parseClockToSeconds(clockOn(first, game));
	if (played > openingGraceSeconds) return undefined;
	return { at: first.at - played * 1000, moment: { score: nilNil, period: 1, clock: asClock(full) } };
};

const reachesFinal = (shown: Scoreline, rows: Row[], game: Game): boolean => {
	const final = { home: game.homeTeam.score, away: game.awayTeam.score };
	if (!rows.some(row => isShootout(row.play))) return sameScore(shown, final);
	return shown.home === shown.away
		&& Math.min(final.home, final.away) === shown.home
		&& Math.abs(final.home - final.away) === 1;
};

const coversEveryPeriod = (rows: Row[], game: Game): boolean => {
	const periods = new Set(rows.map(row => row.period));
	return Array.from({ length: game.period }, (_, index) => index + 1).every(period => periods.has(period));
};

const teamFields = ['id', 'name', 'nickname', 'shortName', 'abbreviation', 'logo', 'onColorLogos', 'color', 'alternateColor', 'rank', 'conferenceId'] as const;

const gameFields = [
	'id', 'league', 'sportType', 'venueName', 'venueLocation', 'startTime', 'broadcasts', 'tvNetworks', 'broadcastLogos', 'weather',
	'isPostseason', 'postseasonRound', 'postseasonLabel', 'isPreseason', 'doubleheaderGame', 'isMakeup',
	'collegeGroups', 'collegeTitleRound', 'collegeSeeded', 'neutralSite', 'conference',
] as const;

const pick = <T extends object, K extends keyof T>(source: T, keys: readonly K[]): Pick<T, K> => (
	Object.fromEntries(keys.filter(key => source[key] !== undefined).map(key => [key, source[key]])) as Pick<T, K>
);

const seriesBefore = ({ series, homeTeam, awayTeam }: Game): Pick<Game, 'series'> => {
	if (series?.kind !== 'playoff') return {};
	const homeWins = series.homeWins - (homeTeam.score > awayTeam.score ? 1 : 0);
	const awayWins = series.awayWins - (awayTeam.score > homeTeam.score ? 1 : 0);
	return homeWins >= 0 && awayWins >= 0 ? { series: { ...series, homeWins, awayWins } } : {};
};

const asCompetitor = (team: Team, homeAway: 'home' | 'away', { score, hits }: Moment): EspnCompetitor => ({
	id: team.id, homeAway, score: String(score[homeAway]), hits: hits?.[homeAway], errors: undefined, team: { displayName: team.name },
});

const liveTeam = ({ score, timeouts, hits }: Team) => ({ score, timeouts, ...(hits === undefined ? {} : { hits }) });

const createFrameBuilder = (finalGame: Game) => {
	const known = { ...pick(finalGame, gameFields), ...seriesBefore(finalGame) };
	const homeTeam = pick(finalGame.homeTeam, teamFields);
	const awayTeam = pick(finalGame.awayTeam, teamFields);
	return ({ at, moment }: Reveal): TapeFrame[] => {
		const event: EspnEvent = {
			id: finalGame.id,
			competitions: [{
				competitors: [asCompetitor(finalGame.homeTeam, 'home', moment), asCompetitor(finalGame.awayTeam, 'away', moment)],
				status: {
					period: moment.period,
					displayClock: moment.clock,
					type: { state: 'in', name: moment.onBreak ? 'STATUS_END_PERIOD' : 'STATUS_IN_PROGRESS', shortDetail: moment.inning },
				},
				situation: moment.situation,
				series: undefined, details: undefined, groups: undefined,
			}],
		};
		const live = parseEvent(event, finalGame.league);
		if (!live) return [];
		return [{ at, game: {
			...live, ...known,
			homeTeam: { ...homeTeam, ...liveTeam(live.homeTeam) },
			awayTeam: { ...awayTeam, ...liveTeam(live.awayTeam) },
		} }];
	};
};

const oneMomentPerTime = (reveals: Reveal[]): Reveal[] => reveals.reduce<Reveal[]>((kept, reveal) => {
	const latest = kept.at(-1);
	if (latest && reveal.at <= latest.at) kept[kept.length - 1] = { at: latest.at, moment: reveal.moment };
	else kept.push(reveal);
	return kept;
}, []);

const readWinProbability = (summary: RebuildSummary): Source['winProbability'] => {
	const byPlay = new Map((summary.winprobability ?? []).map(entry => [entry.playId, entry.homeWinPercentage]));
	return play => (play.id === undefined ? undefined : byPlay.get(play.id));
};

export const rebuildGame = (finalGame: Game, summary: unknown): TapeFrame[] | null => {
	if (finalGame.status !== 'post' || finalGame.disruption || !rebuildableLeagues.has(finalGame.league)) return null;
	const parsed = RebuildSummarySchema.safeParse(summary);
	if (!parsed.success) return null;

	const { sportType } = finalGame;
	const known = { finalGame, winProbability: readWinProbability(parsed.data) };
	const plays = sourcePlays(parsed.data, sportType === 'football');
	const candidates = sportType === 'baseball' ? readBaseballRows(plays, parsed.data, known) : toRows(plays, finalGame);
	const source: Source = { ...known, allRows: candidates };
	const rows = inBothOrders(candidates);
	const expected = sportType === 'baseball' ? candidates.length : plays.length;
	if (rows.length === 0 || rows.length < expected * leastUsableShare || !coversEveryPeriod(rows, finalGame)) return null;

	const opening = openingOf(rows, finalGame);
	if (!opening) return null;
	const reveals = sportType === 'baseball'
		? readBaseball(rows as BaseballRow[], finalGame)
		: sportType === 'football' ? readFootball(rows, source) : readClockSport(rows, source);
	const moments = [opening, ...oneMomentPerTime(reveals).filter(reveal => reveal.at > opening.at)];
	const last = moments.at(-1)!;
	if (!reachesFinal(last.moment.score, rows, finalGame)) return null;

	return [...moments.flatMap(createFrameBuilder(finalGame)), { at: last.at + finalDelayMs, game: finalGame }];
};
