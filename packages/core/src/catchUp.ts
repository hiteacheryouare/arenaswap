import { isObjectRecord } from './typeGuards';
import type { CatchUp, CatchUpPlay, Game, LeagueId, LeftGame, Scoreline, ScoringPlay, ScoringPlayKind, ScoringRun } from './types';

export const catchUpShownPlays = 3;

const namedRunPoints: Partial<Record<LeagueId, number>> = {
	nba: 12,
	ncaaw: 12,
	wnba: 10,
	ncaab: 10,
	olybkm: 10,
	olybkw: 10,
};

const totalOf = (score: Scoreline): number => score.home + score.away;

const leaderOf = (score: Scoreline): number => Math.sign(score.home - score.away);

const scorelineOf = (play: ScoringPlay): Scoreline => ({ home: play.homeScore, away: play.awayScore });

export const scorelineOfGame = (game: Pick<Game, 'homeTeam' | 'awayTeam'>): Scoreline => ({
	home: game.homeTeam.score,
	away: game.awayTeam.score,
});

export const leaveGame = (game: Pick<Game, 'homeTeam' | 'awayTeam'>, leftAt: number): LeftGame => ({
	...scorelineOfGame(game),
	leftAt,
});

const between = (score: Scoreline, from: Scoreline, to: Scoreline): boolean => (
	score.home >= from.home && score.away >= from.away
	&& score.home <= to.home && score.away <= to.away
	&& totalOf(score) > totalOf(from)
);

export const playsSince = (plays: readonly ScoringPlay[], from: Scoreline, to: Scoreline): ScoringPlay[] => (
	plays.filter(play => between(scorelineOf(play), from, to))
);

export const playsReach = (plays: readonly ScoringPlay[], to: Scoreline): boolean => (
	plays.some(play => play.homeScore === to.home && play.awayScore === to.away)
);

const weigh = (plays: readonly ScoringPlay[], from: Scoreline): CatchUpPlay[] => {
	let before = from;
	return plays.map(scored => {
		const after = scorelineOf(scored);
		const points = totalOf(after) - totalOf(before);
		const play: CatchUpPlay = leaderOf(after) === leaderOf(before) ? { ...scored, points } : { ...scored, points, swing: true };
		before = after;
		return play;
	});
};

export const countLeadChanges = (plays: readonly ScoringPlay[], from: Scoreline): number => {
	let leader = leaderOf(from);
	let changes = 0;
	for (const play of plays) {
		const now = leaderOf(scorelineOf(play));
		if (now === 0) continue;
		if (leader !== 0 && now !== leader) changes++;
		leader = now;
	}
	return changes;
};

export const longestRun = (plays: readonly CatchUpPlay[]): ScoringRun | undefined => {
	let best: ScoringRun | undefined;
	let current: ScoringRun | undefined;
	for (const play of plays) {
		current = current?.teamId === play.teamId ? { teamId: play.teamId, points: current.points + play.points } : { teamId: play.teamId, points: play.points };
		if (!best || current.points > best.points) best = current;
	}
	return best;
};

// Quirk: Our sources fold the kick after a touchdown into the touchdown's own row, so for anyone who left
// between the two, that row is worth only the kick.
const isKickAfterSeenTouchdown = (play: CatchUpPlay): boolean => (
	(play.kind === 'touchdown' || play.kind === 'pickSix') && play.points <= 2
);

const pickImportant = (plays: readonly CatchUpPlay[]): Pick<CatchUp, 'plays' | 'more'> => {
	const shown = plays
		.map((play, index) => ({ play, index }))
		.toSorted((a, b) => Number(b.play.swing ?? false) - Number(a.play.swing ?? false) || b.play.points - a.play.points || b.index - a.index)
		.slice(0, catchUpShownPlays)
		.toSorted((a, b) => a.index - b.index)
		.map(({ play }) => play);
	return { plays: shown, more: plays.length - shown.length };
};

const basketballCatchUp = (game: Pick<Game, 'id' | 'league'>, from: Scoreline, to: Scoreline, known: CatchUpPlay[] | undefined): CatchUp => {
	const tally: CatchUp = { gameId: game.id, from, to, plays: [], more: 0 };
	if (!known) return tally;
	const leadChanges = countLeadChanges(known, from);
	if (leadChanges > 0) return { ...tally, leadChanges };
	const run = longestRun(known);
	const threshold = namedRunPoints[game.league];
	return run && threshold !== undefined && run.points >= threshold ? { ...tally, run } : tally;
};

export const buildCatchUp = (
	game: Pick<Game, 'id' | 'league' | 'sportType' | 'homeTeam' | 'awayTeam'>,
	left: Scoreline,
	plays: readonly ScoringPlay[] | undefined,
): CatchUp | undefined => {
	const to = scorelineOfGame(game);
	if (totalOf(to) <= totalOf(left) || to.home < left.home || to.away < left.away) return undefined;
	const from: Scoreline = { home: left.home, away: left.away };
	const known = plays && playsReach(plays, to) ? weigh(playsSince(plays, from, to), from) : undefined;
	if (game.sportType === 'basketball') return basketballCatchUp(game, from, to, known);
	const unseen = known?.filter(play => !isKickAfterSeenTouchdown(play)) ?? [];
	return { gameId: game.id, from, to, ...pickImportant(unseen) };
};

const scoringPlayKinds: readonly ScoringPlayKind[] = ['goal', 'touchdown', 'pickSix', 'fieldGoal', 'safety', 'conversion', 'runs', 'homeRun', 'basket'];

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0;

const isScoreline = (value: unknown): value is Scoreline => (
	isObjectRecord(value) && isCount(value.home) && isCount(value.away)
);

const isCatchUpPlay = (value: unknown): value is CatchUpPlay => (
	isObjectRecord(value)
	&& typeof value.teamId === 'string'
	&& isCount(value.homeScore) && isCount(value.awayScore) && isCount(value.points)
	&& scoringPlayKinds.includes(value.kind as ScoringPlayKind)
);

const isScoringRun = (value: unknown): value is ScoringRun => (
	isObjectRecord(value) && typeof value.teamId === 'string' && isCount(value.points)
);

export const normalizeCatchUp = (value: unknown): CatchUp | null => {
	if (!isObjectRecord(value) || typeof value.gameId !== 'string' || !isScoreline(value.from) || !isScoreline(value.to)) return null;
	if (!Array.isArray(value.plays) || !value.plays.every(isCatchUpPlay) || !isCount(value.more)) return null;
	return {
		gameId: value.gameId,
		from: value.from,
		to: value.to,
		plays: value.plays,
		more: value.more,
		...(isCount(value.leadChanges) ? { leadChanges: value.leadChanges } : {}),
		...(isScoringRun(value.run) ? { run: value.run } : {}),
	};
};

export const normalizeLeftGames = (value: unknown): Record<string, LeftGame> => {
	if (!isObjectRecord(value)) return {};
	return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, LeftGame] => (
		isScoreline(entry[1]) && typeof (entry[1] as { leftAt?: unknown }).leftAt === 'number'
	)));
};
