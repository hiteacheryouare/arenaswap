import * as z from 'zod/mini';
import { playsOvertimeUntilAGoal } from '@arenaswap/core';
import type { Game, ScoringPlay, ScoringPlayKind } from '@arenaswap/core';
import { parseClockToSeconds } from './gameClock';

const SummaryScoringPlaySchema = z.catch(z.object({
	scoringPlay: z.optional(z.boolean()),
	homeScore: z.optional(z.number()),
	awayScore: z.optional(z.number()),
	team: z.optional(z.object({ id: z.optional(z.string()) })),
	type: z.optional(z.object({ text: z.optional(z.string()), type: z.optional(z.string()) })),
	alternativeType: z.optional(z.object({ type: z.optional(z.string()), abbreviation: z.optional(z.string()) })),
	scoringType: z.optional(z.object({ name: z.optional(z.string()) })),
	period: z.optional(z.object({ number: z.optional(z.number()), type: z.optional(z.string()), displayValue: z.optional(z.string()) })),
	clock: z.optional(z.object({ displayValue: z.optional(z.string()) })),
	participants: z.optional(z.array(z.object({
		type: z.optional(z.string()),
		athlete: z.optional(z.object({ shortName: z.optional(z.string()), displayName: z.optional(z.string()) })),
	}))),
}), {});

const SummaryScoringSchema = z.object({
	plays: z.optional(z.catch(z.array(SummaryScoringPlaySchema), [])),
	scoringPlays: z.optional(z.catch(z.array(SummaryScoringPlaySchema), [])),
});

type SummaryScoringPlay = z.infer<typeof SummaryScoringPlaySchema>;

type ScoringGame = Pick<Game, 'sportType' | 'league' | 'isPostseason' | 'postseasonLabel'>;

const footballKinds: Record<string, ScoringPlayKind> = {
	'touchdown': 'touchdown',
	'field-goal': 'fieldGoal',
	'safety': 'safety',
	'defensive-two-point-conversion': 'conversion',
};

const hockeyPeriodSeconds = 1200;
const hockeyRegularSeasonOvertimeSeconds = 300;

const surname = (athlete: { shortName?: string; displayName?: string } | undefined): string | undefined => (
	athlete?.shortName?.replace(/^\S+\.\s+/, '').trim() || athlete?.displayName?.trim() || undefined
);

const playsInnings = (sportType: Game['sportType']): boolean => sportType === 'baseball' || sportType === 'softball';

const isHomeRun = (play: SummaryScoringPlay): boolean => (
	play.alternativeType?.abbreviation === 'HR' || play.alternativeType?.type === 'home-run' || play.type?.type === 'home-run'
);

const kindOf = (play: SummaryScoringPlay, sportType: Game['sportType']): ScoringPlayKind | undefined => {
	switch (sportType) {
		case 'football': {
			const kind = footballKinds[play.scoringType?.name ?? ''];
			return kind === 'touchdown' && play.type?.text === 'Interception Return Touchdown' ? 'pickSix' : kind;
		}
		case 'baseball':
		case 'softball': return isHomeRun(play) ? 'homeRun' : 'runs';
		case 'basketball': return 'basket';
		case 'hockey': return play.period?.displayValue === 'SO' ? undefined : 'goal';
		default: return undefined;
	}
};

// Quirk: Hockey play clocks count up from the start of the period, while every clock we show counts down.
const hockeyClockLeft = (elapsed: string, period: number, game: ScoringGame): string | undefined => {
	const seconds = Math.round(parseClockToSeconds(elapsed));
	if (!Number.isFinite(seconds)) return undefined;
	const length = period > 3 && !playsOvertimeUntilAGoal(game) ? hockeyRegularSeasonOvertimeSeconds : hockeyPeriodSeconds;
	const left = Math.max(0, length - seconds);
	return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
};

const clockOf = (play: SummaryScoringPlay, game: ScoringGame): string | undefined => {
	const shown = play.clock?.displayValue?.trim();
	const period = play.period?.number;
	if (!shown || playsInnings(game.sportType)) return undefined;
	if (game.league === 'ncaaf' && period !== undefined && period > 4) return undefined;
	if (game.sportType === 'hockey' && period !== undefined) return hockeyClockLeft(shown, period, game);
	return shown;
};

const toScoringPlay = (play: SummaryScoringPlay, game: ScoringGame): ScoringPlay | undefined => {
	const teamId = play.team?.id;
	if (teamId === undefined || play.homeScore === undefined || play.awayScore === undefined) return undefined;
	const kind = kindOf(play, game.sportType);
	if (!kind) return undefined;
	const scorer = game.sportType === 'hockey' ? surname(play.participants?.find(person => person.type === 'scorer')?.athlete) : undefined;
	const clock = clockOf(play, game);
	return {
		teamId,
		homeScore: play.homeScore,
		awayScore: play.awayScore,
		kind,
		...(play.period?.number !== undefined ? { period: play.period.number } : {}),
		...(clock ? { clock } : {}),
		...(playsInnings(game.sportType) && play.period?.type ? { topOfInning: play.period.type === 'Top' } : {}),
		...(scorer ? { scorer } : {}),
	};
};

// Quirk: Some feeds flag pitches and shootout attempts as scoring plays, with scores that flicker or
// restart, so only a row that moves the score past every earlier row counts.
const onlyRisingScores = (plays: ScoringPlay[]): ScoringPlay[] => {
	let total = -1;
	return plays.filter(play => {
		const now = play.homeScore + play.awayScore;
		if (now <= total) return false;
		total = now;
		return true;
	});
};

const sameRally = (a: ScoringPlay, b: ScoringPlay): boolean => (
	a.teamId === b.teamId && a.period === b.period && a.topOfInning === b.topOfInning
);

const mergeRallies = (plays: ScoringPlay[]): ScoringPlay[] => plays.reduce<ScoringPlay[]>((merged, play) => {
	const previous = merged[merged.length - 1];
	if (previous && sameRally(previous, play)) merged[merged.length - 1] = { ...play, kind: 'runs' };
	else merged.push(play);
	return merged;
}, []);

export const readScoringPlays = (summary: unknown, game: ScoringGame): ScoringPlay[] | undefined => {
	if (game.sportType === 'soccer') return undefined;
	const parsed = SummaryScoringSchema.safeParse(summary);
	if (!parsed.success) return undefined;
	const source = game.sportType === 'football' ? parsed.data.scoringPlays : parsed.data.plays?.filter(play => play.scoringPlay === true);
	if (!source) return undefined;
	const plays = onlyRisingScores(source.flatMap(play => toScoringPlay(play, game) ?? []));
	return playsInnings(game.sportType) ? mergeRallies(plays) : plays;
};

export const goalEventPlays = (game: Pick<Game, 'homeTeam' | 'awayTeam' | 'goalEvents'>): ScoringPlay[] => {
	let home = 0;
	let away = 0;
	return (game.goalEvents ?? []).map(goal => {
		if (goal.teamId === game.homeTeam.id) home++;
		else away++;
		return {
			teamId: goal.teamId,
			homeScore: home,
			awayScore: away,
			kind: 'goal',
			minute: goal.minute,
			...(goal.addedMinutes ? { addedMinutes: goal.addedMinutes } : {}),
			...(goal.player ? { scorer: goal.player } : {}),
			...(goal.ownGoal ? { ownGoal: true } : {}),
			...(goal.penalty ? { penalty: true } : {}),
		};
	});
};
