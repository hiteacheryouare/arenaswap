import { normalizeMissingTabs } from '@arenaswap/core';
import type { Game } from '@arenaswap/core/types';
import { makeGame } from '../cypress/support/fixtures';
import {
	claimLateTab,
	matchRememberedTabs,
	planRestore,
	readTabMemory,
	rememberTabs,
	standbyMemoryMs,
	stillMissing,
	type OpenTab,
	type PlanRestoreParams,
	type TabMemory,
} from '../utils/tabMemory';

const at = (time: string): string => `2026-12-20T${time}:00Z`;
const now = Date.parse(at('21:30'));

const live = makeGame('live');
const tonight = makeGame('tonight', { status: 'pre', startTime: at('23:00') });
const tomorrow = makeGame('tomorrow', { status: 'pre', startTime: '2026-12-21T18:00:00Z' });
const over = makeGame('over', { status: 'post' });

const onCbs = (id: string, time: string, overrides: Partial<Game> = {}) => makeGame(id, {
	league: 'nfl', sportType: 'football', status: 'pre', startTime: at(time), tvNetworks: ['CBS'], ...overrides,
});
const earlyCbs = onCbs('early', '18:00', { status: 'post' });
const lateCbs = onCbs('late', '21:25', { status: 'in' });

const espn = 'https://www.espn.com/watch/player/_/id/1';
const yttv = 'https://tv.youtube.com/watch/cbs';
const peacock = 'https://www.peacocktv.com/watch/playback/live/2';
const standbyUrl = 'https://www.nbc.com/live';
const multiviewUrl = 'chrome-extension://abc/multiview.html';

const open = (id: number, url: string, muted = false): OpenTab => ({ id, url, muted });

const memory = (patch: Partial<TabMemory> = {}): TabMemory => ({
	seenAt: now - 60_000,
	games: [],
	standby: null,
	multiview: null,
	muted: [],
	...patch,
});

const restore = (patch: Partial<PlanRestoreParams>) => planRestore({
	memory: memory(),
	open: [],
	games: [live, tonight, tomorrow, over, earlyCbs, lateCbs],
	registry: [],
	standbyTabId: null,
	now,
	...patch,
});

describe('rememberTabs', () => {
	test('writes down the address behind every tab ArenaSwap manages', () => {
		const remembered = rememberTabs({
			registry: [{ tabId: 4, gameId: 'live' }, { tabId: 5, gameId: 'early', channelPicks: ['late'] }, { tabId: 9, gameId: 'gone' }],
			standbyTabId: 6,
			multiview: { tabId: 7, stored: { session: { tabId: 7 } } },
			mutedTabIds: [5, 9],
			tabs: [{ id: 4, url: espn }, { id: 5, url: yttv }, { id: 6, url: standbyUrl }, { id: 7, url: multiviewUrl }, { id: 8 }],
			now,
		});
		expect(remembered).toEqual({
			seenAt: now,
			games: [{ tabId: 4, url: espn, gameId: 'live' }, { tabId: 5, url: yttv, gameId: 'early', channelPicks: ['late'] }],
			standby: { tabId: 6, url: standbyUrl },
			multiview: { tabId: 7, url: multiviewUrl, stored: { session: { tabId: 7 } } },
			muted: [{ tabId: 5, url: yttv }],
		});
	});

	test('reads back what it wrote, and nothing from a record it cannot trust', () => {
		const written = memory({ games: [{ tabId: 4, url: espn, gameId: 'live' }], standby: { tabId: 6, url: standbyUrl } });
		expect(readTabMemory(JSON.parse(JSON.stringify(written)))).toEqual(written);
		expect(readTabMemory(null)).toBeNull();
		expect(readTabMemory({ games: [] })).toBeNull();
		expect(readTabMemory({ seenAt: 1, games: [{ tabId: 'x', url: espn, gameId: 'live' }, { tabId: 2, url: '', gameId: 'live' }] })!.games).toEqual([]);
	});
});

describe('matchRememberedTabs', () => {
	test('keeps a tab whose id survived, as it does through an extension update', () => {
		expect(matchRememberedTabs([{ tabId: 4, url: espn }], [open(3, espn), open(4, espn)])).toEqual([4]);
	});

	test('finds a restored tab by its address when the browser handed it a new id', () => {
		expect(matchRememberedTabs([{ tabId: 4, url: espn }, { tabId: 5, url: yttv }], [open(40, yttv), open(41, espn)])).toEqual([41, 40]);
	});

	test('pairs two tabs on the same address one to one, and leaves the third without a tab', () => {
		const wanted = [{ tabId: 1, url: espn }, { tabId: 2, url: espn }, { tabId: 3, url: espn }];
		expect(matchRememberedTabs(wanted, [open(10, espn), open(11, espn)])).toEqual([10, 11, null]);
	});

	test('looks past a changed #fragment, but not past a different page', () => {
		expect(matchRememberedTabs([{ tabId: 1, url: `${espn}#live` }], [open(10, espn)])).toEqual([10]);
		expect(matchRememberedTabs([{ tabId: 1, url: espn }], [open(10, `${espn}?replay=1`)])).toEqual([null]);
	});

	test('never hands out a tab that is already taken', () => {
		expect(matchRememberedTabs([{ tabId: 1, url: espn }], [open(10, espn)], new Set([10]))).toEqual([null]);
	});
});

describe('planRestore', () => {
	test('gives games that are live or start later today their tabs back, and drops the rest', () => {
		const plan = restore({
			memory: memory({
				games: [
					{ tabId: 1, url: espn, gameId: 'live' },
					{ tabId: 2, url: peacock, gameId: 'tonight' },
					{ tabId: 3, url: 'https://a.example/tomorrow', gameId: 'tomorrow' },
					{ tabId: 4, url: 'https://a.example/over', gameId: 'over' },
					{ tabId: 5, url: 'https://a.example/unknown', gameId: 'not-on-the-slate' },
				],
			}),
			open: [open(11, espn), open(12, peacock), open(13, 'https://a.example/tomorrow'), open(14, 'https://a.example/over'), open(15, 'https://a.example/unknown')],
		});
		expect(plan.registry).toEqual([{ tabId: 11, gameId: 'live' }, { tabId: 12, gameId: 'tonight' }]);
		expect(plan.missing).toEqual([]);
	});

	test('moves a TV channel tab on to the game the channel is showing now', () => {
		const plan = restore({ memory: memory({ games: [{ tabId: 1, url: yttv, gameId: 'early' }] }), open: [open(11, yttv)] });
		expect(plan.registry).toEqual([{ tabId: 11, gameId: 'late' }]);
	});

	test('follows the pick the fan made for a regional slot, and drops the tab when there was none', () => {
		const regional = [earlyCbs, onCbs('east', '21:25', { status: 'in' }), onCbs('west', '21:25', { status: 'in' })];
		const remembered = (picks?: string[]) => memory({ games: [{ tabId: 1, url: yttv, gameId: 'early', ...(picks ? { channelPicks: picks } : {}) }] });
		expect(restore({ games: regional, memory: remembered(['west']), open: [open(11, yttv)] }).registry).toEqual([{ tabId: 11, gameId: 'west' }]);
		expect(restore({ games: regional, memory: remembered(), open: [open(11, yttv)] }).registry).toEqual([]);
	});

	test('offers to reopen a live game whose tab did not come back, with the game it would show', () => {
		const plan = restore({
			memory: memory({
				games: [
					{ tabId: 1, url: espn, gameId: 'live' },
					{ tabId: 2, url: 'https://a.example/over', gameId: 'over' },
					{ tabId: 3, url: yttv, gameId: 'early', channelPicks: ['other'] },
				],
			}),
		});
		expect(plan.registry).toEqual([]);
		expect(plan.missing).toEqual([{ url: espn, gameId: 'live' }, { url: yttv, gameId: 'late', channelPicks: ['other'] }]);
	});

	test('brings the Standby Stream back, or offers to reopen it, for a day', () => {
		const standby = { tabId: 6, url: standbyUrl };
		expect(restore({ memory: memory({ standby }), open: [open(16, standbyUrl)] }).standbyTabId).toBe(16);
		expect(restore({ memory: memory({ standby }) }).missing).toEqual([{ url: standbyUrl }]);

		const stale = restore({ memory: memory({ standby, seenAt: now - standbyMemoryMs - 1 }), open: [open(16, standbyUrl)] });
		expect(stale.standbyTabId).toBeNull();
		expect(stale.missing).toEqual([]);
	});

	test('picks Multiview up on the page the browser restored', () => {
		const stored = { session: { tabId: 7, boxes: [] } };
		const plan = restore({ memory: memory({ multiview: { tabId: 7, url: multiviewUrl, stored } }), open: [open(17, multiviewUrl)] });
		expect(plan.multiview).toEqual({ tabId: 17, stored });
	});

	test('remembers which restored tabs it muted, only where the browser kept them muted', () => {
		const plan = restore({
			memory: memory({
				games: [{ tabId: 1, url: espn, gameId: 'live' }, { tabId: 2, url: peacock, gameId: 'tonight' }, { tabId: 4, url: 'https://a.example/over', gameId: 'over' }],
				muted: [{ tabId: 1, url: espn }, { tabId: 2, url: peacock }, { tabId: 4, url: 'https://a.example/over' }],
			}),
			open: [open(11, espn, true), open(12, peacock, false), open(14, 'https://a.example/over', true)],
		});
		expect(plan.mutedTabIds).toEqual([11, 14]);
	});

	test('leaves a game or tab the fan already assigned again alone', () => {
		const plan = restore({
			memory: memory({ games: [{ tabId: 1, url: espn, gameId: 'live' }, { tabId: 2, url: peacock, gameId: 'tonight' }] }),
			open: [open(11, espn), open(12, peacock)],
			registry: [{ tabId: 11, gameId: 'other' }, { tabId: 20, gameId: 'tonight' }],
		});
		expect(plan.registry).toEqual([]);
	});
});

describe('the tabs that did not come back', () => {
	test('stop being offered once their game ends or gets a tab of its own', () => {
		const missing = [{ url: standbyUrl }, { url: espn, gameId: 'live' }, { url: peacock, gameId: 'tonight' }, { url: yttv, gameId: 'over' }];
		expect(stillMissing(missing, [live, tonight, over], [{ tabId: 3, gameId: 'tonight' }], now)).toEqual([{ url: standbyUrl }, { url: espn, gameId: 'live' }]);
	});

	test('are claimed by a slow tab that turns up after the restore', () => {
		const missing = [{ url: standbyUrl }, { url: espn, gameId: 'live' }];
		expect(claimLateTab(missing, open(30, espn))).toEqual({ entry: { url: espn, gameId: 'live' }, rest: [{ url: standbyUrl }] });
		expect(claimLateTab(missing, open(31, peacock))).toBeNull();
	});

	test('read back from storage without the junk', () => {
		expect(normalizeMissingTabs([{ url: espn, gameId: 'live' }, { url: '' }, { gameId: 'x' }, { url: standbyUrl, gameId: 4 }])).toEqual([
			{ url: espn, gameId: 'live' },
			{ url: standbyUrl },
		]);
	});
});

describe('tabs held for a league that has not answered', () => {
	const held = memory({
		games: [{ tabId: 4, url: espn, gameId: 'live', league: 'nba' }, { tabId: 5, url: yttv, gameId: 'unknown', league: 'nhl' }],
		multiview: { tabId: 7, url: multiviewUrl, stored: {} },
		muted: [{ tabId: 4, url: espn }, { tabId: 5, url: yttv }],
	});
	const tabs = [open(40, espn, true), open(41, yttv, true), open(42, multiviewUrl)];

	test('keep their game, their mute and the Multiview that may need them until it does', () => {
		const plan = restore({ memory: held, open: tabs, hasAnswered: league => league === 'nba' });
		expect(plan).toMatchObject({ registry: [{ tabId: 40, gameId: 'live' }], mutedTabIds: [40], multiview: null, missing: [] });
		expect(plan.held).toEqual({ ...held, games: [{ ...held.games[1], matchedTabId: 41 }], muted: [held.muted[1]] });

		const moved = [open(40, espn, true), open(41, 'https://tv.youtube.com/signin', true), open(42, multiviewUrl)];
		const later = restore({ memory: plan.held!, open: moved, games: [live, makeGame('unknown')], registry: plan.registry });
		expect(later).toMatchObject({ registry: [{ tabId: 41, gameId: 'unknown' }], mutedTabIds: [41], multiview: { tabId: 42 }, held: null });
	});

	test('are let go once the league answers without their game', () => {
		expect(restore({ memory: held, open: tabs })).toMatchObject({ registry: [{ tabId: 40, gameId: 'live' }], held: null });
	});

	test('wait for every league when an ended channel game may roll over into any of them', () => {
		const channel = memory({ games: [{ tabId: 5, url: yttv, gameId: 'early', league: 'nfl' }] });
		const plan = restore({ memory: channel, open: tabs, games: [earlyCbs], hasAnswered: league => league === 'nfl' });
		expect(plan.held?.games.map(entry => entry.gameId)).toEqual(['early']);
		expect(restore({ memory: plan.held!, open: tabs, games: [earlyCbs, lateCbs] }).registry).toEqual([{ tabId: 41, gameId: 'late' }]);
	});
});
