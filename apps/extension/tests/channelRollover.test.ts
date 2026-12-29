import type { Game } from '@arenaswap/core/types';
import { makeGame } from '../cypress/support/fixtures';
import {
	applyChannelRollovers,
	channelArrivals,
	channelLineup,
	channelNudges,
	nextChannelSlot,
	pickForSlot,
	resolveChannelRollovers,
	spotOf,
	stopAtSlot,
	type ResolveChannelRolloversParams,
} from '../utils/channelRollover';

const at = (time: string): string => `2026-12-20T${time}:00Z`;

const early = makeGame('early', { league: 'nfl', sportType: 'football', status: 'post', startTime: at('18:00'), tvNetworks: ['CBS'] });
const onCbs = (id: string, time: string, overrides: Partial<Game> = {}) => makeGame(id, {
	league: 'nfl', sportType: 'football', status: 'pre', startTime: at(time), tvNetworks: ['CBS'], ...overrides,
});
const late = onCbs('late', '21:25');
const endedAt = Date.parse(at('21:10'));
const ids = (games: readonly Game[]) => games.map(game => game.id);

const base: ResolveChannelRolloversParams = {
	registry: [{ tabId: 1, gameId: 'early' }],
	finishedGames: [early],
	games: [early, late],
	openTabIds: new Set([1]),
	now: endedAt,
};

describe('nextChannelSlot', () => {
	test('finds the next slot on the same TV network, and nothing on other networks or streaming', () => {
		const games = [
			early,
			late,
			onCbs('night', '23:30'),
			onCbs('fox', '21:25', { tvNetworks: ['FOX'] }),
			onCbs('stream', '21:25', { tvNetworks: undefined, broadcasts: ['CBS'] }),
		];
		expect(nextChannelSlot(spotOf(early)!, games)).toMatchObject({ startsAt: Date.parse(at('21:25')), network: 'CBS' });
		expect(ids(nextChannelSlot(spotOf(early)!, games)!.channelGames)).toEqual(['late']);
	});

	test('groups every regional game in the slot, and ignores games that start alongside this one', () => {
		const games = [early, onCbs('alongside', '18:00', { status: 'in' }), onCbs('b', '21:25'), onCbs('a', '21:05'), onCbs('c', '21:25')];
		expect(ids(nextChannelSlot(spotOf(early)!, games)!.channelGames)).toEqual(['a', 'b', 'c']);
	});

	test('has nothing when the channel is dark until tomorrow, or the games are over or postponed', () => {
		expect(nextChannelSlot(spotOf(early)!, [onCbs('tomorrow', '23:30', { startTime: '2026-12-21T18:00:00Z' })])).toBeNull();
		expect(nextChannelSlot(spotOf(early)!, [onCbs('done', '21:25', { status: 'post' }), onCbs('off', '21:25', { disruption: 'postponed' })])).toBeNull();
		expect(spotOf({ ...early, tvNetworks: undefined })).toBeNull();
	});
});

describe('channelLineup', () => {
	const saturday = [
		{ ...early, status: 'in' as const },
		onCbs('a', '21:25'), onCbs('b', '21:25'),
		onCbs('prime', '01:20', { startTime: '2026-12-21T01:20:00Z' }),
	];

	test('lays out the rest of the day, one slot after another', () => {
		const lineup = channelLineup(saturday[0]!, saturday, [{ tabId: 1, gameId: 'early' }]);
		expect(lineup.map(slot => ids(slot.channelGames))).toEqual([['a', 'b'], ['prime']]);
		expect(lineup.map(slot => slot.followed?.id)).toEqual([undefined, 'prime']);
	});

	test('a pick decides its slot and the chain carries on from it', () => {
		const lineup = channelLineup(saturday[0]!, saturday, [{ tabId: 1, gameId: 'early', channelPicks: ['b'] }]);
		expect(lineup.map(slot => slot.followed?.id)).toEqual(['b', 'prime']);
	});

	test('a pick can be any game around the slot, even off the channel', () => {
		const elsewhere = onCbs('elsewhere', '21:30', { tvNetworks: ['FOX'] });
		const lineup = channelLineup(saturday[0]!, [...saturday, elsewhere], [{ tabId: 1, gameId: 'early', channelPicks: ['elsewhere'] }]);
		expect(lineup[0]?.followed?.id).toBe('elsewhere');
	});

	test('is empty for a game without a tab', () => {
		expect(channelLineup(saturday[0]!, saturday, [])).toEqual([]);
	});
});

describe('channelArrivals', () => {
	test('tells each upcoming card which channel tab is on its way, and after what', () => {
		const games = [{ ...early, status: 'in' as const }, late, onCbs('prime', '01:20', { startTime: '2026-12-21T01:20:00Z' })];
		const arrivals = channelArrivals(games, [{ tabId: 1, gameId: 'early' }]);
		expect(arrivals.get('late')).toEqual([{ tabId: 1, slotStartsAt: Date.parse(at('21:25')), after: games[0], network: 'CBS', coming: true }]);
		expect(arrivals.get('prime')?.[0]).toMatchObject({ after: late, coming: true });
	});

	test('offers the tab to every regional game until one is picked, and leaves later slots without an "after"', () => {
		const games = [{ ...early, status: 'in' as const }, onCbs('a', '21:25'), onCbs('b', '21:25'), onCbs('prime', '01:20', { startTime: '2026-12-21T01:20:00Z' })];
		const arrivals = channelArrivals(games, [{ tabId: 1, gameId: 'early' }]);
		expect(arrivals.get('a')?.[0]?.coming).toBe(false);
		expect(arrivals.get('b')?.[0]?.coming).toBe(false);
		expect(arrivals.get('prime')?.[0]).toMatchObject({ after: undefined, coming: true });
	});

	test('skips a game that already has its own tab', () => {
		const games = [{ ...early, status: 'in' as const }, late];
		expect(channelArrivals(games, [{ tabId: 1, gameId: 'early' }, { tabId: 2, gameId: 'late' }]).get('late')).toBeUndefined();
	});
});

describe('resolveChannelRollovers', () => {
	test('moves the tab to the only next game on the channel', () => {
		expect(resolveChannelRollovers(base)).toEqual([{ tabId: 1, fromGame: early, toGame: late, network: 'CBS' }]);
	});

	test('waits for a pick when the slot is regional, then follows it', () => {
		const games = [early, onCbs('a', '21:25'), onCbs('b', '21:25')];
		expect(resolveChannelRollovers({ ...base, games })).toEqual([]);
		const picked = resolveChannelRollovers({ ...base, games, registry: [{ tabId: 1, gameId: 'early', channelPicks: ['b'] }] });
		expect(picked.map(rollover => rollover.toGame.id)).toEqual(['b']);
	});

	test('leaves the game to a tab that already has it', () => {
		expect(resolveChannelRollovers({ ...base, registry: [...base.registry, { tabId: 2, gameId: 'late' }], openTabIds: new Set([1, 2]) })).toEqual([]);
	});

	test('follows the channel across a gap of up to two hours, and not past it', () => {
		expect(resolveChannelRollovers({ ...base, now: Date.parse(at('19:30')) })).toHaveLength(1);
		expect(resolveChannelRollovers({ ...base, now: Date.parse(at('19:20')) })).toEqual([]);
		const started = [early, { ...late, status: 'in' as const }];
		expect(resolveChannelRollovers({ ...base, games: started, now: Date.parse(at('17:00')) })).toHaveLength(1);
	});

	test('ignores closed tabs and games that have not finished', () => {
		expect(resolveChannelRollovers({ ...base, openTabIds: new Set() })).toEqual([]);
		expect(resolveChannelRollovers({ ...base, finishedGames: [] })).toEqual([]);
	});

	test('two channel tabs never land on the same game', () => {
		const other = makeGame('other', { ...early, id: 'other' });
		const rollovers = resolveChannelRollovers({
			...base,
			registry: [{ tabId: 1, gameId: 'early' }, { tabId: 2, gameId: 'other' }],
			finishedGames: [early, other],
			openTabIds: new Set([1, 2]),
		});
		expect(rollovers.map(rollover => rollover.tabId)).toEqual([1]);
	});
});

describe('registry edits', () => {
	test('a rolled tab carries the new game and keeps picks for later slots', () => {
		const registry = [{ tabId: 1, gameId: 'early', channelPicks: ['late', 'prime'] }, { tabId: 2, gameId: 'x' }];
		const rolled = applyChannelRollovers(registry, [{ tabId: 1, fromGame: early, toGame: late }]);
		expect(rolled).toEqual([{ tabId: 1, gameId: 'late', channelPicks: ['prime'] }, { tabId: 2, gameId: 'x' }]);
		expect(applyChannelRollovers([{ tabId: 1, gameId: 'early', channelPicks: ['late'] }], [{ tabId: 1, fromGame: early, toGame: late }]))
			.toEqual([{ tabId: 1, gameId: 'late' }]);
	});

	test('a pick replaces the earlier pick for the same slot only', () => {
		const games = [onCbs('a', '21:25'), onCbs('b', '21:25'), onCbs('prime', '01:20', { startTime: '2026-12-21T01:20:00Z' })];
		const slot = Date.parse(at('21:25'));
		const registry = [{ tabId: 1, gameId: 'early', channelPicks: ['a', 'prime'] }, { tabId: 2, gameId: 'x' }];
		expect(pickForSlot(registry, 1, slot, 'b', games)).toEqual([{ tabId: 1, gameId: 'early', channelPicks: ['prime', 'b'] }, { tabId: 2, gameId: 'x' }]);
		expect(pickForSlot([{ tabId: 1, gameId: 'early', channelPicks: ['a'] }], 1, slot, undefined, games)).toEqual([{ tabId: 1, gameId: 'early' }]);
	});
});

describe('stopping the channel', () => {
	const prime = onCbs('prime', '01:20', { startTime: '2026-12-21T01:20:00Z' });
	const games = [early, late, prime];
	const lateAt = Date.parse(at('21:25'));
	const primeAt = Date.parse('2026-12-21T01:20:00Z');
	const registry = [{ tabId: 1, gameId: 'early', channelPicks: ['late'] }];

	test('keeps the tab where it is and ends the lineup at that row', () => {
		const stopped = stopAtSlot(registry, 1, lateAt, games);
		expect(stopped).toEqual([{ tabId: 1, gameId: 'early', channelStopAt: lateAt }]);
		expect(resolveChannelRollovers({ ...base, games, registry: stopped })).toEqual([]);
		expect(channelLineup(early, games, stopped).map(slot => [slot.stopped, slot.followed])).toEqual([[true, undefined]]);
		expect(channelArrivals([{ ...early, status: 'in' as const }, late, prime], stopped).size).toBe(0);
	});

	test('follows the channel up to a later row that stops it, and stays stopped after the roll', () => {
		const stopped = stopAtSlot(registry, 1, primeAt, games);
		const rollovers = resolveChannelRollovers({ ...base, games, registry: stopped });
		expect(rollovers.map(rollover => rollover.toGame.id)).toEqual(['late']);
		expect(applyChannelRollovers(stopped, rollovers)).toEqual([{ tabId: 1, gameId: 'late', channelStopAt: primeAt }]);
	});

	test('picking a game on the stopped row or a later one starts it again, an earlier row does not', () => {
		const stopped = stopAtSlot(registry, 1, primeAt, games);
		expect(pickForSlot(stopped, 1, primeAt, 'prime', games)[0]?.channelStopAt).toBeUndefined();
		expect(pickForSlot(stopped, 1, lateAt, 'late', games)[0]?.channelStopAt).toBe(primeAt);
	});

	test('never asks for a regional pick on a stopped row', () => {
		const lateInGame = { ...early, status: 'in' as const, period: 4, clockSeconds: 600 };
		const regional = [lateInGame, onCbs('a', '21:25'), onCbs('b', '21:25')];
		const stopped = stopAtSlot([{ tabId: 1, gameId: 'early' }], 1, lateAt, regional);
		expect(channelNudges(stopped, [lateInGame], regional, new Set())).toEqual([]);
	});
});

describe('channelNudges', () => {
	const live = (clockSeconds: number, period: number) => ({ ...early, status: 'in' as const, period, clockSeconds });
	const regional = [onCbs('a', '21:25'), onCbs('b', '21:25')];

	test('asks once the early game is in its final stretch with a regional slot and no pick', () => {
		const lateInGame = live(600, 4);
		expect(channelNudges([{ tabId: 1, gameId: 'early' }], [lateInGame], [lateInGame, ...regional], new Set())).toHaveLength(1);
		expect(channelNudges([{ tabId: 1, gameId: 'early' }], [lateInGame], [lateInGame, ...regional], new Set(['early']))).toEqual([]);
	});

	test('stays quiet early in the game, once picked, or when only one game is next', () => {
		const firstHalf = live(600, 2);
		expect(channelNudges([{ tabId: 1, gameId: 'early' }], [firstHalf], [firstHalf, ...regional], new Set())).toEqual([]);
		const lateInGame = live(600, 4);
		expect(channelNudges([{ tabId: 1, gameId: 'early', channelPicks: ['a'] }], [lateInGame], [lateInGame, ...regional], new Set())).toEqual([]);
		expect(channelNudges([{ tabId: 1, gameId: 'early' }], [lateInGame], [lateInGame, late], new Set())).toEqual([]);
	});
});
