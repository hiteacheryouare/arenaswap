import { parseScoreboard, parseTeams } from '../src/espnSchemas';

const makeEvent = (id: string, overrides: Record<string, unknown> = {}) => ({
	id,
	competitions: [{
		competitors: [
			{ id: `h${id}`, homeAway: 'home', score: '5', team: { displayName: `Home ${id}` } },
			{ id: `a${id}`, homeAway: 'away', score: '4', team: { displayName: `Away ${id}` } },
		],
		status: { period: 1, type: { state: 'in' } },
	}],
	...overrides,
});

const withCompetitor = (id: string, competitor: Record<string, unknown>) => {
	const event = makeEvent(id);
	event.competitions[0]!.competitors[0] = competitor as never;
	return event;
};

describe('what the parse must not strip', () => {
	test('a payload that is not an object reads as empty', () => {
		expect(parseScoreboard('nope')).toEqual({ events: [], leagues: [], droppedEvents: 0 });
		expect(parseScoreboard(null)).toEqual({ events: [], leagues: [], droppedEvents: 0 });
		expect(parseTeams('nope')).toEqual({ teams: [], droppedTeams: 0 });
		expect(parseTeams(null)).toEqual({ teams: [], droppedTeams: 0 });
	});

	test('competitor blocks survive the parse', () => {
		const event = withCompetitor('rich', {
			id: 42,
			homeAway: 'home',
			score: 7,
			team: { displayName: 'Home' },
			curatedRank: { current: 8 },
			probables: [
				{ name: 'probableStartingPitcher', athlete: { shortName: 'D. Peterson' }, record: '(7-7, 5.17)' },
				{ name: 'probableStartingGoalie', athlete: { shortName: 'C. Ellis', jersey: 92 } },
			],
			records: [{ type: 'total', summary: '76-58' }],
			leaders: [{ name: 'homeRuns', shortDisplayName: 'HR', leaders: [{ displayValue: '33', athlete: { shortName: 'J. Soto' } }] }],
		});

		const result = parseScoreboard({ events: [event] });
		const competitor = result.events[0]?.competitions[0]?.competitors[0];

		expect(result.droppedEvents).toBe(0);
		expect(competitor?.id).toBe('42');
		expect(competitor?.score).toBe('7');
		expect(competitor?.probables?.[0]?.record).toBe('(7-7, 5.17)');
		expect(competitor?.probables?.[1]?.athlete?.jersey).toBe('92');
		expect(competitor?.records?.[0]?.summary).toBe('76-58');
		expect(competitor?.leaders?.[0]?.leaders?.[0]?.displayValue).toBe('33');
		expect(competitor?.curatedRank?.current).toBe(8);
	});

	test('live situation fields survive the parse', () => {
		const event = makeEvent('sit');
		(event.competitions[0] as Record<string, unknown>).situation = {
			homeTimeouts: 2,
			awayTimeouts: 0,
			lastPlay: { text: 'Timeout #1 by GB.', drive: { description: '1 play, 0 yards, 0:04' } },
			pitcher: { athlete: { displayName: 'Will Dion', jersey: 76, position: 'RP' }, summary: '1.1 IP, 0 ER, H, BB' },
			batter: { athlete: { displayName: 'Nathan Church', position: 'CF' }, summary: '0-2, K' },
		};

		const parsed = parseScoreboard({ events: [event] }).events[0]?.competitions[0]?.situation;

		expect(parsed?.homeTimeouts).toBe(2);
		expect(parsed?.awayTimeouts).toBe(0);
		expect(parsed?.lastPlay?.text).toBe('Timeout #1 by GB.');
		expect(parsed?.lastPlay?.drive?.description).toBe('1 play, 0 yards, 0:04');
		expect(parsed?.pitcher?.athlete?.position).toBe('RP');
		expect(parsed?.pitcher?.athlete?.jersey).toBe('76');
		expect(parsed?.pitcher?.summary).toBe('1.1 IP, 0 ER, H, BB');
		expect(parsed?.batter?.athlete?.displayName).toBe('Nathan Church');
	});
});
