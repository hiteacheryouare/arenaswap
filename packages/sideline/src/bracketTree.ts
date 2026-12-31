import type { BracketMatchup, BracketRound, BracketRoundKey, BracketSeries, BracketSlot, BracketTeam } from './bracket';
import type { BracketRow, BracketSide } from './bracketSchemas';

export interface ContestSide {
	team?: BracketTeam;
	score?: number;
	wins?: number;
	winner: boolean;
}

export interface Contest {
	stage: string;
	gameIds: string[];
	status: BracketMatchup['status'];
	startTime?: string;
	label?: string;
	sides: ContestSide[];
	series?: BracketSeries;
	order: number;
	linked?: boolean;
}

export type NodeInput = { leaf: string } | { from: string } | { bye: true };

export interface TreeNode {
	id: string;
	stage: string;
	inputs: [NodeInput, NodeInput];
}

export interface ResolvedNode {
	matchup: BracketMatchup;
	winner?: BracketTeam;
	possible: Set<string>;
}

export interface ResolveOptions {
	leafGames?: ReadonlyMap<string, string>;
	bestOf?: (stage: string) => number | undefined;
	undecidedFeeders?: ReadonlySet<string>;
	projectedLeaves?: boolean;
}

interface InputInfo {
	slot: BracketSlot;
	ids: Set<string>;
	bye: boolean;
}

export const startOfRow = (row: Pick<BracketRow, 'date'>): number => {
	const ms = Date.parse(row.date ?? '');
	return Number.isFinite(ms) ? ms : Number.MAX_SAFE_INTEGER;
};

export const winnerSideOf = (row: Pick<BracketRow, 'state' | 'sides'>): BracketSide | undefined => {
	if (row.state !== 'post') return undefined;
	const flagged = row.sides.find(side => side.winner);
	if (flagged) return flagged;
	const [first, second] = row.sides;
	if (first?.score === undefined || second?.score === undefined || first.score === second.score) return undefined;
	return first.score > second.score ? first : second;
};

export const gameContest = (
	row: BracketRow,
	stage: string,
	teamOf: (side: BracketSide) => BracketTeam | undefined,
	extras: { label?: string; order?: number } = {},
): Contest => {
	const winner = winnerSideOf(row);
	return {
		stage,
		gameIds: [row.id],
		status: row.state,
		startTime: row.date,
		label: extras.label,
		sides: row.sides.map(side => ({
			team: teamOf(side),
			score: side.score,
			winner: winner === side,
		})),
		order: extras.order ?? startOfRow(row),
		linked: extras.order !== undefined,
	};
};

const winsNeeded = (bestOf: number): number => Math.floor(bestOf / 2) + 1;

export const seriesContest = (
	rows: BracketRow[],
	stage: string,
	teamOf: (side: BracketSide) => BracketTeam | undefined,
	fallbackBestOf: number | undefined,
): Contest => {
	const games = [...rows].toSorted((a, b) => startOfRow(a) - startOfRow(b));
	const latest = games[games.length - 1] as BracketRow;
	const bestOf = games.find(g => g.seriesTotal)?.seriesTotal ?? fallbackBestOf ?? 7;
	const winsOf = new Map<string, number>();
	for (const game of games) {
		const winner = winnerSideOf(game);
		if (winner) winsOf.set(winner.teamId, (winsOf.get(winner.teamId) ?? 0) + 1);
	}
	const sides = latest.sides.map((side): ContestSide => ({
		team: teamOf(side),
		wins: winsOf.get(side.teamId) ?? 0,
		winner: false,
	}));
	const clinched = sides.filter(side => (side.wins ?? 0) >= winsNeeded(bestOf));
	const leader = [...sides].toSorted((a, b) => (b.wins ?? 0) - (a.wins ?? 0))[0];
	const decided = clinched[0] ?? (games.some(g => g.seriesCompleted) && games.every(g => g.state === 'post') ? leader : undefined);
	if (decided) decided.winner = true;
	const played = games.filter(g => g.state === 'post');
	const nextUnplayed = games.find(g => g.state !== 'post');
	const status: Contest['status'] = decided ? 'post' : games.some(g => g.state === 'in') || played.length > 0 ? 'in' : 'pre';
	return {
		stage,
		gameIds: games.map(g => g.id),
		status,
		startTime: (nextUnplayed ?? latest).date,
		sides,
		series: {
			bestOf,
			games: games.map(g => {
				const winner = winnerSideOf(g);
				return { gameId: g.id, ...(winner ? { winnerTeamId: winner.teamId } : {}) };
			}),
		},
		order: startOfRow(games[0] as BracketRow),
	};
};

const slotIds = (slot: BracketSlot): Set<string> => {
	if (slot.kind === 'team') return new Set([slot.team.id]);
	if (slot.kind === 'pending') return new Set(slot.teams.map(team => team.id));
	return new Set();
};

const knownIds = (contest: Contest): string[] => contest.sides.flatMap(side => (side.team ? [side.team.id] : []));

const fitsNode = (contest: Contest, infos: [InputInfo, InputInfo]): boolean => {
	const known = knownIds(contest);
	if (known.length === 0) return false;
	return known.every(id => infos[0].ids.has(id) || infos[1].ids.has(id));
};

const slotFromSide = (side: ContestSide, decided: boolean): BracketSlot => {
	const team = side.team as BracketTeam;
	return {
		kind: 'team',
		team,
		...(side.score !== undefined ? { score: side.score } : {}),
		...(side.wins !== undefined ? { seriesWins: side.wins } : {}),
		...(decided ? { outcome: side.winner ? 'won' as const : 'lost' as const } : {}),
	};
};

export const resolveTree = (
	nodes: TreeNode[],
	leaves: ReadonlyMap<string, BracketSlot>,
	contests: Contest[],
	options: ResolveOptions = {},
): Map<string, ResolvedNode> => {
	const resolved = new Map<string, ResolvedNode>();

	const infoOf = (input: NodeInput): InputInfo => {
		if ('bye' in input) return { slot: { kind: 'bye' }, ids: new Set(), bye: true };
		if ('leaf' in input) {
			const slot = leaves.get(input.leaf) ?? { kind: 'tbd' as const };
			return { slot, ids: slotIds(slot), bye: false };
		}
		const feeder = resolved.get(input.from);
		if (!feeder) return { slot: { kind: 'tbd' }, ids: new Set(), bye: false };
		if (feeder.winner && !options.undecidedFeeders?.has(input.from)) {
			return { slot: { kind: 'team', team: feeder.winner }, ids: new Set([feeder.winner.id]), bye: false };
		}
		return { slot: { kind: 'tbd' }, ids: feeder.possible, bye: false };
	};

	const settle = (node: TreeNode, infos: [InputInfo, InputInfo], contest: Contest | undefined): void => {
		const [a, b] = infos;
		const possible = new Set([...a.ids, ...b.ids]);
		const bestOf = a.bye || b.bye ? undefined : options.bestOf?.(node.stage);
		const decidedSide = contest?.sides.find(side => side.winner);
		const decided = decidedSide !== undefined;
		const isProjected = options.projectedLeaves === true && contest?.sides.some(side => !side.team) === true;
		const slotFor = (info: InputInfo, input: NodeInput): BracketSlot => {
			const side = contest?.sides.find(s => s.team && info.ids.has(s.team.id));
			if (side?.team) return slotFromSide(side, decided);
			return isProjected && 'leaf' in input ? { kind: 'tbd' } : info.slot;
		};
		const feederGameIds = node.inputs.flatMap(input => ('leaf' in input && options.leafGames?.get(input.leaf)) || []);
		const byeInfo = a.bye ? b : b.bye ? a : undefined;
		const keeper = a.bye ? b : a;
		const matchup: BracketMatchup = {
			id: node.id,
			gameIds: contest?.gameIds ?? [],
			status: contest?.status ?? 'pre',
			...(contest?.startTime ? { startTime: contest.startTime } : {}),
			...(contest?.label ? { label: contest.label } : {}),
			...(feederGameIds.length > 0 ? { feederGameIds } : {}),
			slots: [slotFor(a, node.inputs[0]), slotFor(b, node.inputs[1])],
			...(contest?.series
				? { series: contest.series }
				: bestOf ? { series: { bestOf, games: [] } } : {}),
		};
		const winner = byeInfo && keeper.slot.kind === 'team'
			? keeper.slot.team
			: decidedSide?.team;
		resolved.set(node.id, { matchup, winner, possible });
	};

	const byStage = new Map<string, Contest[]>();
	for (const contest of contests) byStage.set(contest.stage, [...(byStage.get(contest.stage) ?? []), contest]);

	let index = 0;
	while (index < nodes.length) {
		const stage = (nodes[index] as TreeNode).stage;
		const batch: TreeNode[] = [];
		while (index < nodes.length && (nodes[index] as TreeNode).stage === stage) {
			batch.push(nodes[index] as TreeNode);
			index += 1;
		}
		const pool = byStage.get(stage) ?? [];
		const claimed = new Set<Contest>();
		const entries = batch.map(node => {
			const infos = node.inputs.map(infoOf) as [InputInfo, InputInfo];
			const hasBye = infos[0].bye || infos[1].bye;
			const contest = hasBye ? undefined : pool.find(c => !claimed.has(c) && fitsNode(c, infos));
			if (contest) claimed.add(contest);
			return { node, infos, hasBye, contest };
		});
		const unplaced = pool.filter(c => !claimed.has(c) && knownIds(c).length === 0);
		const open = entries.filter(entry => !entry.hasBye && !entry.contest);
		const linked = unplaced.filter(c => c.linked).toSorted((x, y) => x.order - y.order);
		const lone = unplaced.length === 1 && open.length === 1 ? unplaced : [];
		const placeable = linked.length > 0 ? linked : lone;
		for (const entry of open) entry.contest = placeable.shift();
		for (const entry of entries) settle(entry.node, entry.infos, entry.contest);
	}
	return resolved;
};

export interface RoundLayout {
	key: BracketRoundKey;
	nodeIds: string[];
}

export const toRounds = (resolved: ReadonlyMap<string, ResolvedNode>, layout: RoundLayout[]): BracketRound[] => (
	layout.map(round => ({
		key: round.key,
		matchups: round.nodeIds.map(id => (resolved.get(id) as ResolvedNode).matchup),
	}))
);

export const seededTeam = (team: BracketTeam | undefined, seed: number | undefined): BracketTeam | undefined => (
	team && seed !== undefined ? { ...team, seed } : team
);

export const feeders = (prefix: string, count: number): [NodeInput, NodeInput][] => (
	Array.from({ length: count }, (_, i): [NodeInput, NodeInput] => [{ from: `${prefix}:${2 * i}` }, { from: `${prefix}:${2 * i + 1}` }])
);

export const nodesFor = (prefix: string, stage: string, inputs: [NodeInput, NodeInput][]): TreeNode[] => (
	inputs.map((pair, i) => ({ id: `${prefix}:${i}`, stage, inputs: pair }))
);
