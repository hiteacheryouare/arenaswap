import type { Bracket, BracketKind, BracketMatchup, BracketRound, BracketRoundKey } from '@arenaswap/sideline';

export type bracketTier = 'full' | 'short' | 'tiny';

export interface bracketWindow {
	start: number;
	span: number;
}

export type bracketDragMode = 'pan' | 'start' | 'end';

export interface bracketSpot {
	section: number;
	round: number;
	matchup: number;
}

export interface bracketCardBox {
	round: number;
	index: number;
	top: number;
	left: number;
	width: number;
	height: number;
	shown: boolean;
	opacity: number;
	onScreen: boolean;
}

export interface bracketLinkBox {
	round: number;
	index: number;
	left: number;
	top: number;
	width: number;
	height: number;
	stubLeft: number;
	stubTop: number;
	stubWidth: number;
	shown: boolean;
	opacity: number;
}

export interface bracketSectionLayout {
	tier: bracketTier;
	stacked: boolean;
	base: number;
	cards: bracketCardBox[][];
	links: bracketLinkBox[];
	height: number;
}

export const bracketGeometry = {
	row: { full: 22, short: 18, tiny: 18 },
	gap: { full: 10, short: 6, tiny: 6 },
	gutter: { full: 12, short: 10, tiny: 8 },
	head: 16,
	stackedHead: 27,
	compactByeHead: 12,
	dots: 18,
	border: 2,
	fieldTop: 4,
	fieldBottom: 8,
	stackBelowWidth: 200,
} as const;

const settle = (value: number) => Math.round(value * 1000) / 1000;

export const clampWindow = ({ start, span }: bracketWindow, roundCount: number): bracketWindow => {
	const rounds = Math.max(1, roundCount);
	const clampedSpan = Math.min(rounds, Math.max(1, span));
	return { start: Math.min(rounds - clampedSpan, Math.max(0, start)), span: clampedSpan };
};

export const snapWindow = (window: bracketWindow, roundCount: number): bracketWindow => (
	clampWindow({ start: Math.round(window.start), span: Math.round(window.span) }, roundCount)
);

export const moveWindow = (window: bracketWindow, step: number, roundCount: number): bracketWindow => (
	snapWindow({ start: window.start + step, span: window.span }, roundCount)
);

export const resizeWindow = (window: bracketWindow, step: number, roundCount: number): bracketWindow => {
	const span = Math.min(roundCount, Math.max(1, Math.round(window.span) + step));
	return snapWindow({ start: Math.min(Math.round(window.start), roundCount - span), span }, roundCount);
};

export const dragWindow = (mode: bracketDragMode, origin: bracketWindow, cells: number, roundCount: number): bracketWindow => {
	if (mode === 'pan') return clampWindow({ start: origin.start + cells, span: origin.span }, roundCount);
	if (mode === 'end') {
		const span = Math.min(roundCount - origin.start, Math.max(1, origin.span + cells));
		return { start: origin.start, span };
	}
	const end = origin.start + origin.span;
	const start = Math.min(end - 1, Math.max(0, origin.start + cells));
	return { start, span: end - start };
};

export const jumpWindowTo = (window: bracketWindow, cell: number, roundCount: number): bracketWindow => {
	const { start, span } = snapWindow(window, roundCount);
	if (cell >= start && cell < start + span) return { start, span };
	return snapWindow({ start: cell >= start + span ? cell - span + 1 : cell, span }, roundCount);
};

export const roundIsInWindow = (round: number, window: bracketWindow): boolean => (
	Math.min(window.start + window.span, round + 1) - Math.max(window.start, round) > 0.5
);

export const tierFor = (span: number, roundCount: number): bracketTier => {
	const settled = Math.max(1, Math.round(span));
	if (settled <= 2) return 'full';
	return settled >= roundCount ? 'tiny' : 'short';
};

export const isByeMatchup = (matchup: BracketMatchup): boolean => matchup.slots.some(slot => slot.kind === 'bye');

export const hasStackedHead = (matchup: BracketMatchup, tier: bracketTier, stacked: boolean): boolean => (
	tier === 'full' && stacked && !matchup.series && !isByeMatchup(matchup) && Boolean(matchup.label)
);

export const matchupHeight = (matchup: BracketMatchup, tier: bracketTier, stacked: boolean): number => {
	const g = bracketGeometry;
	const row = g.row[tier];
	if (isByeMatchup(matchup)) return (tier === 'full' ? g.head : g.compactByeHead) + row + g.border;
	const rows = 2 * row + 1;
	if (matchup.series) return rows + (tier === 'full' ? g.dots + 1 : 0) + g.border;
	if (tier !== 'full') return rows + g.border;
	return rows + (hasStackedHead(matchup, tier, stacked) ? g.stackedHead : g.head) + g.border;
};

export const layoutSection = (rounds: readonly BracketRound[], window: bracketWindow, fieldWidth: number, inset: number): bracketSectionLayout => {
	const g = bracketGeometry;
	const count = rounds.length;
	const inner = Math.max(0, fieldWidth - 2 * inset);
	const tier = tierFor(window.span, count);
	const gutter = g.gutter[tier];
	const column = inner / window.span;
	const settledColumn = inner / Math.max(1, Math.round(window.span));
	const stacked = tier === 'full' && settledColumn - gutter < g.stackBelowWidth;
	const position = Math.max(0, Math.min(count - 1, window.start));
	const base = Math.floor(position + 1e-6);
	const fraction = Math.max(0, position - base);
	const next = Math.min(count - 1, base + 1);
	const cardWidth = Math.max(0, column - gutter);
	const tallestOf = (round: number) => Math.max(0, ...(rounds[round]?.matchups ?? []).map(matchup => matchupHeight(matchup, tier, stacked)));
	const pitchOf = (round: number) => tallestOf(round) + g.gap[tier];
	const pitch = pitchOf(base) + (pitchOf(next) - pitchOf(base)) * fraction;
	const centerOf = (round: number, index: number) => g.fieldTop + (index + 0.5) * pitch * 2 ** (round - position);
	const leftOf = (round: number) => inset + (round - window.start) * column;
	const opacityOf = (round: number) => Math.max(0, Math.min(1, 1 - 2 * (position - round)));
	const bottomAt = (from: number) => Math.max(0, ...rounds.slice(from).flatMap((round, offset) => round.matchups.map((matchup, index) => (
		g.fieldTop + (index + 0.5) * pitchOf(from) * 2 ** offset + matchupHeight(matchup, tier, stacked) / 2
	))));

	const cards = rounds.map((round, r) => round.matchups.map((matchup, index): bracketCardBox => {
		const height = matchupHeight(matchup, tier, stacked);
		const top = centerOf(r, index) - height / 2;
		const left = leftOf(r);
		const shown = r >= base;
		const opacity = opacityOf(r);
		return {
			round: r,
			index,
			top: settle(top),
			left: settle(left),
			width: settle(cardWidth),
			height,
			shown,
			opacity: settle(opacity),
			onScreen: opacity > 0 && left < inset + inner - 1 && left + cardWidth > inset + 1,
		};
	}));
	const bottom = bottomAt(base) + (bottomAt(next) - bottomAt(base)) * fraction;

	const links: bracketLinkBox[] = [];
	for (let r = 1; r < count; r++) {
		rounds[r]!.matchups.forEach((_, index) => {
			const upper = cards[r - 1]?.[2 * index];
			const lower = cards[r - 1]?.[2 * index + 1];
			if (!upper || !lower) return;
			const top = centerOf(r - 1, 2 * index);
			const bottomCenter = centerOf(r - 1, 2 * index + 1);
			const left = leftOf(r - 1) + cardWidth;
			links.push({
				round: r,
				index,
				left: settle(left),
				top: settle(top),
				width: gutter / 2 + 1,
				height: settle(bottomCenter - top + 1),
				stubLeft: settle(left + gutter / 2),
				stubTop: settle((top + bottomCenter) / 2),
				stubWidth: gutter / 2,
				shown: r - 1 >= base,
				opacity: settle(opacityOf(r - 1)),
			});
		});
	}

	return { tier, stacked, base, cards, links, height: settle(bottom + g.fieldBottom) };
};

const findSpotBy = (bracket: Bracket, matches: (matchup: BracketMatchup) => boolean): bracketSpot | null => {
	for (const [section, { rounds }] of bracket.sections.entries()) {
		for (const [round, { matchups }] of rounds.entries()) {
			const matchup = matchups.findIndex(matches);
			if (matchup >= 0) return { section, round, matchup };
		}
	}
	return null;
};

export const findGameSpot = (bracket: Bracket, gameId: string): bracketSpot | null => (
	findSpotBy(bracket, matchup => matchup.gameIds.includes(gameId))
	?? findSpotBy(bracket, matchup => matchup.feederGameIds?.includes(gameId) ?? false)
);

export const openingWindow = (round: number, roundCount: number): bracketWindow => clampWindow({ start: round, span: 2 }, roundCount);

export const trackLineCount = (matchups: number): number => (matchups >= 8 ? 4 : matchups >= 4 ? 3 : matchups >= 2 ? 2 : 1);

export const isTitleRound = (key: BracketRoundKey): boolean => key === 'championship' || key === 'final';

export type roundNameId =
	| 'firstRound' | 'secondRound' | 'sweet16' | 'elite8' | 'finalFour' | 'quarterfinals' | 'semifinals'
	| 'nationalChampionship' | 'wildCard' | 'wildCardSeries' | 'divisionalRound' | 'divisionSeries'
	| 'conferenceSemifinals' | 'conferenceFinals' | 'conferenceChampionship' | 'championshipSeries'
	| 'nbaFinals' | 'stanleyCupFinal' | 'superBowl' | 'worldSeries';

export type roundShortId =
	| 'roundOne' | 'firstRound' | 'secondRound' | 'sweet16' | 'elite8' | 'semis' | 'quarterfinals' | 'semifinals'
	| 'finalInitial' | 'final' | 'finals' | 'wildCard' | 'divisional' | 'conference' | 'divisionSeries'
	| 'championshipSeries' | 'superBowl' | 'worldSeries';

export interface roundLabelIds {
	name: roundNameId;
	short: roundShortId;
}

const titleRoundLabel = (kind: BracketKind): roundLabelIds => {
	if (kind === 'cfp') return { name: 'nationalChampionship', short: 'finalInitial' };
	if (kind === 'ncaab' || kind === 'ncaaw') return { name: 'nationalChampionship', short: 'final' };
	if (kind === 'nfl') return { name: 'superBowl', short: 'superBowl' };
	if (kind === 'mlb') return { name: 'worldSeries', short: 'worldSeries' };
	if (kind === 'nhl') return { name: 'stanleyCupFinal', short: 'final' };
	return { name: 'nbaFinals', short: 'finals' };
};

export const roundLabelFor = (kind: BracketKind, key: BracketRoundKey): roundLabelIds => {
	const college = kind === 'ncaab' || kind === 'ncaaw';
	switch (key) {
		case 'firstRound': return { name: 'firstRound', short: college ? 'firstRound' : 'roundOne' };
		case 'secondRound': return { name: 'secondRound', short: 'secondRound' };
		case 'sweet16': return { name: 'sweet16', short: 'sweet16' };
		case 'elite8': return { name: 'elite8', short: 'elite8' };
		case 'finalFour': return { name: 'finalFour', short: 'semis' };
		case 'quarterfinal': return { name: 'quarterfinals', short: 'quarterfinals' };
		case 'semifinal': return { name: 'semifinals', short: 'semifinals' };
		case 'wildCard': return { name: kind === 'mlb' ? 'wildCardSeries' : 'wildCard', short: 'wildCard' };
		case 'divisional': return { name: 'divisionalRound', short: 'divisional' };
		case 'divisionSeries': return { name: 'divisionSeries', short: 'divisionSeries' };
		case 'championshipSeries': return { name: 'championshipSeries', short: 'championshipSeries' };
		case 'conferenceSemifinal': return { name: 'conferenceSemifinals', short: 'semis' };
		case 'conferenceFinal': return { name: kind === 'nfl' ? 'conferenceChampionship' : 'conferenceFinals', short: 'conference' };
		case 'championship':
		case 'final': return titleRoundLabel(kind);
	}
};

export const openableGameId = (matchup: BracketMatchup, knownGameIds: ReadonlySet<string>): string | undefined => (
	matchup.gameIds.toReversed().find(id => knownGameIds.has(id))
);

export const scrollTopToReveal = (card: { top: number; height: number }, view: { scrollTop: number; height: number; coveredTop: number }, margin = 12): number | null => {
	const visibleTop = view.scrollTop + view.coveredTop;
	const visibleBottom = view.scrollTop + view.height - margin;
	if (card.top >= visibleTop && card.top + card.height <= visibleBottom) return null;
	return Math.max(0, card.top - view.coveredTop - 2 * margin);
};
