import type { Game } from '@arenaswap/core/types';
import { createDvr, dvrRetentionMs } from '../utils/dvr';

const day = 24 * 60 * 60 * 1000;
const startMs = Date.UTC(2027, 0, 1, 18);

const gameOf = (overrides: Partial<Game> = {}): Game => ({
	id: 'g', league: 'epl', sportType: 'soccer', status: 'pre', period: 0, clockSeconds: 0, startTime: new Date(startMs).toISOString(),
	homeTeam: { id: 'h', name: 'Home', abbreviation: 'HOM', score: 0 }, awayTeam: { id: 'a', name: 'Away', abbreviation: 'AWY', score: 0 },
	...overrides,
});
const live = (clockSeconds: number, overrides: Partial<Game> = {}) => gameOf({ status: 'in', period: 1, clockSeconds, ...overrides });
const final = (overrides: Partial<Game> = {}) => gameOf({ status: 'post', period: 2, ...overrides });

const setUp = () => {
	const save = jest.fn().mockResolvedValue(undefined);
	const addFrame = jest.fn().mockResolvedValue(undefined);
	const deleteTape = jest.fn().mockResolvedValue(undefined);
	return { save, addFrame, deleteTape, dvr: createDvr({ save, addFrame, deleteTape }) };
};

test('DVR stays on after the browser restarts', async () => {
	const { save, dvr } = setUp();
	await dvr.start(gameOf(), startMs - day);
	const restarted = setUp().dvr;
	restarted.restore(save.mock.lastCall![0]);
	expect(restarted.isOn('g')).toBe(true);
	await restarted.stop('g');
	expect(restarted.isOn('g')).toBe(false);
});

test('the address of the video being followed is never stored', async () => {
	const { save, dvr } = setUp();
	await dvr.start(final({ league: 'nba', sportType: 'basketball' }), startMs);
	const place = { tapeAt: startMs, realAt: startMs, paused: false, following: true, video: { src: 'https://private.test/watch', duration: 9_000, at: 10, tapeAt: startMs } };
	await dvr.place('g', place);
	expect(JSON.stringify(save.mock.lastCall)).not.toContain('private.test');
	expect(dvr.placeOf('g')).toEqual(place);
});

test('a league we cannot rebuild is recorded from kickoff to the final, once per change', async () => {
	const { addFrame, dvr } = setUp();
	await dvr.start(gameOf(), startMs - day);
	await dvr.note([gameOf()], startMs - 1);
	await dvr.note([live(10)], startMs);
	await dvr.note([live(10)], startMs + 1);
	await dvr.note([live(30)], startMs + 2);
	await dvr.note([final()], startMs + 3);
	await dvr.note([final()], startMs + 4);
	expect(addFrame.mock.calls.map(([, frame]) => [frame.at, frame.game.status])).toEqual([[startMs, 'in'], [startMs + 2, 'in'], [startMs + 3, 'post']]);
});

test('a league we can rebuild is not recorded', async () => {
	const { addFrame, dvr } = setUp();
	await dvr.start(live(600, { league: 'nba', sportType: 'basketball' }), startMs);
	await dvr.note([live(300, { league: 'nba', sportType: 'basketball' })], startMs + 1);
	expect(addFrame).not.toHaveBeenCalled();
});

test('a finished game is kept for two weeks, then goes with its recording', async () => {
	const { deleteTape, dvr } = setUp();
	await dvr.start(live(10), startMs);
	await dvr.note([final()], startMs + 2);
	await dvr.note([], startMs + 13 * day);
	expect(dvr.finishedGames(false).map(game => game.id)).toEqual(['g']);
	await dvr.note([], startMs + dvrRetentionMs + day);
	expect(dvr.finishedGames(false)).toEqual([]);
	expect(deleteTape).toHaveBeenCalledWith('g');
});

test('DVR ends for a game that is called off', async () => {
	const { dvr } = setUp();
	await dvr.start(gameOf(), startMs - day);
	await dvr.note([final({ disruption: 'postponed' })], startMs);
	expect(dvr.isOn('g')).toBe(false);
});

test('a game that ended while the browser was closed is asked for again', async () => {
	const { dvr } = setUp();
	await dvr.start(gameOf(), startMs - day);
	expect(dvr.lostGames([], startMs)).toEqual([]);
	expect(dvr.lostGames([live(10)], startMs + day)).toEqual([]);
	expect(dvr.lostGames([], startMs + day).map(game => game.id)).toEqual(['g']);
	await dvr.note([final()], startMs + day);
	expect(dvr.lostGames([], startMs + day)).toEqual([]);
});

test('a demo game only shows up in demo mode', async () => {
	const { dvr } = setUp();
	await dvr.start(final({ id: 'mock-1' }), startMs);
	expect(dvr.finishedGames(false)).toEqual([]);
	expect(dvr.finishedGames(true)).toHaveLength(1);
});

test('broken storage is ignored', () => {
	const { dvr } = setUp();
	for (const stored of [null, 'x', { g: null }, { g: { game: { id: 'other' }, startedAt: 1 } }]) {
		dvr.restore(stored);
		expect(dvr.isOn('g')).toBe(false);
	}
});
