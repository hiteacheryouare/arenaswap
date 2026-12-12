import { parseScoreboardEvents } from '../src/scoreboardEvent';

const mlbAt = (shortDetail: string, outs: number) => parseScoreboardEvents({
	events: [{
		id: '401700001',
		date: '2026-10-11T00:00Z',
		competitions: [{
			competitors: [
				{ id: '1', homeAway: 'home', score: '0', hits: 0, errors: 0, team: { displayName: 'Home', abbreviation: 'HOM' } },
				{ id: '2', homeAway: 'away', score: '1', hits: 4, errors: 0, team: { displayName: 'Away', abbreviation: 'AWY' } },
			],
			status: { period: 7, displayClock: '0:00', type: { state: 'in', name: 'STATUS_IN_PROGRESS', shortDetail } },
			situation: { balls: 0, strikes: 0, outs },
		}],
	}],
}, 'mlb')[0]!;

test('reads the half-inning state off shortDetail', () => {
	const midSeventh = mlbAt('Mid 7th', 3);
	expect(midSeventh.topOfInning).toBe(false);
	expect(midSeventh.bso?.outs).toBe(0);
	expect(midSeventh.inningBreak).toBe(true);
	expect(mlbAt('End 7th', 3).inningBreak).toBe(true);
	const topSeventh = mlbAt('Top 7th', 1);
	expect(topSeventh.inningBreak).toBe(false);
	expect(topSeventh.bso?.outs).toBe(1);
	const botSeventh = mlbAt('Bot 7th', 2);
	expect(botSeventh.inningBreak).toBe(false);
	expect(botSeventh.bso?.outs).toBe(2);
});
