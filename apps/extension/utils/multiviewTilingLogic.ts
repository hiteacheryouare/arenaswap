import type { MultiviewLineup } from '@arenaswap/core/types';
import { multiviewGridFor, placeBoxes } from '../entrypoints/multiview/multiviewLayout';

export interface tileRect {
	left: number;
	top: number;
	width: number;
	height: number;
}

export interface tileHome {
	windowId: number;
	index: number;
	pinned?: boolean;
}

export interface tileTarget {
	gameId: string;
	tabId: number;
}

export interface tile extends tileTarget {
	windowId: number;
	rect: tileRect;
	home: tileHome;
	url?: string;
	incognito?: boolean;
}

export interface tilesRecord {
	anchorTabId: number;
	anchorHome: tileHome;
	area: tileRect;
	featuredGameId: string | null;
	wanted: tileTarget[];
	tiles: tile[];
}

const trackOf = (line: string): [start: number, span: number] => {
	const [start, span = '1'] = line.split(' / span ');
	return [Number(start), Number(span)];
};

export const tileRects = (gameIds: readonly string[], featuredId: string | null, area: tileRect): Map<string, tileRect> => {
	const { columns, rows } = multiviewGridFor(gameIds.length);
	const x = (line: number) => area.left + Math.round(area.width * (line - 1) / columns);
	const y = (line: number) => area.top + Math.round(area.height * (line - 1) / rows);
	return new Map([...placeBoxes(gameIds, featuredId)].map(([gameId, placement]) => {
		const [column, columnSpan] = trackOf(placement.column);
		const [row, rowSpan] = trackOf(placement.row);
		const left = x(column);
		const top = y(row);
		return [gameId, { left, top, width: x(column + columnSpan) - left, height: y(row + rowSpan) - top }];
	}));
};

export const sameRect = (a: tileRect, b: tileRect): boolean => (
	a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height
);

export const shownFeaturedId = ({ boxes, featuredGameId }: MultiviewLineup): string | null => (
	boxes.some(box => box.gameId === featuredGameId) ? featuredGameId : boxes[0]?.gameId ?? null
);

export const wantedTiles = (lineup: MultiviewLineup): tileTarget[] => {
	const featuredId = shownFeaturedId(lineup);
	const shown = lineup.solo ? lineup.boxes.filter(box => box.gameId === featuredId) : lineup.boxes;
	return shown.flatMap(box => (box.relayTabId === undefined ? [] : [{ gameId: box.gameId, tabId: box.relayTabId }]));
};

const isSame = (a: tileTarget) => (b: tileTarget) => a.gameId === b.gameId && a.tabId === b.tabId;

export const planTiles = (tiles: readonly tile[], wanted: readonly tileTarget[]) => ({
	leaving: tiles.filter(current => !wanted.some(isSame(current))),
	staying: tiles.filter(current => wanted.some(isSame(current))),
	joining: wanted.filter(target => !tiles.some(isSame(target))),
});

export const featuredLast = (featuredId: string | null) => (a: tileTarget, b: tileTarget): number => (
	Number(a.gameId === featuredId) - Number(b.gameId === featuredId)
);

export const homeWithEveryTabBack = (windowId: number, index: number, out: readonly tileHome[]): tileHome => {
	let full = index;
	const earlier = out
		.filter(home => home.windowId === windowId)
		.map(home => home.index)
		.toSorted((a, b) => a - b);
	for (const taken of earlier) if (taken <= full) full += 1;
	return { windowId, index: full };
};

export const indexWithTabsOut = (home: tileHome, out: readonly tileHome[]): number => (
	home.index - out.filter(other => other.windowId === home.windowId && other.index < home.index).length
);

export const withoutTile = (tiles: readonly tile[], gone: tile): tile[] => tiles
	.filter(current => current !== gone)
	.map(current => (current.home.windowId === gone.home.windowId && current.home.index > gone.home.index
		? { ...current, home: { ...current.home, index: current.home.index - 1 } }
		: current));

export const withoutPrivateTiles = (record: tilesRecord): tilesRecord | null => {
	const tiles = record.tiles.filter(current => !current.incognito);
	if (tiles.length === 0) return null;
	const isKept = (gameId: string | null) => tiles.some(current => current.gameId === gameId);
	return {
		...record,
		tiles,
		wanted: record.wanted.filter(target => isKept(target.gameId)),
		featuredGameId: isKept(record.featuredGameId) ? record.featuredGameId : null,
	};
};

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

const isRect = (value: unknown): value is tileRect => {
	const rect = value as Partial<tileRect> | null;
	return Boolean(rect) && isNumber(rect?.left) && isNumber(rect?.top) && isNumber(rect?.width) && isNumber(rect?.height);
};

const isHome = (value: unknown): value is tileHome => isNumber((value as tileHome | null)?.windowId) && isNumber((value as tileHome).index);

const isTarget = (value: unknown): value is tileTarget => typeof (value as tileTarget | null)?.gameId === 'string' && isNumber((value as tileTarget).tabId);

const isTile = (value: unknown): value is tile => {
	const candidate = value as Partial<tile> | null;
	return Boolean(candidate)
		&& typeof candidate?.gameId === 'string'
		&& isNumber(candidate.tabId)
		&& isNumber(candidate.windowId)
		&& isRect(candidate.rect)
		&& isHome(candidate.home)
		&& (candidate.url === undefined || typeof candidate.url === 'string');
};

export interface strandedTiles {
	tiles: tile[];
	until: number;
}

export const readStrandedTiles = (stored: unknown): strandedTiles | null => {
	const stranded = stored as Partial<strandedTiles> | null;
	return stranded && Array.isArray(stranded.tiles) && isNumber(stranded.until) ? { tiles: stranded.tiles.filter(isTile), until: stranded.until } : null;
};

export const readTilesRecord = (stored: unknown): tilesRecord | null => {
	const record = stored as Partial<tilesRecord> | null;
	if (!record || !isNumber(record.anchorTabId) || !isHome(record.anchorHome) || !isRect(record.area)) return null;
	return {
		anchorTabId: record.anchorTabId,
		anchorHome: record.anchorHome,
		area: record.area,
		featuredGameId: typeof record.featuredGameId === 'string' ? record.featuredGameId : null,
		wanted: Array.isArray(record.wanted) ? record.wanted.filter(isTarget) : [],
		tiles: Array.isArray(record.tiles) ? record.tiles.filter(isTile) : [],
	};
};
