import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Game, LeagueId } from '@arenaswap/core';
import { parseScoreboardEvents } from '../src/scoreboardEvent';

const gameFrom = (name: string): Game => {
	const capture = JSON.parse(readFileSync(join(__dirname, 'fixtures/scoreboardExtras', `${name}.json`), 'utf8')) as { league: LeagueId; event: unknown };
	const [game] = parseScoreboardEvents({ events: [capture.event] }, capture.league);
	if (!game) throw new Error(`${name} did not parse`);
	return game;
};

describe('goal scorers', () => {
	it('reads goals: scorers, own goals, penalties, soccer only', () => {
		const goals = (gameFrom('eplScorers').goalEvents ?? []).map(goal => ({ ...goal, minute: Math.ceil(goal.minute) }));
		expect(goals).toEqual([
			{ teamId: '388', minute: 52, player: 'Gboho' },
			{ teamId: '368', minute: 56, player: 'Barry' },
			{ teamId: '368', minute: 61, player: 'Barry' },
			{ teamId: '368', minute: 81, player: 'Dewsbury-Hall' },
		]);

		const [ownGoal] = gameFrom('eplOwnGoal').goalEvents ?? [];
		expect(ownGoal).toMatchObject({ teamId: '331', player: 'Canvot', ownGoal: true });

		const [penalty, openPlay] = gameFrom('eplPenalty').goalEvents ?? [];
		expect(penalty).toMatchObject({ teamId: '306', player: 'McBurnie', penalty: true });
		expect(openPlay?.penalty).toBeUndefined();

		expect(gameFrom('nflMadrid').goalEvents).toBeUndefined();
	});
});

describe('neutral sites', () => {
	it('flags a neutral site and leaves a home game alone', () => {
		const game = gameFrom('nflMadrid');
		expect(game.neutralSite).toBe(true);
		expect(game.venueName).toBe('Santiago Bernabéu');
		expect(game.venueLocation).toBe('Madrid, Spain');
		expect(gameFrom('ncaafBig12').neutralSite).toBeUndefined();
	});
});

describe('conference games', () => {
	it('names a college conference and nothing else', () => {
		expect(gameFrom('ncaafBig12').conference).toEqual({ id: '4', shortName: 'Big 12', crestSlug: 'big_12' });
		expect(gameFrom('ncaabNetworkLogos').conference).toBeUndefined();
		expect(gameFrom('nflMadrid').conference).toBeUndefined();
	});
});

describe('network logos', () => {
	it('keeps network artwork keyed by name, and has none when no network sends one', () => {
		const game = gameFrom('ncaabNetworkLogos');
		expect(game.broadcasts).toContain('ACC Network');
		expect(game.broadcastLogos?.['ACC Network']).toEqual({
			logo: expect.stringMatching(/\/logos\/default\.png$/),
			darkLogo: expect.stringMatching(/\/logos\/default-dark\.png$/),
		});

		const noLogos = gameFrom('eplScorers');
		expect(noLogos.broadcasts).toEqual(['USA Net', 'Universo']);
		expect(noLogos.broadcastLogos).toBeUndefined();
	});

	it('names only the TV channels, never the streaming services', () => {
		expect(gameFrom('eplScorers').tvNetworks).toEqual(['USA Net']);
		expect(gameFrom('ncaafBig12').tvNetworks).toEqual(['ABC']);
		expect(gameFrom('eplOwnGoal').tvNetworks).toBeUndefined();
	});
});
