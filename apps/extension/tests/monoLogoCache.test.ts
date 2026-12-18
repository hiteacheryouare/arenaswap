import type { Game, Team, TeamMonoLogoMap } from '@arenaswap/core/types';
import {
	isMonoLogoCacheFresh,
	missingMonoLogoLeagues,
	monoLogoCacheTtlMs,
	monoLogoCacheVersion,
	paintOnColorLogos,
} from '../utils/monoLogoCache';

const marks = { dark: 'dark.png', scoreboard: 'scoreboard.png' };
const oneLeague = (): TeamMonoLogoMap => ({ nba: { '1': marks } }) as TeamMonoLogoMap;

describe('what the guide can draw without asking ESPN for team marks again', () => {
	const now = 1_700_000_000_000;

	it('accepts a stamp inside the window and rejects one past it or from the future', () => {
		expect(isMonoLogoCacheFresh({ version: monoLogoCacheVersion, fetchedAt: now - 1_000, logos: oneLeague() }, now)).toBe(true);
		expect(isMonoLogoCacheFresh({ version: monoLogoCacheVersion, fetchedAt: now - monoLogoCacheTtlMs - 1, logos: oneLeague() }, now)).toBe(false);
		expect(isMonoLogoCacheFresh({ version: monoLogoCacheVersion, fetchedAt: now + 60_000, logos: oneLeague() }, now)).toBe(false);
	});

	it('fetches again over a cache with no version, an old version, or the wrong shape', () => {
		expect(isMonoLogoCacheFresh({ fetchedAt: now - 1_000, logos: oneLeague() }, now)).toBe(false);
		expect(isMonoLogoCacheFresh({ version: monoLogoCacheVersion - 1, fetchedAt: now - 1_000, logos: oneLeague() }, now)).toBe(false);
		for (const stored of [null, undefined, 'nope', 42, {}, { fetchedAt: now }, { logos: oneLeague() },
			{ fetchedAt: 'soon', logos: oneLeague() }, { fetchedAt: now, logos: null },
			{ fetchedAt: Number.NaN, logos: oneLeague() }]) {
			expect(isMonoLogoCacheFresh(stored, now)).toBe(false);
		}
	});
});

describe('which leagues still have to be asked for', () => {
	it('asks only for the leagues not held, and counts one that answered with nothing as held', () => {
		expect(missingMonoLogoLeagues(oneLeague(), ['nba'])).toEqual([]);
		expect(missingMonoLogoLeagues(oneLeague(), ['nba', 'nhl', 'mlb'])).toEqual(['nhl', 'mlb']);
		expect(missingMonoLogoLeagues({ nhl: {} } as TeamMonoLogoMap, ['nhl'])).toEqual([]);
	});
});

const team = (id: string): Team => ({ id, name: `Team ${id}`, abbreviation: id, score: 0 });
const game = (league: string, away: string, home: string): Game => ({ id: `${away}@${home}`, league, awayTeam: team(away), homeTeam: team(home) }) as unknown as Game;

describe('handing each team ESPN\'s art for its own colours', () => {
	const montana = { primary: 'mont-on-maroon.png', secondary: 'mont-on-grey.png' };
	const logos = { mbb: { '149': { white: 'white.png', onColor: montana }, '9': { white: 'white.png' } } } as unknown as TeamMonoLogoMap;

	it('puts the art on the team that has it', () => {
		const [painted] = paintOnColorLogos([game('mbb', '149', '9')], logos);
		expect(painted!.awayTeam.onColorLogos).toEqual(montana);
		expect(painted!.homeTeam.onColorLogos).toBeUndefined();
	});

	it('leaves a game untouched, same object, when neither team has any', () => {
		const plain = game('mbb', '9', '10');
		const untouched = game('nhl', '149', '9');
		const [first, second] = paintOnColorLogos([plain, untouched], logos);
		expect(first).toBe(plain);
		expect(second).toBe(untouched);
	});
});
