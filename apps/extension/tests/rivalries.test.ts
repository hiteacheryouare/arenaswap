import { createEmptyRivalries, customRivalryLimit, normalizeRivalries, rivalryNameLimit, starterRivalries } from '@arenaswap/core';
import type { StoredRivalries } from '@arenaswap/core';
import { loadRivalries, saveRivalries } from '../utils/rivalriesStorage';
import {
	customRivalryId,
	isRivalryOn,
	withCustomRivalryAdded,
	withCustomRivalryRemoved,
	withRivalryRenamed,
	withRivalrySide,
	withRivalryOn,
} from '../utils/rivalryUpdates';

const storageArea = (store: Map<string, unknown>) => ({
	get: async (defaults: Record<string, unknown>) => Object.fromEntries(
		Object.entries(defaults).map(([key, fallback]) => [key, store.has(key) ? structuredClone(store.get(key)) : fallback]),
	),
	set: async (values: Record<string, unknown>) => {
		Object.entries(values).forEach(([key, value]) => store.set(key, structuredClone(value)));
	},
});

const installBrowser = () => {
	const areas = { sync: new Map<string, unknown>(), local: new Map<string, unknown>() };
	Object.assign(globalThis, { browser: { storage: { sync: storageArea(areas.sync), local: storageArea(areas.local) } } });
	return areas;
};

const empty = createEmptyRivalries();

describe('rivalry storage', () => {
	afterEach(() => {
		delete (globalThis as { browser?: unknown }).browser;
	});

	test('saves to both areas and reads back the newer copy', async () => {
		const areas = installBrowser();
		const saved = await saveRivalries(withRivalryOn(empty, 'ironBowl', false));
		expect(saved).toEqual({ ok: true, rivalries: { ...empty, off: ['ironBowl'] } });
		expect(areas.sync.get('rivalries')).toEqual({ ...empty, off: ['ironBowl'] });
		expect(areas.local.get('rivalries')).toEqual({ ...empty, off: ['ironBowl'] });

		areas.local.set('rivalries', { ...empty, off: ['theGame'] });
		areas.local.set('rivalriesUpdatedAt', Number(areas.sync.get('rivalriesUpdatedAt')) + 1);
		expect((await loadRivalries()).off).toEqual(['theGame']);
	});

	test('refuses a save that would overflow the synced item, and writes nothing', async () => {
		const areas = installBrowser();
		const everyName = starterRivalries.reduce<StoredRivalries>(
			(rivalries, starter) => withRivalryRenamed(rivalries, starter.id, '\u5927'.repeat(rivalryNameLimit)),
			empty,
		);
		expect(await saveRivalries(everyName)).toEqual({ ok: false, problem: 'tooBig' });
		expect(areas.sync.has('rivalries')).toBe(false);
		expect(areas.local.has('rivalries')).toBe(false);
	});

	test('starts with every starter on when nothing is stored', async () => {
		installBrowser();
		expect(await loadRivalries()).toEqual(empty);
	});
});

describe('rivalry updates', () => {
	test('switch a starter off and back on, ignoring ids that are not starters', () => {
		const off = withRivalryOn(empty, 'ironBowl', false);
		expect(isRivalryOn(off, 'ironBowl')).toBe(false);
		expect(withRivalryOn(off, 'ironBowl', true).off).toEqual([]);
		expect(withRivalryOn(empty, 'madeUp', false)).toBe(empty);
	});

	test('switch off and name a favorite-against-rival matchup by its pair', () => {
		const id = 'auto:mlb:10|mlb:16';
		const off = withRivalryOn(empty, id, false);
		expect(off.off).toEqual([id]);
		expect(withRivalryOn(off, id, true).off).toEqual([]);
		const named = withRivalryRenamed(empty, id, '  Old   Grudge ');
		expect(named.names).toEqual({ [id]: 'Old Grudge' });
		expect(withRivalryRenamed(named, id, ' ').names).toEqual({});
	});

	test('switch a custom rivalry off and back on without losing it', () => {
		const added = withCustomRivalryAdded(empty, { teams: ['mlb:16', 'mlb:10'], name: 'Old Grudge' });
		if (!added.ok) throw new Error(added.problem);
		const off = withRivalryOn(added.rivalries, added.id, false);
		expect(isRivalryOn(off, added.id)).toBe(false);
		expect(off.custom).toEqual([{ teams: ['mlb:16', 'mlb:10'], name: 'Old Grudge', off: true }]);
		expect(normalizeRivalries(off).custom[0]?.off).toBe(true);
		expect(withRivalryOn(off, added.id, true).custom).toEqual([{ teams: ['mlb:16', 'mlb:10'], name: 'Old Grudge' }]);
	});

	test('a starter renamed to its own name stores nothing, and a blank name hides it', () => {
		expect(withRivalryRenamed(empty, 'ironBowl', ' Iron  Bowl ').names).toEqual({});
		expect(withRivalryRenamed(empty, 'ironBowl', 'Bama Week').names).toEqual({ ironBowl: 'Bama Week' });
		expect(withRivalryRenamed(empty, 'ironBowl', '').names).toEqual({ ironBowl: '' });
		expect(withRivalryRenamed(empty, 'uclaUsc', '').names).toEqual({});
	});

	test('a side must be one of the pair, and clearing it roots for neither', () => {
		const rooted = withRivalrySide(empty, 'ironBowl', '333');
		expect(rooted.sides).toEqual({ ironBowl: '333' });
		expect(withRivalrySide(rooted, 'ironBowl', '999').sides).toEqual({});
		expect(withRivalrySide(rooted, 'ironBowl', undefined).sides).toEqual({});
		expect(withRivalrySide(rooted, 'ironBowl', 'none').sides).toEqual({ ironBowl: 'none' });
	});

	test('adds a custom rivalry, then renames, roots in and removes it', () => {
		const added = withCustomRivalryAdded(empty, { teams: ['nfl:21', 'nfl:12'] });
		if (!added.ok) throw new Error(added.problem);
		expect(added.id).toBe(customRivalryId(0));
		const named = withRivalryRenamed(added.rivalries, added.id, 'LVII');
		const rooted = withRivalrySide(named, added.id, 'nfl:21');
		expect(rooted.custom).toEqual([{ teams: ['nfl:21', 'nfl:12'], name: 'LVII', side: 'nfl:21' }]);
		expect(withRivalryRenamed(rooted, added.id, '  ').custom).toEqual([{ teams: ['nfl:21', 'nfl:12'], side: 'nfl:21' }]);
		expect(withCustomRivalryRemoved(rooted, added.id).custom).toEqual([]);
	});

	test('refuses a pair that already exists, even across sports or competitions, and names the one it found', () => {
		expect(withCustomRivalryAdded(empty, { teams: ['cbase:55', 'cbase:148'] })).toEqual({ ok: false, problem: 'exists', id: 'ironBowl' });
		expect(withCustomRivalryAdded(empty, { teams: ['ucl:124', 'ucl:132'] })).toEqual({ ok: false, problem: 'exists', id: 'derKlassiker' });
		const added = withCustomRivalryAdded(empty, { teams: ['epl:359', 'ucl:382'] });
		if (!added.ok) throw new Error(added.problem);
		expect(withCustomRivalryAdded(added.rivalries, { teams: ['uel:382', 'epl:359'] })).toEqual({ ok: false, problem: 'exists', id: 'custom:0' });
	});

	test('refuses a pair that can never meet', () => {
		expect(withCustomRivalryAdded(empty, { teams: ['nfl:6', 'nba:2'] })).toEqual({ ok: false, problem: 'invalid' });
		expect(withCustomRivalryAdded(empty, { teams: ['ncaaf:333', 'csoft:560'] })).toEqual({ ok: false, problem: 'invalid' });
	});

	test(`stops at ${customRivalryLimit} custom rivalries`, () => {
		let rivalries = empty;
		for (let at = 0; at < customRivalryLimit; at++) {
			const result = withCustomRivalryAdded(rivalries, { teams: ['mlb:1', `mlb:${at + 100}`] });
			if (!result.ok) throw new Error(result.problem);
			rivalries = result.rivalries;
		}
		expect(withCustomRivalryAdded(rivalries, { teams: ['mlb:1', 'mlb:999'] })).toEqual({ ok: false, problem: 'full' });
	});
});
