import type { LeagueId } from '@arenaswap/core';
import { parseScoreboardEvents } from '../src/scoreboardEvent';

const suspendedScoreboard = (displayClock: string) => ({
	events: [{
		id: '401882849',
		date: '2026-10-10T12:00Z',
		competitions: [{
			competitors: [
				{ id: '1', homeAway: 'home', score: '1', team: { displayName: 'Rayo Vallecano', abbreviation: 'RAY' } },
				{ id: '2', homeAway: 'away', score: '0', team: { displayName: 'Athletic Club', abbreviation: 'ATH' } },
			],
			status: {
				period: 1,
				displayClock,
				type: { state: 'post', name: 'STATUS_SUSPENDED', description: 'Suspended', completed: false, shortDetail: 'Suspended' },
			},
		}],
	}],
});

const parse = (league: LeagueId, displayClock: string) => parseScoreboardEvents(suspendedScoreboard(displayClock), league)[0]!;

describe('a suspended game', () => {
	test('a suspended game stays live in soccer, reads finished in baseball, and a completed final is still final', () => {
		const soccer = parse('laliga', "31'");
		expect(soccer.status).toBe('in');
		expect(soccer.delayed).toBe(true);
		expect(soccer.delayDescription).toBe('Suspended');
		expect(soccer.finalPeriodSuffix).toBeUndefined();

		const baseball = parse('mlb', '0:00');
		expect(baseball.status).toBe('post');
		expect(baseball.delayed).toBe(true);

		const raw = suspendedScoreboard("90'");
		raw.events[0]!.competitions[0]!.status.type = { state: 'post', name: 'STATUS_FULL_TIME', description: 'Full Time', completed: true, shortDetail: 'FT' };
		expect(parseScoreboardEvents(raw, 'laliga')[0]!.status).toBe('post');
	});
});
