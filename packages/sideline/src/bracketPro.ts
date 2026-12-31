import { resolveLeagueLogoUrl } from '@arenaswap/core';
import type { Bracket, BracketKind, BracketRoundKey, BracketSlot, BracketTeam } from './bracket';
import type { BracketRow, BracketSide, StandingsConference, StandingsTeam } from './bracketSchemas';
import { feeders, gameContest, nodesFor, resolveTree, seededTeam, seriesContest, toRounds } from './bracketTree';
import type { Contest, NodeInput, RoundLayout, TreeNode } from './bracketTree';

export type ProKind = Extract<BracketKind, 'nfl' | 'nba' | 'nhl' | 'mlb'>;

interface ProFormat {
	title: string;
	seedCutoff: number;
	rounds: { key: BracketRoundKey; pattern: RegExp }[];
	bestOf?: (stage: string) => number | undefined;
}

const proFormats: Record<ProKind, ProFormat> = {
	nfl: {
		title: 'NFL Playoffs',
		seedCutoff: 7,
		rounds: [
			{ key: 'wildCard', pattern: /wild card/i },
			{ key: 'divisional', pattern: /divisional/i },
			{ key: 'conferenceFinal', pattern: /championship/i },
			{ key: 'final', pattern: /super bowl/i },
		],
	},
	nba: {
		title: 'NBA Playoffs',
		seedCutoff: 8,
		rounds: [
			{ key: 'final', pattern: /^NBA Finals/i },
			{ key: 'firstRound', pattern: /1st round/i },
			{ key: 'conferenceSemifinal', pattern: /semifinals/i },
			{ key: 'conferenceFinal', pattern: /finals/i },
		],
		bestOf: () => 7,
	},
	nhl: {
		title: 'Stanley Cup Playoffs',
		seedCutoff: 8,
		rounds: [
			{ key: 'final', pattern: /stanley cup final/i },
			{ key: 'firstRound', pattern: /1st round/i },
			{ key: 'conferenceSemifinal', pattern: /2nd round/i },
			{ key: 'conferenceFinal', pattern: /\bfinal\b/i },
		],
		bestOf: () => 7,
	},
	mlb: {
		title: 'MLB Postseason',
		seedCutoff: 6,
		rounds: [
			{ key: 'wildCard', pattern: /\b(?:alwc|nlwc)\b|wild card/i },
			{ key: 'divisionSeries', pattern: /\b(?:alds|nlds)\b|division series/i },
			{ key: 'championshipSeries', pattern: /\b(?:alcs|nlcs)\b|championship series/i },
			{ key: 'final', pattern: /world series/i },
		],
		bestOf: stage => (stage === 'wildCard' ? 3 : stage === 'divisionSeries' ? 5 : 7),
	},
};

const byeInput: NodeInput = { bye: true };

const leafOf = (conference: number, seed: number | undefined): NodeInput => ({ leaf: `${conference}:${seed ?? 0}` });

const seedPairs = (pairs: [number, number][], conference: number): [NodeInput, NodeInput][] => (
	pairs.map(([a, b]) => [leafOf(conference, a), leafOf(conference, b)])
);

const nbaFirstRound = [[1, 8], [4, 5], [3, 6], [2, 7]] satisfies [number, number][];

const bySeed = (a: StandingsTeam, b: StandingsTeam): number => (a.seed ?? 0) - (b.seed ?? 0);

const seedOf = (team: StandingsTeam | undefined) => team?.seed;

// Quirk: The top three of each division qualify, then the two best of the rest are the wild cards.
// The division winner with the better seed plays the worse wild card.
const nhlFirstRound = (conference: StandingsConference, index: number): [NodeInput, NodeInput][] => {
	const qualified = conference.teams.filter(t => t.seed !== undefined).toSorted(bySeed);
	const divisions = [...new Set(qualified.map(t => t.division))]
		.map(name => qualified.filter(t => t.division === name))
		.toSorted((a, b) => bySeed(a[0] as StandingsTeam, b[0] as StandingsTeam));
	const topThree = divisions.map(division => division.slice(0, 3));
	const wildCards = qualified.filter(t => !topThree.some(division => division.includes(t)));
	const [a, b] = topThree;
	return [
		[leafOf(index, seedOf(a?.[0])), leafOf(index, seedOf(wildCards[1]))],
		[leafOf(index, seedOf(a?.[1])), leafOf(index, seedOf(a?.[2]))],
		[leafOf(index, seedOf(b?.[0])), leafOf(index, seedOf(wildCards[0]))],
		[leafOf(index, seedOf(b?.[1])), leafOf(index, seedOf(b?.[2]))],
	];
};

const nflPairs: [number, number][] = [[2, 7], [3, 6], [4, 5]];

// Quirk: After the Wild Card round the NFL reseeds: the #1 seed plays the lowest seed left, and the
// other two winners play each other. A #7 seed that wins is always the lowest, and a #6 seed is once
// the #7 seed is out, so the matchup can be settled before every game is final.
const topSeedOpponentPair = (seeds: readonly (number | undefined)[]): [number, number] | undefined => {
	const [twoSeven, threeSix, fourFive] = seeds;
	if (twoSeven === 7) return [2, 7];
	if (twoSeven === undefined) return undefined;
	if (threeSix === 6) return [3, 6];
	return threeSix !== undefined && fourFive !== undefined ? [4, 5] : undefined;
};

type SeedWinner = (pair: [number, number]) => number | undefined;

const nflOrder = (winnerSeedOf: SeedWinner): { pairs: [number, number][]; isSettled: boolean } => {
	const opponent = topSeedOpponentPair(nflPairs.map(winnerSeedOf));
	if (!opponent) return { pairs: [[4, 5], [2, 7], [3, 6]], isSettled: false };
	const others = nflPairs
		.filter(([top]) => top !== opponent[0])
		.toSorted((a, b) => (winnerSeedOf(a) ?? a[0]) - (winnerSeedOf(b) ?? b[0]));
	return { pairs: [opponent, ...others], isSettled: true };
};

const nflFirstRound = (index: number, winnerSeedOf: SeedWinner): [NodeInput, NodeInput][] => (
	[[leafOf(index, 1), byeInput], ...seedPairs(nflOrder(winnerSeedOf).pairs, index)]
);

// Quirk: A #2 or #3 seed that wins never meets the #1 seed, so only the other winners wait for reseeding.
const nflUndecidedFeeders = (index: number, winnerSeedOf: SeedWinner): string[] => {
	const { pairs, isSettled } = nflOrder(winnerSeedOf);
	if (isSettled) return [];
	return pairs.flatMap((pair, i) => ((winnerSeedOf(pair) ?? 0) > 3 ? [`${index}:wildCard:${i + 1}`] : []));
};

const mlbFirstRound = (index: number): [NodeInput, NodeInput][] => [
	[leafOf(index, 1), byeInput],
	...seedPairs([[4, 5], [3, 6]], index),
	[leafOf(index, 2), byeInput],
];

const idsOf = (rows: BracketRow[]): Map<string, BracketSide['team']> => {
	const teams = new Map<string, BracketSide['team']>();
	for (const row of rows) for (const side of row.sides) if (side.team) teams.set(side.teamId, side.team);
	return teams;
};

export const proBracket = (kind: ProKind, allRows: BracketRow[], conferences: StandingsConference[]): Bracket => {
	const format = proFormats[kind];
	const rows = allRows.filter(row => row.seasonType === 3);
	const stageOf = (row: BracketRow): BracketRoundKey | undefined => (
		row.headline ? format.rounds.find(round => round.pattern.test(row.headline as string))?.key : undefined
	);

	const eventTeams = idsOf(rows);
	const seedById = new Map<string, number>();
	const baseById = new Map<string, BracketTeam>();
	const leaves = new Map<string, BracketSlot>();
	conferences.forEach((conference, index) => {
		for (const entry of conference.teams) {
			baseById.set(entry.team.id, entry.team);
			if (entry.seed === undefined || entry.seed > format.seedCutoff) continue;
			seedById.set(entry.team.id, entry.seed);
			leaves.set(`${index}:${entry.seed}`, { kind: 'team', team: entry.team });
		}
	});
	const teamById = (id: string): BracketTeam | undefined => {
		const team = eventTeams.get(id) ?? baseById.get(id);
		return team ? seededTeam(team, seedById.get(id)) : undefined;
	};
	for (const [key, slot] of leaves) {
		if (slot.kind === 'team') leaves.set(key, { kind: 'team', team: teamById(slot.team.id) as BracketTeam });
	}
	const teamOf = (side: BracketSide): BracketTeam | undefined => (side.team ? teamById(side.teamId) : undefined);

	const contests: Contest[] = [];
	if (kind === 'nfl') {
		for (const row of rows) {
			const stage = stageOf(row);
			if (stage) contests.push(gameContest(row, stage, teamOf));
		}
	} else {
		const series = new Map<string, BracketRow[]>();
		for (const row of rows) {
			const stage = stageOf(row);
			if (!stage) continue;
			const key = `${stage}:${row.sides.map(side => side.teamId).toSorted().join(':')}`;
			series.set(key, [...(series.get(key) ?? []), row]);
		}
		for (const [key, group] of series) {
			const stage = key.slice(0, key.indexOf(':')) as BracketRoundKey;
			contests.push(seriesContest(group, stage, teamOf, format.bestOf?.(stage)));
		}
	}

	// Quirk: Until the field is set, the standings seed whoever would qualify today.
	conferences.forEach((conference, index) => {
		const teamIds = new Set(conference.teams.map(entry => entry.team.id));
		if (contests.some(contest => contest.sides.some(side => side.team && teamIds.has(side.team.id)))) return;
		for (const key of leaves.keys()) if (key.startsWith(`${index}:`)) leaves.delete(key);
	});

	const winnerSeedOf = (conference: number) => (pair: [number, number]): number | undefined => {
		const ids = pair.map(seed => (leaves.get(`${conference}:${seed}`) as { team?: BracketTeam } | undefined)?.team?.id);
		const contest = contests.find(c => c.stage === 'wildCard' && ids.every(id => c.sides.some(side => side.team?.id === id)));
		const winnerId = contest?.sides.find(side => side.winner)?.team?.id;
		return pair.find((_, i) => ids[i] === winnerId && winnerId !== undefined);
	};

	const keys = format.rounds.map(round => round.key);
	const conferenceKeys = (kind === 'nfl' || kind === 'mlb' ? keys : [keys[1], keys[2], keys[3]]).slice(0, 3) as BracketRoundKey[];
	const firstRoundFor = (index: number, conference: StandingsConference): [NodeInput, NodeInput][] => {
		if (kind === 'nfl') return nflFirstRound(index, winnerSeedOf(index));
		if (kind === 'mlb') return mlbFirstRound(index);
		if (kind === 'nhl') return nhlFirstRound(conference, index);
		return seedPairs(nbaFirstRound, index);
	};

	const nodes: TreeNode[] = [];
	const conferencesNodes = conferences.map((conference, index) => {
		let inputs = firstRoundFor(index, conference);
		return conferenceKeys.map((key, round) => {
			const prefix = `${index}:${key}`;
			const roundNodes = nodesFor(prefix, key, round === 0 ? inputs : feeders(`${index}:${conferenceKeys[round - 1]}`, inputs.length / 2));
			inputs = roundNodes.map(node => node.inputs);
			return roundNodes;
		});
	});
	const layout: RoundLayout[] = conferenceKeys.map((key, round) => {
		const roundNodes = conferencesNodes.flatMap(perConference => perConference[round] ?? []);
		nodes.push(...roundNodes);
		return { key, nodeIds: roundNodes.map(node => node.id) };
	});
	const finalInputs: [NodeInput, NodeInput] = [
		{ from: `0:${conferenceKeys[2]}:0` },
		{ from: `1:${conferenceKeys[2]}:0` },
	];
	nodes.push({ id: 'final:0', stage: 'final', inputs: finalInputs });
	layout.push({ key: 'final', nodeIds: ['final:0'] });

	const undecidedFeeders = new Set(kind === 'nfl' ? conferences.flatMap((_, index) => nflUndecidedFeeders(index, winnerSeedOf(index))) : []);
	const resolved = resolveTree(nodes, leaves, contests, { bestOf: format.bestOf, undecidedFeeders, projectedLeaves: true });
	return {
		kind,
		title: format.title,
		logo: resolveLeagueLogoUrl(kind),
		sections: [{ id: 'main', rounds: toRounds(resolved, layout) }],
	};
};
