import { createDefaultUserPreferences, createFavoriteTeamKey } from '@arenaswap/core/constants';
import type { LeagueId, SportType, UserPreferences } from '@arenaswap/core/types';
import { leagueOrder, leaguesBySportType, moveLeague } from '../utils/leagueOrder';
import {
	withFavoriteTeamToggled,
	withLeagueMoved,
	withLeagueOrderReset,
	withLeagueToggled,
	withRivalTeamToggled,
	withSportToggled,
} from '../utils/prefsUpdates';

const prefs = (overrides: Partial<UserPreferences> = {}): UserPreferences => ({ ...createDefaultUserPreferences(), ...overrides });

describe('withLeagueToggled', () => {
	it('turns a league off and puts it back in its canonical slot', () => {
		const start = prefs({ enabledLeagues: ['nba', 'nfl', 'mlb'] });
		expect(withLeagueToggled(start, 'nfl')).toEqual({ ...start, enabledLeagues: ['nba', 'mlb'] });
		const withHockey = withLeagueToggled(start, 'nhl');
		expect(withHockey).toEqual({ ...start, enabledLeagues: ['nba', 'nhl', 'nfl', 'mlb'] });
		expect(withHockey.enabledLeagues).toContain('nhl');
	});
});

describe('withSportToggled', () => {
	it('selects or clears every league of a sport and leaves the rest where they were', () => {
		const start = prefs({ enabledLeagues: ['nfl', 'nba'] });
		const sports: SportType[] = ['basketball', 'football', 'hockey', 'baseball', 'soccer'];
		sports.forEach(sport => {
			const sportLeagueIds = leaguesBySportType[sport].map(league => league.id);
			const selected = withSportToggled(start, sport, true);
			expect(selected.enabledLeagues).toEqual(expect.arrayContaining([...sportLeagueIds, ...start.enabledLeagues]));
			expect(selected.enabledLeagues.filter(id => start.enabledLeagues.includes(id))).toEqual(start.enabledLeagues);
			expect(selected).toEqual({ ...start, enabledLeagues: selected.enabledLeagues });

			const cleared = withSportToggled(start, sport, false);
			expect(cleared.enabledLeagues.filter(id => sportLeagueIds.includes(id))).toEqual([]);
			expect(cleared.enabledLeagues).toEqual(start.enabledLeagues.filter(id => !sportLeagueIds.includes(id)));
			expect(cleared).toEqual({ ...start, enabledLeagues: cleared.enabledLeagues });
		});
		expect(withSportToggled(start, 'hockey', true).enabledLeagues).toEqual(['nfl', 'nba', 'nhl', 'ncaamh', 'olymih', 'olywih']);
	});
});

describe('withLeagueMoved', () => {
	it('moves a league through moveLeague and leaves other fields alone', () => {
		const start = prefs({ enabledLeagues: ['nba', 'nfl', 'mlb'] });
		const moved = withLeagueMoved(start, 0, 2);
		expect(moved.enabledLeagues).toEqual(moveLeague(start.enabledLeagues, 0, 2));
		expect(moved).toEqual({ ...start, enabledLeagues: ['nfl', 'mlb', 'nba'] });
	});
});

describe('withLeagueOrderReset', () => {
	it('sorts into the canonical order without mutating the input', () => {
		const start = prefs({ enabledLeagues: ['mlb', 'nfl', 'nba'] });
		const reset = withLeagueOrderReset(start);
		expect(reset.enabledLeagues).toEqual(['mlb', 'nfl', 'nba'].toSorted((a, b) => leagueOrder[a as LeagueId] - leagueOrder[b as LeagueId]));
		expect(start.enabledLeagues).toEqual(['mlb', 'nfl', 'nba']);
	});
});

describe('withFavoriteTeamToggled', () => {
	it('adds a favorite and removes the same team from rivals, and toggles it off again', () => {
		const key = createFavoriteTeamKey('nba', 'bos');
		const phillies = createFavoriteTeamKey('nfl', 'phi');
		const start = prefs({ favoriteTeamIds: [], rivalTeamIds: [key, phillies] });
		const next = withFavoriteTeamToggled(start, 'nba', 'bos');
		expect(next).toEqual({ ...start, favoriteTeamIds: [key], rivalTeamIds: [phillies] });
		expect(withFavoriteTeamToggled(next, 'nba', 'bos')).toEqual({ ...start, favoriteTeamIds: [], rivalTeamIds: [phillies] });
	});
});

describe('toggling a club that plays in several competitions', () => {
	it('unstars a domestic favorite from a Champions League card, and moves it to rivals from a Europa League card', () => {
		const arsenal = createFavoriteTeamKey('epl', '359');
		const start = prefs({ favoriteTeamIds: [arsenal], rivalTeamIds: [] });
		expect(withFavoriteTeamToggled(start, 'ucl', '359')).toEqual({ ...start, favoriteTeamIds: [] });
		expect(withRivalTeamToggled(start, 'uel', '359')).toEqual({ ...start, favoriteTeamIds: [], rivalTeamIds: [createFavoriteTeamKey('uel', '359')] });
	});
});

describe('withRivalTeamToggled', () => {
	it('adds a rival and removes the same team from favorites, and toggles it off again', () => {
		const key = createFavoriteTeamKey('nba', 'bos');
		const start = prefs({ favoriteTeamIds: [key], rivalTeamIds: [] });
		const next = withRivalTeamToggled(start, 'nba', 'bos');
		expect(next).toEqual({ ...start, favoriteTeamIds: [], rivalTeamIds: [key] });
		expect(withRivalTeamToggled(next, 'nba', 'bos')).toEqual({ ...start, favoriteTeamIds: [], rivalTeamIds: [] });
	});
});
