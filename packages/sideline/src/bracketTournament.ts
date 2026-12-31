import { resolveLeagueLogoUrl } from '@arenaswap/core';
import type { Bracket, BracketRoundKey, BracketSection, BracketSlot, BracketTeam } from './bracket';
import type { BracketLink, BracketRow, BracketSide } from './bracketSchemas';
import { feeders, gameContest, nodesFor, resolveTree, seededTeam, startOfRow, toRounds, winnerSideOf } from './bracketTree';
import type { Contest, NodeInput, RoundLayout, TreeNode } from './bracketTree';

const byeInput: NodeInput = { bye: true };

const earliestSeeds = (rows: BracketRow[]): Map<string, number> => {
	const seeds = new Map<string, number>();
	for (const row of rows) {
		for (const side of row.sides) {
			if (side.rank !== undefined && !seeds.has(side.teamId)) seeds.set(side.teamId, side.rank);
		}
	}
	return seeds;
};

const cfpTournamentId = '98';
const ncaaTournamentId = '22';

const cfpRoundPatterns: { pattern: RegExp; key: BracketRoundKey }[] = [
	{ pattern: /\bfirst round\b/i, key: 'firstRound' },
	{ pattern: /\bquarterfinal\b/i, key: 'quarterfinal' },
	{ pattern: /\bsemifinal\b/i, key: 'semifinal' },
	{ pattern: /\bnational championship\b/i, key: 'championship' },
];

const bowlPattern = /\bat the (.+)$/i;
const bowlSponsor = /\s+pres(?:ented|\.)?\s+by\b.*$/i;
const bowlSuffix = /\s+(?:classic|game)$/i;

const bowlName = (headline: string | undefined): string | undefined => headline?.match(bowlPattern)?.[1]?.replace(bowlSponsor, '').replace(bowlSuffix, '').trim() || undefined;

const cfpFirstRound: [NodeInput, NodeInput][] = [
	[{ leaf: 'seed:4' }, byeInput],
	[{ leaf: 'seed:5' }, { leaf: 'seed:12' }],
	[{ leaf: 'seed:1' }, byeInput],
	[{ leaf: 'seed:8' }, { leaf: 'seed:9' }],
	[{ leaf: 'seed:3' }, byeInput],
	[{ leaf: 'seed:6' }, { leaf: 'seed:11' }],
	[{ leaf: 'seed:2' }, byeInput],
	[{ leaf: 'seed:7' }, { leaf: 'seed:10' }],
];

const cfpRows = (rows: BracketRow[]): BracketRow[] => rows.filter(row => row.tournamentId === cfpTournamentId);

const cfpStageOf = (row: BracketRow): BracketRoundKey | undefined => (
	cfpRoundPatterns.find(round => row.headline && round.pattern.test(row.headline))?.key
);

const hasNoKnownTeam = (row: BracketRow): boolean => row.sides.every(side => !side.team);

export const cfpPlaceholderIds = (rows: BracketRow[]): string[] => {
	const unplaced = cfpRows(rows).filter(row => cfpStageOf(row) === 'semifinal' && hasNoKnownTeam(row));
	return unplaced.length > 1 ? unplaced.map(row => row.id) : [];
};

export const cfpBracket = (allRows: BracketRow[], links: ReadonlyMap<string, number> = new Map()): Bracket => {
	const rows = cfpRows(allRows);
	const seedOf = earliestSeeds(rows);
	const teamOf = (side: BracketSide): BracketTeam | undefined => seededTeam(side.team, seedOf.get(side.teamId));

	const leaves = new Map<string, BracketSlot>();
	for (const row of rows) {
		for (const side of row.sides) {
			const team = teamOf(side);
			if (team && side.rank !== undefined) leaves.set(`seed:${side.rank}`, { kind: 'team', team });
		}
	}

	const contests: Contest[] = [];
	for (const row of rows) {
		const stage = cfpStageOf(row);
		if (!stage) continue;
		contests.push(gameContest(row, stage, teamOf, {
			label: stage === 'championship' ? undefined : bowlName(row.headline),
			order: links.get(row.id),
		}));
	}

	const nodes = [
		...nodesFor('cfp:firstRound', 'firstRound', cfpFirstRound),
		...nodesFor('cfp:quarterfinal', 'quarterfinal', feeders('cfp:firstRound', 4)),
		...nodesFor('cfp:semifinal', 'semifinal', feeders('cfp:quarterfinal', 2)),
		...nodesFor('cfp:championship', 'championship', feeders('cfp:semifinal', 1)),
	];
	const resolved = resolveTree(nodes, leaves, contests);
	const layout: RoundLayout[] = (['firstRound', 'quarterfinal', 'semifinal', 'championship'] as const).map(key => ({
		key,
		nodeIds: nodes.filter(node => node.stage === key).map(node => node.id),
	}));

	return {
		kind: 'cfp',
		title: 'College Football Playoff',
		logo: resolveLeagueLogoUrl('ncaaf'),
		sections: [{ id: 'main', rounds: toRounds(resolved, layout) }],
	};
};

type NcaaRound = 'firstFour' | 'firstRound' | 'secondRound' | 'sweet16' | 'elite8' | 'finalFour' | 'championship';

interface NcaaStage {
	region?: string;
	round: NcaaRound;
}

const ncaaHeadlinePattern = /^NCAA (?:Men|Women)'s Basketball Championship\s*-\s*(.+)$/i;

const ncaaRoundPatterns: { pattern: RegExp; round: NcaaRound }[] = [
	{ pattern: /first four/i, round: 'firstFour' },
	{ pattern: /1st round|first round/i, round: 'firstRound' },
	{ pattern: /2nd round|second round/i, round: 'secondRound' },
	{ pattern: /sweet 16/i, round: 'sweet16' },
	{ pattern: /elite 8/i, round: 'elite8' },
];

const ncaaRoundOrder: NcaaRound[] = ['firstFour', 'firstRound', 'secondRound', 'sweet16', 'elite8', 'finalFour', 'championship'];

// Quirk: The men's regions are "East Region"; the women's are "Regional 2 in Sacramento".
const readRegionName = (text: string): string => (
	text.match(/^(.*?)\s+Region$/i)?.[1] ?? text.match(/^(Regional \d+)/i)?.[1] ?? text
);

const readNcaaStage = (headline: string | undefined): NcaaStage | undefined => {
	const rest = headline?.match(ncaaHeadlinePattern)?.[1]?.trim();
	if (!rest) return undefined;
	if (/^final four$/i.test(rest)) return { round: 'finalFour' };
	if (/^national championship$/i.test(rest)) return { round: 'championship' };
	const [regionText, roundText] = rest.split(/\s+-\s+/);
	const round = ncaaRoundPatterns.find(r => roundText && r.pattern.test(roundText))?.round;
	return regionText && round ? { region: readRegionName(regionText), round } : undefined;
};

const fromRegion = (region: string | undefined): NodeInput => (region ? { from: `${region}:elite8:0` } : { leaf: 'missing' });

const firstRoundSeeds: [number, number][] = [[1, 16], [8, 9], [5, 12], [4, 13], [6, 11], [3, 14], [7, 10], [2, 15]];
const regionRounds = ['firstRound', 'secondRound', 'sweet16', 'elite8'] as const;

const slugOf = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const naturalOrder = (a: string, b: string): number => a.localeCompare(b, 'en', { numeric: true });

interface StagedRow {
	row: BracketRow;
	stage: NcaaStage;
}

const byRound = (a: StagedRow, b: StagedRow) => (
	ncaaRoundOrder.indexOf(a.stage.round) - ncaaRoundOrder.indexOf(b.stage.round) || startOfRow(a.row) - startOfRow(b.row)
);

const stagedRows = (allRows: BracketRow[]): StagedRow[] => {
	const staged: StagedRow[] = [];
	for (const row of allRows) {
		const stage = readNcaaStage(row.headline);
		if (stage && (!row.tournamentId || row.tournamentId === ncaaTournamentId)) staged.push({ row, stage });
	}
	return staged;
};

const regionsOf = (staged: StagedRow[]): string[] => (
	[...new Set(staged.flatMap(({ stage }) => (stage.region ? [stage.region] : [])))].toSorted(naturalOrder)
);

const regionOfTeamIn = (staged: StagedRow[]): Map<string, string> => {
	const regionOfTeam = new Map<string, string>();
	for (const { row, stage } of staged) {
		for (const side of row.sides) if (stage.region) regionOfTeam.set(side.teamId, stage.region);
	}
	return regionOfTeam;
};

const fullFinalFourPair = (staged: StagedRow[], regionOfTeam: Map<string, string>): string[] | undefined => (
	staged
		.filter(({ stage }) => stage.round === 'finalFour')
		.map(({ row }) => [...new Set(row.sides.map(side => regionOfTeam.get(side.teamId)))].filter((r): r is string => r !== undefined))
		.find(pair => pair.length === 2)
);

const isWomensRegions = (regions: string[]): boolean => regions.length === 4 && regions.every(region => /^Regional \d/.test(region));

// Quirk: Which two regions meet in the Final Four is not in the scoreboard. It is read from a
// played semifinal, from the links of the four Elite 8 games, or, for the women, from the fixed
// rule (Regional 1 v 4, 2 v 3).
export const ncaaLinkIds = (allRows: BracketRow[]): string[] => {
	const staged = stagedRows(allRows);
	const regions = regionsOf(staged);
	const unknownTeams = staged.filter(({ stage, row }) => stage.round !== 'firstFour' && row.sides.every(side => !side.team));
	const placeholders = unknownTeams.filter(({ stage }) => stage.round === 'finalFour').map(({ row }) => row.id);
	const pairingUnknown = !fullFinalFourPair(staged, regionOfTeamIn(staged)) && !isWomensRegions(regions);
	const elite8 = pairingUnknown ? staged.filter(({ stage }) => stage.round === 'elite8').map(({ row }) => row.id) : [];
	const regional = unknownTeams.filter(({ stage }) => stage.region).map(({ row }) => row.id);
	return [...new Set([...elite8, ...(placeholders.length > 1 ? placeholders : []), ...regional])];
};

export const ncaaBracket = (kind: 'ncaab' | 'ncaaw', allRows: BracketRow[], links: ReadonlyMap<string, BracketLink> = new Map()): Bracket => {
	const staged = stagedRows(allRows);
	const seedOf = earliestSeeds([...staged].toSorted(byRound).map(entry => entry.row));
	const teamOf = (side: BracketSide): BracketTeam | undefined => seededTeam(side.team, seedOf.get(side.teamId));

	const regions = regionsOf(staged);
	const regionOfTeam = regionOfTeamIn(staged);
	const leafGames = new Map<string, string>();

	const leaves = new Map<string, BracketSlot>();
	for (const region of regions) {
		const inRegion = (round: NcaaRound) => staged.filter(entry => entry.stage.region === region && entry.stage.round === round);
		const firstFour = inRegion('firstFour');
		const firstRound = inRegion('firstRound');
		for (let seed = 1; seed <= 16; seed += 1) {
			const playIn = firstFour.find(({ row }) => row.sides.some(side => side.rank === seed));
			if (playIn) leafGames.set(`${region}:${seed}`, playIn.row.id);
			const winner = playIn ? winnerSideOf(playIn.row) : undefined;
			const playInTeams = playIn?.row.sides.map(teamOf) ?? [];
			const [first, second] = playInTeams;
			if (playIn && winner) {
				const team = teamOf(winner);
				if (team) leaves.set(`${region}:${seed}`, { kind: 'team', team });
			} else if (first && second) {
				leaves.set(`${region}:${seed}`, { kind: 'pending', teams: [first, second] });
			} else {
				const side = firstRound.flatMap(({ row }) => row.sides).find(s => s.rank === seed && s.team);
				const team = side ? teamOf(side) : undefined;
				if (team) leaves.set(`${region}:${seed}`, { kind: 'team', team });
			}
		}
	}

	const contests: Contest[] = [];
	for (const { row, stage } of staged) {
		if (stage.round === 'firstFour') continue;
		const key = stage.region ? `${stage.region}:${stage.round}` : stage.round;
		contests.push(gameContest(row, key, teamOf, { order: links.get(row.id)?.location }));
	}

	const nodes: TreeNode[] = [];
	for (const region of regions) {
		nodes.push(...nodesFor(`${region}:firstRound`, `${region}:firstRound`, firstRoundSeeds.map(([a, b]): [NodeInput, NodeInput] => [{ leaf: `${region}:${a}` }, { leaf: `${region}:${b}` }])));
		let size = 4;
		for (const round of regionRounds.slice(1)) {
			const previous = regionRounds[regionRounds.indexOf(round) - 1] as string;
			nodes.push(...nodesFor(`${region}:${round}`, `${region}:${round}`, feeders(`${region}:${previous}`, size)));
			size /= 2;
		}
	}

	const partialRegions = staged
		.filter(({ stage }) => stage.round === 'finalFour')
		.flatMap(({ row }) => row.sides.map(side => regionOfTeam.get(side.teamId)))
		.filter((region): region is string => region !== undefined);
	const advancesTo = new Map<string, string[]>();
	for (const { row, stage } of staged) {
		const target = links.get(row.id)?.advancesTo;
		if (stage.round === 'elite8' && stage.region && target) advancesTo.set(target, [...(advancesTo.get(target) ?? []), stage.region]);
	}
	const knownPair = fullFinalFourPair(staged, regionOfTeam);
	const linkedPairs = [...advancesTo.entries()].filter(([, pair]) => pair.length === 2).toSorted(([a], [b]) => Number(a) - Number(b)).map(([, pair]) => pair);
	let pairs: string[][];
	if (knownPair) pairs = [knownPair, regions.filter(region => !knownPair.includes(region))];
	else if (linkedPairs.length === 2) pairs = linkedPairs;
	else if (isWomensRegions(regions)) pairs = [[regions[0] as string, regions[3] as string], [regions[1] as string, regions[2] as string]];
	else pairs = [...new Set(partialRegions)].map(region => [region]);
	pairs = pairs.map(pair => pair.toSorted(naturalOrder));
	if (!knownPair && linkedPairs.length !== 2 && !isWomensRegions(regions)) pairs = pairs.slice(0, 2);
	else pairs = pairs.toSorted((a, b) => naturalOrder(a[0] ?? '', b[0] ?? ''));
	nodes.push(...nodesFor('finalFour', 'finalFour', [0, 1].map((i): [NodeInput, NodeInput] => [fromRegion(pairs[i]?.[0]), fromRegion(pairs[i]?.[1])])));
	nodes.push(...nodesFor('championship', 'championship', feeders('finalFour', 1)));

	const resolved = resolveTree(nodes, leaves, contests, { leafGames });
	const sections: BracketSection[] = regions.map(region => ({
		id: slugOf(region),
		name: region,
		rounds: toRounds(resolved, regionRounds.map(key => ({
			key,
			nodeIds: nodes.filter(node => node.stage === `${region}:${key}`).map(node => node.id),
		}))),
	}));
	sections.push({
		id: 'finalFour',
		rounds: toRounds(resolved, [
			{ key: 'finalFour', nodeIds: nodes.filter(node => node.stage === 'finalFour').map(node => node.id) },
			{ key: 'championship', nodeIds: ['championship:0'] },
		]),
	});

	return {
		kind,
		title: `NCAA ${kind === 'ncaab' ? 'Men' : 'Women'}'s Basketball Championship`,
		logo: resolveLeagueLogoUrl(kind),
		sections,
	};
};
