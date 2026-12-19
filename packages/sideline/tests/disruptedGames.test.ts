import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { LeagueId } from '@arenaswap/core';
import { parseScoreboardEvents } from '../src/scoreboardEvent';
import { readDelayKind, readDoubleheader, readForfeitWinner, readMakeupDate, readPostponedReason } from '../src/disruption';

const parseFixture = (name: string) => {
	const { league, event } = JSON.parse(readFileSync(resolve(__dirname, 'fixtures/scoreboards', `${name}.json`), 'utf8')) as { league: LeagueId; event: unknown };
	return parseScoreboardEvents({ events: [event] }, league);
};

interface fixtureEvent {
	competitions: { status: { type: Record<string, unknown> }; series?: unknown }[];
}

const withStatus = (name: string, edit: (event: fixtureEvent) => void) => {
	const { league, event } = JSON.parse(readFileSync(resolve(__dirname, 'fixtures/scoreboards', `${name}.json`), 'utf8')) as { league: LeagueId; event: fixtureEvent };
	edit(event);
	return parseScoreboardEvents({ events: [event] }, league);
};

describe('games that are not played as scheduled', () => {
	test('a rainout is postponed with its reason and makeup day, not a 0-0 final', () => {
		const [game] = parseFixture('mlbPostponedRain');
		expect(game!.status).toBe('post');
		expect(game!.disruption).toBe('postponed');
		expect(game!.postponedReason).toBe('rain');
		expect(game!.makeupDate).toBe('2025-04-06');
		expect(game!.doubleheaderGame).toBeUndefined();
	});

	test('the makeup is game 1 of a doubleheader', () => {
		const [game] = parseFixture('mlbDoubleheaderMakeup');
		expect(game!.disruption).toBeUndefined();
		expect(game!.doubleheaderGame).toBe(1);
		expect(game!.isMakeup).toBe(true);
	});

	test('a canceled game the series no longer needs is dropped', () => {
		expect(parseFixture('mlsCanceledGame3')).toEqual([]);
	});

	test('any other canceled game stays on the slate as finished and canceled', () => {
		const [game] = withStatus('mlsCanceledGame3', event => { delete event.competitions[0]!.series; });
		expect(game!.status).toBe('post');
		expect(game!.disruption).toBe('canceled');
	});

	test('an abandoned match is finished, abandoned and keeps its score', () => {
		const [game] = withStatus('mlsCanceledGame3', event => {
			delete event.competitions[0]!.series;
			event.competitions[0]!.status.type = { id: '30', name: 'STATUS_ABANDONED', state: 'in', completed: false, description: 'Abandoned', detail: 'Abandoned', shortDetail: 'Abd' };
		});
		expect(game!.status).toBe('post');
		expect(game!.disruption).toBe('abandoned');
	});

	test('a forfeit goes to the team the note names, even when the other side outscored it', () => {
		const [game] = parseFixture('ncaawForfeit');
		expect(game!.disruption).toBe('forfeit');
		expect(game!.awayTeam.score).toBeGreaterThan(game!.homeTeam.score);
		expect(game!.forfeitWinnerId).toBe(game!.homeTeam.id);
	});
});

describe('reading the notes', () => {
	test('reads the postponement reason from every note shape', () => {
		const headlines = [
			'Rain - Makeup date April 6',
			'Inclement Weather - Makeup on Jul 29',
			'Air Quality - Makeup date Jun 8',
			'Travel Issues - Makeup date Jul 2',
			'Postponed due to severe weather and hazardous icy conditions',
			'ALCS - Game 4 Rain - Makeup on Oct 17',
			'Postponed due to court condensation. Makeup date Feb 6',
		];
		expect(Object.fromEntries(headlines.map(headline => [headline, readPostponedReason(headline)]))).toEqual({
			'Rain - Makeup date April 6': 'rain',
			'Inclement Weather - Makeup on Jul 29': 'weather',
			'Air Quality - Makeup date Jun 8': 'airQuality',
			'Travel Issues - Makeup date Jul 2': 'travel',
			'Postponed due to severe weather and hazardous icy conditions': 'weather',
			'ALCS - Game 4 Rain - Makeup on Oct 17': 'rain',
			'Postponed due to court condensation. Makeup date Feb 6': undefined,
		});
	});

	test('reads the makeup day from every note shape', () => {
		const rows: [string, string][] = [
			['Rain - Makeup on Jul 29', '2025-04-05T20:10Z'],
			['Rain - Makeup date Aug. 20', '2025-04-05T20:10Z'],
			['Inclement Weather - Makeup date Sep 3rd', '2025-04-05T20:10Z'],
			['Postponed due to wildfires in Los Angeles', '2025-04-05T20:10Z'],
			['Makeup date Jan 4', '2025-12-30T01:00Z'],
		];
		expect(Object.fromEntries(rows.map(([headline, gameDate]) => [headline, readMakeupDate(headline, gameDate)]))).toEqual({
			'Rain - Makeup on Jul 29': '2025-07-29',
			'Rain - Makeup date Aug. 20': '2025-08-20',
			'Inclement Weather - Makeup date Sep 3rd': '2025-09-03',
			'Postponed due to wildfires in Los Angeles': undefined,
			'Makeup date Jan 4': '2026-01-04',
		});
	});

	test('reads the doubleheader, forfeit and delay notes', () => {
		expect(readDoubleheader('Doubleheader - Game 2')).toEqual({ doubleheaderGame: 2 });
		expect(readDoubleheader('Doubleheader - Game 1 – Makeup from April 5')).toEqual({ doubleheaderGame: 1, isMakeup: true });
		expect(readDoubleheader('ALCS - Game 4')).toEqual({});
		const competitors = [
			{ id: '1', team: { displayName: 'Kansas City Roos', location: 'Kansas City' } },
			{ id: '2', team: { displayName: 'St. Thomas Tommies', location: 'St. Thomas' } },
		];
		expect(readForfeitWinner('Kansas City wins by forfeit', competitors)).toBe('1');
		expect(readForfeitWinner('Game awarded by forfeit', competitors)).toBeUndefined();
		expect(readDelayKind('STATUS_RAIN_DELAY', 'Rain Delay')).toBe('rain');
		expect(readDelayKind('STATUS_DELAYED', 'Weather Delay')).toBe('weather');
		expect(readDelayKind('STATUS_DELAYED', 'Delayed')).toBe('other');
	});
});
