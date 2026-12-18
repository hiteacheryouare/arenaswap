import { parseScoreboardEvents } from '../src/scoreboardEvent';
import { deriveBasketballPossession } from '../src/basketballPossession';
import lastPlays from './fixtures/liveExtras/basketballLastPlays.json';

type Json = any;
type recordedPlay = Exclude<keyof typeof lastPlays, '_source' | 'scoreboard'>;

const sideOf = (name: recordedPlay) => {
	const { homeId, awayId, lastPlay } = lastPlays[name] as Json;
	return { play: lastPlay, homeId, awayId, team: lastPlay.team?.id === homeId ? 'home' : 'away' };
};

const derive = (name: recordedPlay) => {
	const { play, homeId, awayId } = sideOf(name);
	return deriveBasketballPossession(play, homeId, awayId);
};

const opposite = (side: string) => (side === 'home' ? 'away' : 'home');

describe('deriveBasketballPossession, on recorded plays', () => {
	const expectations: [recordedPlay, 'same' | 'opposite' | undefined][] = [
		['defensiveRebound', 'same'], ['offensiveRebound', 'same'], ['teamOffensiveRebound', 'same'],
		['madeThree', 'opposite'], ['madeDunk', 'opposite'],
		['madeLastOfOne', 'opposite'],
		['madeFirstOfTwo', 'same'], ['madeSecondOfThree', 'same'],
		['stealTurnover', 'opposite'], ['badPassTurnover', 'opposite'], ['traveling', 'opposite'], ['eightSeconds', 'opposite'], ['offensiveFoulTurnover', 'opposite'],
		['shootingFoul', 'opposite'], ['personalFoul', 'opposite'], ['looseBallFoul', 'opposite'], ['offensiveFoul', 'opposite'],
		['missedShot', undefined], ['blockedShot', undefined], ['missedLastOfTwo', undefined], ['missedLastWithoutTeam', undefined], ['reboundWithoutTeam', undefined],
		['fullTimeout', undefined], ['substitution', undefined], ['violation', undefined], ['challengeSupported', undefined], ['challengeOverturned', undefined], ['endPeriod', undefined],
	];

	test('recorded plays resolve possession', () => {
		const resolve = (name: recordedPlay, relation: 'same' | 'opposite' | undefined) => {
			if (relation === undefined) return undefined;
			return relation === 'same' ? sideOf(name).team : opposite(sideOf(name).team);
		};
		for (const [name, relation] of expectations) {
			expect([name, derive(name)]).toEqual([name, resolve(name, relation)]);
		}
	});
});

const play = (typeText: string, text: string, scoreValue = 0) => ({ type: { text: typeText }, text, team: { id: '1' }, scoreValue });

describe('deriveBasketballPossession, on plays the preseason has not shown yet', () => {
	test('plays the preseason has not shown yet', () => {
		expect(deriveBasketballPossession(play('Technical Foul', 'Jalen Brunson technical foul'), '1', '2')).toBeUndefined();
		expect(deriveBasketballPossession(play('Free Throw - Technical', 'Jalen Brunson makes technical free throw', 1), '1', '2')).toBeUndefined();

		expect(deriveBasketballPossession(play('Free Throw - Flagrant 2 of 2', 'Jalen Brunson makes free throw flagrant 2 of 2', 1), '1', '2')).toBe('home');
		expect(deriveBasketballPossession(play('Free Throw - Clear Path 2 of 2', 'Jalen Brunson makes free throw clear path 2 of 2', 1), '1', '2')).toBe('home');

		expect(deriveBasketballPossession(play('Jump Ball', 'Karl-Anthony Towns vs. Joel Embiid (Jalen Brunson gains possession)'), '1', '2')).toBeUndefined();

		expect(deriveBasketballPossession(play('Offensive Charge', 'Jalen Brunson offensive charge'), '1', '2')).toBe('away');

		expect(deriveBasketballPossession(play('Defensive Rebound', 'Josh Hart defensive rebound'), '3', '4')).toBeUndefined();
		expect(deriveBasketballPossession(undefined, '1', '2')).toBeUndefined();
	});
});

describe('the scoreboard carries it onto the game', () => {
	const scoreboard = () => structuredClone(lastPlays.scoreboard) as Json;

	test('a live basketball game reads it off the last play', () => {
		const [game] = parseScoreboardEvents(scoreboard(), 'nba');
		expect(game!.possessionSide).toBe('home');
		expect(game!.possessionTeamId).toBeUndefined();
	});

	test('an unexpected play type costs the possession, not the scoreboard', () => {
		const raw = scoreboard();
		raw.events[0].competitions[0].situation.lastPlay.type = 'Defensive Rebound';
		const [game] = parseScoreboardEvents(raw, 'nba');
		expect(game!.homeTeam.score).toBeGreaterThan(0);
		expect(game!.possessionSide).toBe('home');
	});

	test('a finished game has none', () => {
		const raw = scoreboard();
		raw.events[0].competitions[0].status.type.state = 'post';
		const [game] = parseScoreboardEvents(raw, 'nba');
		expect(game!.status).toBe('post');
		expect(game!.possessionSide).toBeUndefined();
	});
});
