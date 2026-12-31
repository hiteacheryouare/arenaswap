import type { Bracket, BracketMatchup, BracketRound, BracketSlot } from '@arenaswap/sideline';
import {
	bracketGeometry,
	clampWindow,
	dragWindow,
	findGameSpot,
	jumpWindowTo,
	layoutSection,
	matchupHeight,
	moveWindow,
	openableGameId,
	openingWindow,
	resizeWindow,
	roundIsInWindow,
	roundLabelFor,
	scrollTopToReveal,
	snapWindow,
	tierFor,
	trackLineCount,
} from '../utils/bracketLayout';

const team = (id: string, seed?: number): BracketSlot => ({ kind: 'team', team: { id, name: `Team ${id}`, abbreviation: id.toUpperCase(), seed } });
const tbd: BracketSlot = { kind: 'tbd' };
const bye: BracketSlot = { kind: 'bye' };

const matchup = (id: string, slots: [BracketSlot, BracketSlot], extra: Partial<BracketMatchup> = {}): BracketMatchup => ({
	id,
	gameIds: [id],
	status: 'pre',
	slots,
	...extra,
});

const cfpRounds: BracketRound[] = [
	{ key: 'firstRound', matchups: [
		matchup('r1-0', [team('tex', 5), team('bois', 12)]),
		matchup('r1-1', [team('wake', 4), bye]),
		matchup('r1-2', [team('byu', 8), team('iu', 9)]),
		matchup('r1-3', [team('uga', 1), bye]),
	] },
	{ key: 'quarterfinal', matchups: [
		matchup('qf-0', [team('tex', 5), team('wake', 4)], { label: 'Rose Bowl' }),
		matchup('qf-1', [team('byu', 8), team('uga', 1)]),
	] },
	{ key: 'championship', matchups: [matchup('f-0', [tbd, tbd])] },
];

const inner = 296;
const inset = 12;
const width = inner + 2 * inset;

describe('the round window', () => {
	it('stays inside the rounds and at least one round wide', () => {
		expect(clampWindow({ start: -1, span: 2 }, 4)).toEqual({ start: 0, span: 2 });
		expect(clampWindow({ start: 3, span: 2 }, 4)).toEqual({ start: 2, span: 2 });
		expect(clampWindow({ start: 0, span: 0.2 }, 4)).toEqual({ start: 0, span: 1 });
		expect(clampWindow({ start: 0, span: 9 }, 4)).toEqual({ start: 0, span: 4 });
	});

	it('snaps a dragged window to whole rounds', () => {
		expect(snapWindow({ start: 1.4, span: 2.6 }, 4)).toEqual({ start: 1, span: 3 });
		expect(snapWindow({ start: 1.6, span: 2.6 }, 4)).toEqual({ start: 1, span: 3 });
	});

	it('moves one round per arrow press and stops at either end', () => {
		expect(moveWindow({ start: 1, span: 2 }, 1, 4)).toEqual({ start: 2, span: 2 });
		expect(moveWindow({ start: 2, span: 2 }, 1, 4)).toEqual({ start: 2, span: 2 });
		expect(moveWindow({ start: 0, span: 2 }, -1, 4)).toEqual({ start: 0, span: 2 });
	});

	it('grows to the right, and to the left once it reaches the last round', () => {
		expect(resizeWindow({ start: 1, span: 2 }, 1, 4)).toEqual({ start: 1, span: 3 });
		expect(resizeWindow({ start: 2, span: 2 }, 1, 4)).toEqual({ start: 1, span: 3 });
		expect(resizeWindow({ start: 0, span: 4 }, 1, 4)).toEqual({ start: 0, span: 4 });
		expect(resizeWindow({ start: 1, span: 1 }, -1, 4)).toEqual({ start: 1, span: 1 });
	});

	it('pans with the body and resizes from either end', () => {
		expect(dragWindow('pan', { start: 1, span: 2 }, 0.7, 4)).toEqual({ start: 1.7, span: 2 });
		expect(dragWindow('pan', { start: 1, span: 2 }, 5, 4)).toEqual({ start: 2, span: 2 });
		expect(dragWindow('end', { start: 1, span: 2 }, 1.5, 4)).toEqual({ start: 1, span: 3 });
		expect(dragWindow('end', { start: 1, span: 2 }, -3, 4)).toEqual({ start: 1, span: 1 });
		expect(dragWindow('start', { start: 1, span: 2 }, -1, 4)).toEqual({ start: 0, span: 3 });
		expect(dragWindow('start', { start: 1, span: 2 }, 3, 4)).toEqual({ start: 2, span: 1 });
	});

	it('jumps to a round tapped outside it, keeping its width', () => {
		expect(jumpWindowTo({ start: 0, span: 2 }, 3, 4)).toEqual({ start: 2, span: 2 });
		expect(jumpWindowTo({ start: 2, span: 2 }, 0, 4)).toEqual({ start: 0, span: 2 });
		expect(jumpWindowTo({ start: 1, span: 2 }, 2, 4)).toEqual({ start: 1, span: 2 });
	});

	it('counts a round as shown when most of it is inside', () => {
		expect(roundIsInWindow(1, { start: 1, span: 2 })).toBe(true);
		expect(roundIsInWindow(0, { start: 0.6, span: 2 })).toBe(false);
		expect(roundIsInWindow(2, { start: 0.6, span: 2 })).toBe(true);
	});

	it('opens on the game’s round and the next, or the last two when it is the final', () => {
		expect(openingWindow(1, 4)).toEqual({ start: 1, span: 2 });
		expect(openingWindow(3, 4)).toEqual({ start: 2, span: 2 });
		expect(openingWindow(0, 1)).toEqual({ start: 0, span: 1 });
	});
});

describe('label tiers', () => {
	it('shows full names to two rounds, abbreviations past that, and drops scores at every round', () => {
		expect(tierFor(1, 4)).toBe('full');
		expect(tierFor(2, 4)).toBe('full');
		expect(tierFor(3, 4)).toBe('short');
		expect(tierFor(4, 4)).toBe('tiny');
		expect(tierFor(2, 2)).toBe('full');
		expect(tierFor(2.4, 4)).toBe('full');
		expect(tierFor(2.6, 4)).toBe('short');
	});

	it('stacks the date over the bowl only when two rounds share the width', () => {
		expect(layoutSection(cfpRounds, { start: 0, span: 2 }, width, inset).stacked).toBe(true);
		expect(layoutSection(cfpRounds, { start: 0, span: 1 }, width, inset).stacked).toBe(false);
	});

	it('sizes byes, games, stacked games and series per tier', () => {
		const g = bracketGeometry;
		const rose = cfpRounds[1]!.matchups[0]!;
		const series = matchup('s', [team('a'), team('b')], { series: { bestOf: 7, games: [] } });
		expect(matchupHeight(cfpRounds[0]!.matchups[1]!, 'full', false)).toBe(g.head + g.row.full + g.border);
		expect(matchupHeight(cfpRounds[0]!.matchups[1]!, 'short', false)).toBe(g.compactByeHead + g.row.short + g.border);
		expect(matchupHeight(rose, 'full', false)).toBe(g.head + 2 * g.row.full + 1 + g.border);
		expect(matchupHeight(rose, 'full', true)).toBe(g.stackedHead + 2 * g.row.full + 1 + g.border);
		expect(matchupHeight(cfpRounds[1]!.matchups[1]!, 'full', true)).toBe(g.head + 2 * g.row.full + 1 + g.border);
		expect(matchupHeight(rose, 'tiny', true)).toBe(2 * g.row.tiny + 1 + g.border);
		expect(matchupHeight(series, 'full', true)).toBe(2 * g.row.full + 1 + g.dots + 1 + g.border);
		expect(matchupHeight(series, 'short', true)).toBe(2 * g.row.short + 1 + g.border);
	});
});

describe('connectors', () => {
	it('join matchups 2i and 2i+1 to matchup i of the next round, centred between them', () => {
		const layout = layoutSection(cfpRounds, { start: 0, span: 2 }, width, inset);
		const [upper, lower] = [layout.cards[0]![2]!, layout.cards[0]![3]!];
		const link = layout.links.find(candidate => candidate.round === 1 && candidate.index === 1)!;
		const fed = layout.cards[1]![1]!;
		expect(link.top).toBeCloseTo(upper.top + upper.height / 2, 2);
		expect(link.top + link.height - 1).toBeCloseTo(lower.top + lower.height / 2, 2);
		expect(link.stubTop).toBeCloseTo(fed.top + fed.height / 2, 2);
		expect(link.left).toBeCloseTo(upper.left + upper.width, 2);
		expect(link.stubLeft + link.stubWidth).toBeCloseTo(fed.left, 2);
	});

	it('draws one link per matchup after the first round', () => {
		expect(layoutSection(cfpRounds, { start: 0, span: 3 }, width, inset).links).toHaveLength(3);
	});

	it('hides rounds left of the window and the links that leave them', () => {
		const layout = layoutSection(cfpRounds, { start: 1, span: 2 }, width, inset);
		expect(layout.base).toBe(1);
		expect(layout.cards[0]!.every(card => !card.shown && !card.onScreen)).toBe(true);
		expect(layout.links.filter(link => link.round === 1).every(link => !link.shown)).toBe(true);
		expect(layout.links.filter(link => link.round === 2).every(link => link.shown)).toBe(true);
		expect(layout.cards[1]![0]!.left).toBe(inset);
	});

	it('spaces the leftmost shown round by its tallest card and doubles the pitch each round', () => {
		const layout = layoutSection(cfpRounds, { start: 0, span: 2 }, width, inset);
		const center = (r: number, i: number) => layout.cards[r]![i]!.top + layout.cards[r]![i]!.height / 2;
		const pitch = center(0, 1) - center(0, 0);
		expect(center(1, 1) - center(1, 0)).toBeCloseTo(2 * pitch, 2);
		expect(pitch).toBe(matchupHeight(cfpRounds[0]!.matchups[0]!, 'full', true) + bracketGeometry.gap.full);
	});

	it('slides cards without a jump as the window pans across a round boundary', () => {
		const before = layoutSection(cfpRounds, { start: 1 - 1e-4, span: 2 }, width, inset);
		const after = layoutSection(cfpRounds, { start: 1 + 1e-4, span: 2 }, width, inset);
		const moves = before.cards.flat().map((card, i) => Math.abs(card.top - after.cards.flat()[i]!.top));
		expect(Math.max(...moves)).toBeLessThan(0.1);
		expect(Math.abs(before.height - after.height)).toBeLessThan(0.1);
	});

	it('fades a round out as it slides off the left edge', () => {
		const opacityAt = (start: number) => layoutSection(cfpRounds, { start, span: 2 }, width, inset).cards[0]![0]!.opacity;
		expect(opacityAt(0)).toBe(1);
		expect(opacityAt(0.25)).toBeCloseTo(0.5, 3);
		expect(opacityAt(0.5)).toBe(0);
		expect(layoutSection(cfpRounds, { start: 0.25, span: 2 }, width, inset).links.find(link => link.round === 1)!.opacity).toBeCloseTo(0.5, 3);
	});

	it('fits every column of an all-round window inside the field', () => {
		const layout = layoutSection(cfpRounds, { start: 0, span: 3 }, width, inset);
		const last = layout.cards[2]![0]!;
		expect(last.left + last.width).toBeLessThanOrEqual(width - inset);
		expect(layout.cards.flat().every(card => card.onScreen)).toBe(true);
	});
});

describe('opening on the right game', () => {
	const bracket: Bracket = {
		kind: 'ncaab',
		title: 'Men’s Tournament',
		sections: [
			{ id: 'south', name: 'South', rounds: cfpRounds },
			{ id: 'east', name: 'East', rounds: [{ key: 'firstRound', matchups: [matchup('e-0', [team('a'), team('b')]), matchup('e-1', [team('c'), team('d')], { gameIds: ['g1', 'g2'] })] }] },
		],
	};

	it('finds the section, round and matchup holding the game', () => {
		expect(findGameSpot(bracket, 'qf-1')).toEqual({ section: 0, round: 1, matchup: 1 });
		expect(findGameSpot(bracket, 'g2')).toEqual({ section: 1, round: 0, matchup: 1 });
		expect(findGameSpot(bracket, 'nope')).toBeNull();
	});

	it('lands a First Four game on the Round 1 matchup it feeds, without opening it there', () => {
		const fed = matchup('s-r1', [team('hou', 1), { kind: 'pending', teams: [{ id: 'tex', name: 'Texas', abbreviation: 'TEX' }, { id: 'xav', name: 'Xavier', abbreviation: 'XAV' }] }], { feederGameIds: ['first-four'] });
		const withFirstFour: Bracket = { ...bracket, sections: [...bracket.sections, { id: 'midwest', name: 'Midwest', rounds: [{ key: 'firstRound', matchups: [matchup('m-0', [team('e'), team('f')]), fed] }] }] };
		expect(findGameSpot(withFirstFour, 'first-four')).toEqual({ section: 2, round: 0, matchup: 1 });
		expect(findGameSpot(withFirstFour, 's-r1')).toEqual({ section: 2, round: 0, matchup: 1 });
		expect(openableGameId(fed, new Set(['first-four']))).toBeUndefined();
	});

	it('opens the latest game of a matchup that the popup knows about', () => {
		const series = matchup('s', [team('a'), team('b')], { gameIds: ['g1', 'g2', 'g3'] });
		expect(openableGameId(series, new Set(['g1', 'g2']))).toBe('g2');
		expect(openableGameId(series, new Set())).toBeUndefined();
	});

	it('scrolls only when the card is hidden under the header or below the fold', () => {
		const view = { scrollTop: 0, height: 560, coveredTop: 80 };
		expect(scrollTopToReveal({ top: 200, height: 60 }, view)).toBeNull();
		expect(scrollTopToReveal({ top: 600, height: 60 }, view)).toBe(600 - 80 - 24);
		expect(scrollTopToReveal({ top: 40, height: 60 }, { ...view, scrollTop: 100 })).toBe(0);
	});
});

describe('round labels', () => {
	it('names each round the way that competition does', () => {
		expect(roundLabelFor('cfp', 'firstRound')).toEqual({ name: 'firstRound', short: 'roundOne' });
		expect(roundLabelFor('ncaab', 'firstRound')).toEqual({ name: 'firstRound', short: 'firstRound' });
		expect(roundLabelFor('cfp', 'championship')).toEqual({ name: 'nationalChampionship', short: 'finalInitial' });
		expect(roundLabelFor('ncaaw', 'championship')).toEqual({ name: 'nationalChampionship', short: 'final' });
		expect(roundLabelFor('nfl', 'final').name).toBe('superBowl');
		expect(roundLabelFor('nfl', 'conferenceFinal').name).toBe('conferenceChampionship');
		expect(roundLabelFor('nba', 'conferenceFinal').name).toBe('conferenceFinals');
		expect(roundLabelFor('mlb', 'wildCard').name).toBe('wildCardSeries');
		expect(roundLabelFor('mlb', 'final').name).toBe('worldSeries');
		expect(roundLabelFor('nhl', 'final').name).toBe('stanleyCupFinal');
		expect(roundLabelFor('nba', 'final')).toEqual({ name: 'nbaFinals', short: 'finals' });
	});

	it('draws fewer lines on the track as the rounds narrow', () => {
		expect([16, 8, 4, 2, 1].map(trackLineCount)).toEqual([4, 4, 3, 2, 1]);
	});
});
