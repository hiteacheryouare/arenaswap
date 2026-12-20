import type { Game } from '@arenaswap/core/types';
import { makeGame } from '../cypress/support/fixtures';
import {
	applyChannelRollovers,
	channelOf,
	nextOnChannel,
	pickNextGame,
	resolveChannelRollovers,
	type ResolveChannelRolloversParams,
} from '../utils/channelRollover';

const at = (time: string): string => `2026-12-20T${time}:00Z`;

const early = makeGame('early', { status: 'post', startTime: at('18:00'), tvNetworks: ['CBS'] });
const lateOnCbs = (id: string, overrides: Partial<Game> = {}) => makeGame(id, { status: 'pre', startTime: at('21:25'), tvNetworks: ['CBS'], ...overrides });
const endedAt = Date.parse(at('21:10'));

const base: ResolveChannelRolloversParams = {
	registry: [{ tabId: 1, gameId: 'early' }],
	finishedGames: [early],
	games: [early, lateOnCbs('late')],
	openTabIds: new Set([1]),
	now: endedAt,
};

describe('nextOnChannel', () => {
	test('finds the next slot on the same TV network and nothing on other networks or streaming', () => {
		const games = [
			early,
			lateOnCbs('late'),
			lateOnCbs('night', { startTime: at('23:30') }),
			lateOnCbs('fox', { tvNetworks: ['FOX'] }),
			lateOnCbs('stream', { tvNetworks: undefined, broadcasts: ['CBS'] }),
		];
		expect(nextOnChannel(early, games).map(game => game.id)).toEqual(['late']);
	});

	test('returns every regional game in the slot, and ignores games that start alongside this one', () => {
		const games = [
			early,
			makeGame('alongside', { status: 'in', startTime: at('18:00'), tvNetworks: ['CBS'] }),
			lateOnCbs('b'),
			lateOnCbs('a', { startTime: at('21:05') }),
			lateOnCbs('c'),
		];
		expect(nextOnChannel(early, games).map(game => game.id)).toEqual(['a', 'b', 'c']);
	});

	test('has nothing for a game off TV, or when the channel is dark until tomorrow', () => {
		expect(nextOnChannel({ ...early, tvNetworks: undefined }, [lateOnCbs('late')])).toEqual([]);
		expect(nextOnChannel(early, [lateOnCbs('tomorrow', { startTime: '2026-12-21T18:00:00Z' })])).toEqual([]);
	});

	test('skips finished and postponed games', () => {
		expect(nextOnChannel(early, [lateOnCbs('done', { status: 'post' }), lateOnCbs('off', { disruption: 'postponed' })])).toEqual([]);
	});
});

describe('channelOf', () => {
	test('names the network only when every next game shares the same one with this game', () => {
		const simulcast = { ...early, tvNetworks: ['ESPN', 'ABC'] };
		expect(channelOf(simulcast, [lateOnCbs('x', { tvNetworks: ['ABC'] })])).toBe('ABC');
		expect(channelOf(simulcast, [lateOnCbs('x', { tvNetworks: ['ABC'] }), lateOnCbs('y', { tvNetworks: ['ESPN'] })])).toBeUndefined();
	});
});

describe('resolveChannelRollovers', () => {
	test('moves the tab to the only next game on the channel', () => {
		expect(resolveChannelRollovers(base)).toEqual([
			{ tabId: 1, fromGame: early, toGame: base.games[1], network: 'CBS' },
		]);
	});

	test('waits for a pick when the channel has several games next, then follows it', () => {
		const games = [early, lateOnCbs('a'), lateOnCbs('b')];
		expect(resolveChannelRollovers({ ...base, games })).toEqual([]);
		const picked = resolveChannelRollovers({ ...base, games, registry: [{ tabId: 1, gameId: 'early', nextGameId: 'b' }] });
		expect(picked.map(rollover => rollover.toGame.id)).toEqual(['b']);
	});

	test('leaves the game to a tab that already has it', () => {
		expect(resolveChannelRollovers({ ...base, registry: [...base.registry, { tabId: 2, gameId: 'late' }], openTabIds: new Set([1, 2]) })).toEqual([]);
	});

	test('only rolls when the next game is on, or starts within 30 minutes', () => {
		expect(resolveChannelRollovers({ ...base, now: Date.parse(at('20:30')) })).toEqual([]);
		expect(resolveChannelRollovers({ ...base, now: Date.parse(at('20:56')) })).toHaveLength(1);
		const started = [early, lateOnCbs('late', { status: 'in' })];
		expect(resolveChannelRollovers({ ...base, games: started, now: Date.parse(at('20:00')) })).toHaveLength(1);
	});

	test('ignores closed tabs and games that have not finished', () => {
		expect(resolveChannelRollovers({ ...base, openTabIds: new Set() })).toEqual([]);
		expect(resolveChannelRollovers({ ...base, finishedGames: [] })).toEqual([]);
	});

	test('two channel tabs never land on the same game', () => {
		const otherEarly = makeGame('other', { status: 'post', startTime: at('18:00'), tvNetworks: ['CBS'] });
		const rollovers = resolveChannelRollovers({
			...base,
			registry: [{ tabId: 1, gameId: 'early' }, { tabId: 2, gameId: 'other' }],
			finishedGames: [early, otherEarly],
			openTabIds: new Set([1, 2]),
		});
		expect(rollovers.map(rollover => rollover.tabId)).toEqual([1]);
	});
});

describe('registry edits', () => {
	test('a rolled tab carries the new game and drops its old pick', () => {
		const registry = [{ tabId: 1, gameId: 'early', nextGameId: 'late' }, { tabId: 2, gameId: 'x' }];
		const rollovers = resolveChannelRollovers({ ...base, registry, openTabIds: new Set([1, 2]) });
		expect(applyChannelRollovers(registry, rollovers)).toEqual([{ tabId: 1, gameId: 'late' }, { tabId: 2, gameId: 'x' }]);
	});

	test('picking sets and clears the next game for one tab', () => {
		const picked = pickNextGame([{ tabId: 1, gameId: 'early' }, { tabId: 2, gameId: 'x' }], 1, 'b');
		expect(picked).toEqual([{ tabId: 1, gameId: 'early', nextGameId: 'b' }, { tabId: 2, gameId: 'x' }]);
		expect(pickNextGame(picked, 1, undefined)).toEqual([{ tabId: 1, gameId: 'early' }, { tabId: 2, gameId: 'x' }]);
	});
});
