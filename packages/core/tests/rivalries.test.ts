import { collegeLeagueIds } from '../src/college';
import collegeSchools from '../src/collegeSchools.json';
import { normalizeUserPreferences } from '../src/constants';
import {
	automaticRivalries,
	automaticRivalryId,
	compileRivalryIndex,
	createEmptyRivalries,
	customRivalryLimit,
	favoriteVsRivalId,
	normalizeRivalries,
	retiredRivalryIds,
	rivalriesFitSync,
	rivalriesStorageKey,
	rivalryFor,
	rivalryNameLimit,
	starterRivalries,
	starterRivalryPairKey,
	syncItemByteLimit,
	syncItemBytes,
} from '../src/rivalries';
import type { CustomRivalry, StoredRivalries } from '../src/rivalries';
import { liveScoreFor, scoreOptionsFor } from '../src/scoring';
import type { ScoringPrefs } from '../src/scoring';
import type { Game, LeagueId, SportType, UserPreferences } from '../src/types';

const sportOf: Partial<Record<LeagueId, SportType>> = {
	ncaaf: 'football', nfl: 'football', ncaab: 'basketball', ncaaw: 'basketball', nba: 'basketball',
	ncaamh: 'hockey', cbase: 'baseball', csoft: 'softball', ucl: 'soccer', uel: 'soccer', bundesliga: 'soccer', epl: 'soccer',
};

const game = (league: LeagueId, homeId: string, awayId: string, homeScore = 0, awayScore = 0): Game => ({
	id: `${league}-${homeId}-${awayId}`,
	league,
	sportType: sportOf[league] ?? 'basketball',
	homeTeam: { id: homeId, name: homeId, abbreviation: homeId, score: homeScore },
	awayTeam: { id: awayId, name: awayId, abbreviation: awayId, score: awayScore },
	period: 2,
	clockSeconds: 600,
	status: 'in',
});

const teamLists = (favoriteTeamIds: string[] = [], rivalTeamIds: string[] = []): Pick<UserPreferences, 'favoriteTeamIds' | 'rivalTeamIds'> => ({ favoriteTeamIds, rivalTeamIds });
const indexOf = (stored: Partial<StoredRivalries> = {}, lists = teamLists()) => compileRivalryIndex({ ...createEmptyRivalries(), ...stored }, lists);

const ironBowlIn: Record<(typeof collegeLeagueIds)[number], [string, string]> = {
	ncaaf: ['333', '2'],
	ncaab: ['333', '2'],
	ncaaw: ['333', '2'],
	ncaamh: ['333', '2'],
	cbase: ['148', '55'],
	csoft: ['560', '467'],
};

describe('the bundled starter list', () => {
	test('has unique ids and pairs, two different teams each, and nothing that is also retired', () => {
		const ids = starterRivalries.map(starter => starter.id);
		expect(new Set(ids).size).toBe(ids.length);
		expect(new Set(starterRivalries.map(starterRivalryPairKey)).size).toBe(ids.length);
		for (const starter of starterRivalries) {
			expect(starter.teams[0]).not.toBe(starter.teams[1]);
			expect(retiredRivalryIds.has(starter.id)).toBe(false);
		}
	});

	test('maps every college starter school into baseball and softball', () => {
		const mapped = (league: 'cbase' | 'csoft') => new Set(Object.values(collegeSchools[league]));
		const schools = starterRivalries.filter(starter => starter.league === 'college').flatMap(starter => starter.teams);
		for (const school of schools) {
			expect([school, mapped('cbase').has(school) || mapped('csoft').has(school)]).toEqual([school, true]);
		}
	});
});

describe('normalizeRivalries', () => {
	test('turns anything unreadable into all starters on and nothing custom', () => {
		for (const junk of [null, undefined, 'x', 42, [], { off: 'ironBowl', names: [], sides: 7, custom: {} }]) {
			expect(normalizeRivalries(junk)).toEqual(createEmptyRivalries());
		}
	});

	test('keeps ids it does not know so an older device never erases a newer one\'s choices', () => {
		const stored = normalizeRivalries({
			off: ['ironBowl', 'ironBowl', 'futureDerby', 7, ''],
			names: { futureDerby: 'Later', ironBowl: '  The   Iron\u0000Bowl  ' },
			sides: { futureDerby: '999', ironBowl: '333', theGame: '9999', eggBowl: 5 },
		});
		expect(stored.off).toEqual(['ironBowl', 'futureDerby']);
		expect(stored.names).toEqual({ futureDerby: 'Later', ironBowl: 'The Iron Bowl' });
		expect(stored.sides).toEqual({ futureDerby: '999', ironBowl: '333' });
	});

	test('caps names at 32 UTF-16 units without splitting a character, and keeps an empty name', () => {
		const long = normalizeRivalries({ names: { ironBowl: 'x'.repeat(40), theGame: `${'a'.repeat(31)}\u{1F525}`, eggBowl: '   ' } });
		expect(long.names.ironBowl).toHaveLength(rivalryNameLimit);
		expect(long.names.theGame).toBe('a'.repeat(31));
		expect(long.names.eggBowl).toBe('');
	});

	test('drops custom rivalries that can never meet, repeat a pair, or pick a side outside the pair', () => {
		const { custom } = normalizeRivalries({
			custom: [
				{ teams: ['ncaaf:333', 'ncaaf:2'], name: 'Iron', side: 'ncaaf:333' },
				{ teams: ['cbase:55', 'cbase:148'] },
				{ teams: ['ncaaf:333', 'cbase:148'] },
				{ teams: ['nfl:6', 'nba:2'] },
				{ teams: ['epl:359', 'ucl:359'] },
				{ teams: ['epl:359', 'ucl:132'], side: 'nfl:6' },
				{ teams: ['nfl:6'] },
				{ teams: ['nope', 'nfl:6'] },
			],
		});
		expect(custom).toEqual([
			{ teams: ['ncaaf:333', 'ncaaf:2'], name: 'Iron', side: 'ncaaf:333' },
			{ teams: ['epl:359', 'ucl:132'] },
		]);
	});

	test(`keeps at most ${customRivalryLimit} custom rivalries`, () => {
		const custom = Array.from({ length: 14 }, (_, at) => ({ teams: ['nfl:1', `nfl:${at + 2}`] }));
		expect(normalizeRivalries({ custom }).custom).toHaveLength(customRivalryLimit);
	});
});

describe('the rivalries sync item', () => {
	const cjk = (length: number) => '\u5927'.repeat(length);

	test('fits the per-item limit at the measured worst case', () => {
		const longest = starterRivalries.toSorted((a, b) => b.id.length - a.id.length);
		const custom: CustomRivalry[] = Array.from({ length: customRivalryLimit }, (_, at) => ({
			teams: [`bundesliga:${10000 + at}`, `bundesliga:${20000 + at}`],
			name: cjk(rivalryNameLimit),
			side: `bundesliga:${10000 + at}`,
		}));
		const worst = normalizeRivalries({
			off: starterRivalries.map(starter => starter.id),
			names: Object.fromEntries(longest.slice(0, 20).map(starter => [starter.id, cjk(rivalryNameLimit)])),
			sides: Object.fromEntries(longest.slice(20, 50).map(starter => [starter.id, starter.teams[0]])),
			custom,
		});
		expect(worst.custom).toHaveLength(customRivalryLimit);
		expect(syncItemBytes(rivalriesStorageKey, worst)).toBeLessThan(syncItemByteLimit);
		expect(rivalriesFitSync(worst)).toBe(true);
	});

	test('refuses a setup that would overflow it, counting bytes rather than characters', () => {
		const everyName = normalizeRivalries({ names: Object.fromEntries(starterRivalries.map(starter => [starter.id, cjk(rivalryNameLimit)])) });
		expect(JSON.stringify(everyName).length).toBeLessThan(syncItemByteLimit);
		expect(rivalriesFitSync(everyName)).toBe(false);
	});
});

describe('rivalryFor', () => {
	test.each(collegeLeagueIds)('finds the Iron Bowl in %s through the school map', league => {
		const [alabama, auburn] = ironBowlIn[league];
		expect(rivalryFor(game(league, alabama, auburn), indexOf())).toEqual({ id: 'ironBowl', name: 'Iron Bowl' });
		expect(rivalryFor(game(league, auburn, alabama), indexOf())?.id).toBe('ironBowl');
	});

	test('treats both of Clemson\'s softball ids as Clemson', () => {
		expect(rivalryFor(game('csoft', '529', '605'), indexOf())?.id).toBe('palmettoBowl');
		expect(rivalryFor(game('csoft', '605', '1140'), indexOf())?.id).toBe('palmettoBowl');
	});

	test('follows a club derby into the Champions League and Europa League', () => {
		for (const league of ['bundesliga', 'ucl', 'uel'] as const) {
			expect(rivalryFor(game(league, '132', '124'), indexOf())?.id).toBe('derKlassiker');
		}
	});

	test('skips a starter the fan switched off, and shows the fan\'s name or none', () => {
		expect(rivalryFor(game('ncaaf', '333', '2'), indexOf({ off: ['ironBowl'] }))).toBeUndefined();
		expect(rivalryFor(game('ncaaf', '333', '2'), indexOf({ names: { ironBowl: 'Bama Week' } }))?.name).toBe('Bama Week');
		expect(rivalryFor(game('ncaaf', '333', '2'), indexOf({ names: { ironBowl: '' } }))).toEqual({ id: 'ironBowl' });
	});

	test('reports the rooted side in whichever sport the schools meet', () => {
		const rooted = indexOf({ sides: { ironBowl: '333' } });
		expect(rivalryFor(game('ncaaf', '333', '2'), rooted)?.side).toBe('home');
		expect(rivalryFor(game('cbase', '55', '148'), rooted)?.side).toBe('away');
		expect(rivalryFor(game('csoft', '560', '467'), rooted)?.side).toBe('home');
	});

	test('roots for the fan\'s favorite when no side was picked, in every college sport', () => {
		const alabamaFan = indexOf({}, teamLists(['ncaaf:333']));
		expect(rivalryFor(game('ncaaf', '2', '333'), alabamaFan)?.side).toBe('away');
		expect(rivalryFor(game('cbase', '55', '148'), alabamaFan)?.side).toBe('away');
		expect(rivalryFor(game('ncaaf', '333', '2'), indexOf({}, teamLists(['ncaaf:333', 'ncaaf:2'])))).toEqual({ id: 'ironBowl', name: 'Iron Bowl' });
		expect(rivalryFor(game('mlb', '16', '10'), indexOf({ custom: [{ teams: ['mlb:16', 'mlb:10'] }] }, teamLists(['mlb:10'])))?.side).toBe('away');
	});

	test('a saved Neither or a picked side wins over the favorite', () => {
		const alabamaFan = teamLists(['ncaaf:333']);
		expect(rivalryFor(game('ncaaf', '333', '2'), indexOf({ sides: { ironBowl: 'none' } }, alabamaFan))).toEqual({ id: 'ironBowl', name: 'Iron Bowl' });
		expect(rivalryFor(game('ncaaf', '333', '2'), indexOf({ sides: { ironBowl: '2' } }, alabamaFan))?.side).toBe('away');
		const neither = indexOf({ custom: [{ teams: ['mlb:16', 'mlb:10'], side: 'none' }] }, teamLists(['mlb:16']));
		expect(rivalryFor(game('mlb', '16', '10'), neither)).toEqual({ id: 'custom:0' });
	});

	test('keeps a saved Neither through normalizing', () => {
		const stored = normalizeRivalries({ sides: { ironBowl: 'none' }, custom: [{ teams: ['mlb:16', 'mlb:10'], side: 'none' }] });
		expect(stored.sides).toEqual({ ironBowl: 'none' });
		expect(stored.custom[0]?.side).toBe('none');
	});

	test('matches a custom rivalry added in baseball in every college sport', () => {
		const custom = indexOf({ custom: [{ teams: ['cbase:93', 'cbase:117'], name: 'Tobacco Road West', side: 'cbase:117' }] });
		expect(rivalryFor(game('ncaab', '150', '228'), custom)).toEqual({ id: 'custom:0', name: 'Tobacco Road West', side: 'away' });
		expect(rivalryFor(game('csoft', '1140', '505'), custom)).toEqual({ id: 'custom:0', name: 'Tobacco Road West', side: 'home' });
	});

	test('counts a favorite against a hated team, by the same per-league rules as favorites', () => {
		const lists = indexOf({}, teamLists(['nfl:21', 'ncaaf:2005'], ['nfl:12', 'ncaab:2724']));
		expect(rivalryFor(game('nfl', '12', '21'), lists)).toEqual({ id: favoriteVsRivalId });
		expect(rivalryFor(game('nfl', '6', '22'), lists)).toBeUndefined();
		expect(rivalryFor(game('ncaab', '2005', '2724'), lists)).toBeUndefined();
	});

	test('prefers a listed rivalry, with its name, over favorite against hated', () => {
		const lists = indexOf({}, teamLists(['ncaaf:333'], ['ncaaf:2']));
		expect(rivalryFor(game('ncaaf', '333', '2'), lists)?.id).toBe('ironBowl');
	});

	test('a rivalry the fan switched off stays off, even between a favorite and a hated team', () => {
		const lists = teamLists(['ncaaf:333', 'mlb:16'], ['ncaaf:2', 'mlb:10']);
		expect(rivalryFor(game('ncaaf', '333', '2'), indexOf({ off: ['ironBowl'] }, lists))).toBeUndefined();
		const pausedCustom = indexOf({ custom: [{ teams: ['mlb:16', 'mlb:10'], name: 'Old Grudge', off: true }] }, lists);
		expect(rivalryFor(game('mlb', '16', '10'), pausedCustom)).toBeUndefined();
		expect(rivalryFor(game('mlb', '16', '10'), indexOf({}, lists))).toEqual({ id: favoriteVsRivalId });
	});

	test('names or switches off a favorite against a hated team by its pair', () => {
		const lists = teamLists(['mlb:16'], ['mlb:10']);
		const pair = automaticRivalryId('mlb:10|mlb:16');
		expect(rivalryFor(game('mlb', '16', '10'), indexOf({ names: { [pair]: 'Old Grudge' } }, lists))).toEqual({ id: favoriteVsRivalId, name: 'Old Grudge' });
		expect(rivalryFor(game('mlb', '10', '16'), indexOf({ off: [pair] }, lists))).toBeUndefined();
		expect(normalizeRivalries({ off: [pair], names: { [pair]: 'Old Grudge' } })).toMatchObject({ off: [pair], names: { [pair]: 'Old Grudge' } });
	});
});

describe('automatic rivalries', () => {
	test('pairs each favorite with each hated team it can meet in the same league', () => {
		const found = automaticRivalries(createEmptyRivalries(), {
			favoriteTeamIds: ['mlb:16', 'ncaamh:111', 'ncaab:111', 'laliga:86'],
			rivalTeamIds: ['mlb:10', 'nfl:12', 'ncaamh:222', 'ncaab:222', 'ucl:132'],
		});
		expect(found).toEqual([
			{ id: 'auto:mlb:10|mlb:16', favorite: 'mlb:16', rival: 'mlb:10' },
			{ id: 'auto:college:111|college:222', favorite: 'ncaamh:111', rival: 'ncaamh:222' },
			{ id: 'auto:club:132|club:86', favorite: 'laliga:86', rival: 'ucl:132' },
		]);
	});

	test('skips pairs already listed as a starter or the fan\'s own, switched off or not', () => {
		const lists = { favoriteTeamIds: ['ncaaf:333', 'mlb:16', 'ncaamh:111'], rivalTeamIds: ['ncaaf:2', 'mlb:10', 'ncaamh:104'] };
		expect(automaticRivalries({ ...createEmptyRivalries(), off: ['ironBowl'] }, lists).map(found => found.id)).toEqual(['auto:mlb:10|mlb:16']);
		const custom = { ...createEmptyRivalries(), custom: [{ teams: ['mlb:16', 'mlb:10'] as [string, string], off: true as const }] };
		expect(automaticRivalries(custom, lists)).toEqual([]);
	});

	test('ships Northeastern against Boston University as a starter in every college sport', () => {
		const index = indexOf();
		expect(rivalryFor(game('ncaamh', '111', '104'), index)?.id).toBe('northeasternBostonUniversity');
		expect(rivalryFor(game('csoft', '759', '677'), index)?.id).toBe('northeasternBostonUniversity');
	});
});

describe('score options with rivalries', () => {
	const now = Date.UTC(2026, 10, 28, 20, 0);
	const prefsWith = (overrides: Partial<UserPreferences> = {}): ScoringPrefs => normalizeUserPreferences({ ...overrides, scoringMode: overrides.scoringMode ?? 'classic' });
	const ironBowl = game('ncaaf', '333', '2', 21, 17);

	test('passes the rivalry and the fan\'s boost only when an index is given', () => {
		const prefs = prefsWith({ rivalryBoostPoints: 5 });
		const withIndex = scoreOptionsFor(ironBowl, prefs, 0, undefined, indexOf());
		expect(withIndex.rivalry).toEqual({ id: 'ironBowl', name: 'Iron Bowl' });
		expect(withIndex.rivalryBoostPoints).toBe(5);
		const without = scoreOptionsFor(ironBowl, prefs, 0);
		expect(without.rivalry).toBeUndefined();
		expect(without.rivalryBoostPoints).toBeUndefined();
		expect(scoreOptionsFor(game('nfl', '1', '2'), prefs, 0, undefined, indexOf())).not.toHaveProperty('rivalry');
	});

	test('counts a rooted side as a favorite once, and makes the other side a rival in Blowouts', () => {
		const rooted = indexOf({ sides: { ironBowl: '333' } });
		const blowouts = prefsWith({ scoringMode: 'blowouts', rivalryBoostPoints: 0 });
		const options = scoreOptionsFor(ironBowl, blowouts, 0, new Set(), rooted);
		expect(options.favoriteTeamCount).toBe(1);
		expect(options.rivalSides).toEqual(['away']);
		expect(options.rivalry).toEqual({ id: 'ironBowl', name: 'Iron Bowl', side: 'home' });
		expect(scoreOptionsFor(ironBowl, blowouts, 0, new Set(['ncaaf:333']), rooted).favoriteTeamCount).toBe(1);
		expect(scoreOptionsFor(ironBowl, { ...blowouts, scoringMode: 'classic' }, 0, new Set(), rooted).rivalSides).toBeUndefined();
	});

	test('makes the other side a rival in Blowouts when the fan\'s favorite is in the rivalry', () => {
		const lists = teamLists(['ncaaf:333']);
		const blowouts = prefsWith({ scoringMode: 'blowouts', ...lists });
		const options = scoreOptionsFor(ironBowl, blowouts, 0, new Set(lists.favoriteTeamIds), indexOf({}, lists));
		expect(options.favoriteTeamCount).toBe(1);
		expect(options.rivalSides).toEqual(['away']);
		expect(scoreOptionsFor(ironBowl, blowouts, 0, new Set(lists.favoriteTeamIds), indexOf({ sides: { ironBowl: 'none' } }, lists)).rivalSides).toBeUndefined();
	});

	test('never treats the rooted side as a rival, even when it is on the hated list', () => {
		const lists = teamLists([], ['ncaaf:333']);
		const rooted = indexOf({ sides: { ironBowl: '333' } }, lists);
		expect(scoreOptionsFor(ironBowl, prefsWith({ scoringMode: 'blowouts', ...lists }), 0, new Set(), rooted).rivalSides).toEqual(['away']);
	});

	test('leaves the rivalry out of the Standby score', () => {
		const prefs = prefsWith({ rivalryBoostPoints: 8 });
		const input = { game: { ...ironBowl, homeTeam: { ...ironBowl.homeTeam, score: 21 }, awayTeam: { ...ironBowl.awayTeam, score: 20 } }, history: [], onBreak: false, winProbability: [], now };
		const asRivalry = liveScoreFor(input, prefs, 0, new Set(), indexOf());
		const asStranger = liveScoreFor(input, prefs, 0, new Set(), indexOf({ off: ['ironBowl'] }));
		expect(asRivalry.total).toBeGreaterThan(asStranger.total);
		expect(asRivalry.totalWithoutFavorite).toBe(asStranger.total);
	});
});
