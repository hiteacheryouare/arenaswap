import type { MultiviewLineup } from '@arenaswap/core/types';
import { featuredLast, homeWithEveryTabBack, indexWithTabsOut, planTiles, readStrandedTiles, readTilesRecord, sameRect, shownFeaturedId, tileRects, wantedTiles, withoutTile } from './multiviewTilingLogic';
import type { strandedTiles, tile, tileHome, tileRect, tilesRecord } from './multiviewTilingLogic';

export const multiviewTilesKey = 'multiviewTiles';
export const strandedTilesKey = 'strandedTiles';
export const tileCloseGraceMs = 2000;
export const lateTileMs = 60 * 60_000;

export interface tabPlace extends tileHome {
	url?: string;
	incognito?: boolean;
}

export interface tilingDeps {
	load: () => Promise<unknown>;
	save: (record: tilesRecord | null) => Promise<void>;
	loadStranded: () => Promise<unknown>;
	saveStranded: (stranded: strandedTiles | null) => Promise<void>;
	placeOf: (tabId: number) => Promise<tabPlace | null>;
	boundsOf: (windowId: number) => Promise<tileRect | null>;
	watchedTabId: () => Promise<number | undefined>;
	openWindow: (tabId: number, rect: tileRect) => Promise<number | undefined>;
	placeWindow: (windowId: number, rect: tileRect) => Promise<void>;
	moveHome: (tabId: number, home: tileHome) => Promise<boolean>;
	gather: (tabIds: number[]) => Promise<void>;
	findTile: (tile: tile) => Promise<number | null>;
}

export interface tilingFollow {
	tiled: boolean;
	heardChanged: boolean;
}

const anchorOf = (current: tilesRecord) => ({ tabId: current.anchorTabId, home: current.anchorHome });

export const createMultiviewTiling = (deps: tilingDeps) => {
	let record: tilesRecord | null = null;
	let stranded: strandedTiles | null = null;
	const moving = new Set<number>();
	const loaded = Promise.all([
		deps.load().then(stored => { record = readTilesRecord(stored); }).catch(() => {}),
		deps.loadStranded().then(stored => { stranded = readStrandedTiles(stored); }).catch(() => {}),
	]);
	let queue: Promise<unknown> = loaded;

	const inTurn = <A extends unknown[], R>(run: (...args: A) => Promise<R>) => (...args: A): Promise<R> => {
		const result = queue.then(() => run(...args));
		queue = result.catch(() => {});
		return result;
	};

	const persist = () => deps.save(record).catch(() => {});

	const heardTabId = (): number | undefined => record?.tiles.find(current => current.gameId === record?.featuredGameId)?.tabId;

	const isOurs = (tabId: number | undefined) => record !== null && record.tiles.some(current => current.tabId === tabId);

	const sendHome = async (leaving: readonly tile[], stillOut: readonly tile[], anchor: { tabId: number; home: tileHome } | null) => {
		const anchorGone = anchor !== null && await deps.placeOf(anchor.tabId).catch(() => null) === null;
		let out = [...stillOut, ...leaving];
		const homeless: number[] = [];
		for (const current of leaving.toSorted((a, b) => a.home.index - b.home.index)) {
			out = out.filter(other => other !== current);
			const gaps = [...out.map(other => other.home), ...(anchor && anchorGone ? [anchor.home] : [])];
			const home = { ...current.home, index: indexWithTabsOut(current.home, gaps) };
			if (!await deps.moveHome(current.tabId, home).catch(() => false)) homeless.push(current.tabId);
		}
		if (homeless.length > 0) await deps.gather(homeless).catch(() => {});
	};

	const openTile = async (current: tilesRecord, target: { gameId: string; tabId: number }, rect: tileRect) => {
		const place = await deps.placeOf(target.tabId).catch(() => null);
		if (!place) return;
		const home = { ...homeWithEveryTabBack(place.windowId, place.index, current.tiles.map(other => other.home)), ...(place.pinned ? { pinned: true } : {}) };
		moving.add(target.tabId);
		const windowId = await deps.openWindow(target.tabId, rect).catch(() => undefined);
		if (windowId !== undefined) current.tiles.push({ ...target, windowId, rect, home, url: place.url, ...(place.incognito ? { incognito: true } : {}) });
		moving.delete(target.tabId);
	};

	const reopenTile = async (current: tile) => {
		moving.add(current.tabId);
		const windowId = await deps.openWindow(current.tabId, current.rect).catch(() => undefined);
		if (windowId !== undefined) current.windowId = windowId;
		moving.delete(current.tabId);
	};

	const release = async (anchorTabId?: number): Promise<boolean> => {
		if (!record || (anchorTabId !== undefined && record.anchorTabId !== anchorTabId)) return false;
		const ended = record;
		record = null;
		await persist();
		await sendHome(ended.tiles, [], anchorOf(ended));
		return true;
	};

	// Quirk: On macOS no window comes back in front of another by being focused; only a new one opens on top.
	const arrange = async (open: 'joining' | 'every tile' | 'none'): Promise<boolean> => {
		const current = record;
		if (!current) return false;
		const heardBefore = heardTabId();
		const { leaving, staying, joining } = planTiles(current.tiles, current.wanted);
		current.tiles = staying;
		await persist();
		await sendHome(leaving, staying, anchorOf(current));

		const rects = tileRects(current.wanted.map(target => target.gameId), current.featuredGameId, current.area);
		const joiners = open === 'none' ? [] : joining;
		for (const target of [...staying, ...joiners].toSorted(featuredLast(current.featuredGameId))) {
			const rect = rects.get(target.gameId);
			if (!rect) continue;
			const kept = staying.find(other => other === target);
			if (!kept) await openTile(current, target, rect);
			else if (open === 'every tile') await reopenTile(Object.assign(kept, { rect }));
			else if (!sameRect(rect, kept.rect)) {
				kept.rect = rect;
				await deps.placeWindow(kept.windowId, rect).catch(() => {});
			}
		}
		if (open !== 'none' && current.tiles.length === 0) return release();
		await persist();
		return heardTabId() !== heardBefore;
	};

	const strand = async (tiles: tile[], until: number) => {
		stranded = tiles.length > 0 ? { tiles, until } : null;
		await deps.saveStranded(stranded).catch(() => {});
	};

	const isWatched = async () => {
		const watched = await deps.watchedTabId().catch(() => undefined);
		return watched !== undefined && (watched === record?.anchorTabId || isOurs(watched));
	};

	return {
		start: inTurn(async (anchorTabId: number, lineup: MultiviewLineup): Promise<boolean> => {
			if (record) return false;
			const anchor = await deps.placeOf(anchorTabId).catch(() => null);
			const area = anchor && await deps.boundsOf(anchor.windowId).catch(() => null);
			if (!anchor || !area) return false;
			record = {
				anchorTabId,
				anchorHome: { windowId: anchor.windowId, index: anchor.index },
				area,
				featuredGameId: shownFeaturedId(lineup),
				wanted: wantedTiles(lineup),
				tiles: [],
			};
			await arrange('joining');
			return record !== null;
		}),
		follow: inTurn(async (lineup: MultiviewLineup): Promise<tilingFollow> => {
			if (!record) return { tiled: false, heardChanged: false };
			record.wanted = wantedTiles(lineup);
			record.featuredGameId = shownFeaturedId(lineup);
			const heardChanged = await arrange(await isWatched() ? 'joining' : 'none');
			return { tiled: record !== null, heardChanged };
		}),
		raise: inTurn(async (): Promise<boolean> => {
			if (!record) return false;
			await arrange('every tile');
			return record !== null;
		}),
		raiseFor: inTurn(async (tabId: number | undefined): Promise<boolean> => {
			if (!record || tabId !== record.anchorTabId) return false;
			await arrange('every tile');
			return true;
		}),
		release: inTurn(release),
		settle: inTurn(async (anchorTabId: number | null, browserRestarted = false) => {
			if (!record || record.anchorTabId === anchorTabId) return;
			const stale = record;
			record = null;
			await persist();
			const sameSession: tile[] = [];
			const restored: number[] = [];
			const unmatched: tile[] = [];
			for (const current of stale.tiles) {
				const tabId = await deps.findTile(current).catch(() => null);
				if (tabId === null) unmatched.push(current);
				if (tabId === null || restored.includes(tabId) || sameSession.some(other => other.tabId === tabId)) continue;
				if (tabId === current.tabId) sameSession.push(current);
				else restored.push(tabId);
			}
			await sendHome(sameSession, [], null);
			if (restored.length > 0) await deps.gather(restored).catch(() => {});
			if (browserRestarted) await strand(unmatched, Date.now() + lateTileMs);
		}),
		gatherLate: inTurn(async (url: string) => {
			if (!stranded) return;
			const { tiles, until } = stranded;
			if (Date.now() > until) return strand([], until);
			const late = tiles.find(current => current.url === url);
			const tabId = late && await deps.findTile({ ...late, tabId: -1, windowId: -1 }).catch(() => null);
			if (!late || tabId == null) return;
			await strand(tiles.filter(current => current !== late), until);
			await deps.gather([tabId]).catch(() => {});
		}),
		drop: inTurn(async (tabId: number): Promise<boolean> => {
			const gone = record?.tiles.find(current => current.tabId === tabId);
			if (!record || !gone) return false;
			record.tiles = withoutTile(record.tiles, gone);
			await persist();
			return true;
		}),
		active: async (): Promise<boolean> => {
			await loaded;
			return record !== null;
		},
		holds: async (tabId: number): Promise<boolean> => {
			await loaded;
			return moving.has(tabId) || isOurs(tabId);
		},
		seenAs: async (tabId: number | undefined): Promise<number | undefined> => {
			await loaded;
			return isOurs(tabId) ? record?.anchorTabId : undefined;
		},
		heard: async (tabId: number): Promise<number | undefined> => {
			await loaded;
			if (!record || (tabId !== record.anchorTabId && !isOurs(tabId))) return undefined;
			return heardTabId();
		},
	};
};

export type multiviewTiling = ReturnType<typeof createMultiviewTiling>;
