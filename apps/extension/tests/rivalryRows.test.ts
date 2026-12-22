import { createEmptyRivalries } from '@arenaswap/core';
import type { LeagueId, StoredRivalries } from '@arenaswap/core';
import type { EspnTeamEntry } from '@arenaswap/sideline';
import { pinnedRivalryRows, rivalryCandidates, rivalryRowsFor } from '../utils/rivalryRows';

const team = (leagueId: LeagueId, id: string, name: string, shortName?: string): EspnTeamEntry => (
	{ leagueId, id, name, abbreviation: name.slice(0, 3).toUpperCase(), ...(shortName ? { shortName } : {}) }
);

const alabamaHoops = team('ncaab', '333', 'Alabama Crimson Tide', 'Alabama');
const auburnHoops = team('ncaab', '2', 'Auburn Tigers', 'Auburn');
const alabamaBaseball = team('cbase', '148', 'Alabama Crimson Tide', 'Alabama');
const auburnBaseball = team('cbase', '55', 'Auburn Tigers', 'Auburn');
const yankees = team('mlb', '10', 'New York Yankees', 'Yankees');
const redSox = team('mlb', '2', 'Boston Red Sox', 'Red Sox');
const cubs = team('mlb', '16', 'Chicago Cubs', 'Cubs');
const madrid = team('laliga', '86', 'Real Madrid');
const atleti = team('ucl', '1068', 'Atlético Madrid');

const stored = (change: Partial<StoredRivalries> = {}): StoredRivalries => ({ ...createEmptyRivalries(), ...change });
const ids = (rows: { id: string }[]) => rows.map(row => row.id);

describe('rivalryRowsFor', () => {
	test('lists a starter only when both of its teams are in a league the fan tracks', () => {
		expect(ids(rivalryRowsFor(stored(), [yankees, redSox], [yankees, redSox]))).toEqual(['yankeesRedSox']);
		expect(ids(rivalryRowsFor(stored(), [yankees], [yankees, redSox]))).toEqual([]);
	});

	test('finds a college pair through any college sport, baseball included, and files it under College', () => {
		const [fromHoops] = rivalryRowsFor(stored(), [alabamaHoops, auburnHoops], [alabamaHoops, auburnHoops]).filter(row => row.id === 'ironBowl');
		const [fromBaseball] = rivalryRowsFor(stored(), [alabamaBaseball, auburnBaseball], [alabamaBaseball, auburnBaseball]).filter(row => row.id === 'ironBowl');
		expect(fromHoops).toMatchObject({ group: 'college', realm: 'college', teams: [alabamaHoops, auburnHoops] });
		expect(fromBaseball).toMatchObject({ group: 'college', teams: [alabamaBaseball, auburnBaseball] });
	});

	test('finds a club derby through the Champions League when the domestic league is off', () => {
		const [derby] = rivalryRowsFor(stored(), [madrid, atleti], [madrid, atleti]).filter(row => row.id === 'madridDerby');
		expect(derby).toMatchObject({ group: 'laliga', realm: 'club' });
	});

	test('reads the fan\'s side, name and unchecked starters, and puts their own rivalries first', () => {
		const rows = rivalryRowsFor(
			stored({ off: ['yankeesRedSox'], sides: { yankeesRedSox: '2' }, custom: [{ teams: ['mlb:16', 'mlb:10'], name: 'Ours', side: 'mlb:10' }] }),
			[yankees, redSox, cubs],
			[yankees, redSox, cubs],
		);
		expect(rows.map(({ id, isOn, sideIndex, name }) => ({ id, isOn, sideIndex, name }))).toEqual([
			{ id: 'custom:0', isOn: true, sideIndex: 1, name: 'Ours' },
			{ id: 'yankeesRedSox', isOn: false, sideIndex: 1, name: undefined },
		]);
	});
});

describe('pinnedRivalryRows', () => {
	test('pins the fan\'s own rivalries, the ones with a side, and the starters a favorite plays in', () => {
		const rows = rivalryRowsFor(
			stored({ custom: [{ teams: ['mlb:16', 'mlb:10'] }] }),
			[yankees, redSox, cubs, alabamaHoops, auburnHoops],
			[yankees, redSox, cubs, alabamaHoops, auburnHoops],
		);
		expect(ids(pinnedRivalryRows(rows, []))).toEqual(['custom:0']);
		expect(ids(pinnedRivalryRows(rows, ['ncaaf:333']))).toEqual(['custom:0', 'ironBowl']);
		expect(ids(pinnedRivalryRows(rows, ['mlb:2']))).toEqual(['custom:0', 'yankeesRedSox']);
	});
});

describe('rivalryCandidates', () => {
	test('lists every team until one is picked, then only teams it can meet, each school once', () => {
		const teams = [yankees, cubs, alabamaHoops, auburnHoops, alabamaBaseball, auburnBaseball];
		expect(rivalryCandidates(teams, undefined)).toHaveLength(teams.length);
		expect(rivalryCandidates(teams, yankees)).toEqual([cubs]);
		expect(rivalryCandidates(teams, alabamaBaseball)).toEqual([auburnHoops]);
	});
});
