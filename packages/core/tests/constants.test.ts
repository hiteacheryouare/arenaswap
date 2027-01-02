import {
	allLeagueIds,
	allSignalNames,
	boostPointsMax,
	clampBoostPoints,
	leagueLogoFallbacks,
	leagueShortLabels,
	createDefaultUserPreferences,
	normalizeUserPreferences,
	temperatureUnitForLocale,
	resolveLeagueLogoUrl,
	scoreThresholdStep,
	secondsSliderSteps,
	streamDelaySliderSteps,
	sensitivityThresholds,
	upcomingGamesDaysMax,
	upcomingGamesDaysMin,
	multiviewMaxBoxesMax,
	multiviewMaxBoxesMin,
	teamLogoOnColor,
} from '../src/constants';

describe('constants', () => {
	test('resolves league logo URLs with ESPN value first, then fallback', () => {
		const fallback = leagueLogoFallbacks.nba;
		expect(resolveLeagueLogoUrl('nba', 'https://cdn.example/logo.png')).toBe('https://cdn.example/logo.png');
		expect(resolveLeagueLogoUrl('nba', '')).toBe(fallback);
		expect(resolveLeagueLogoUrl('nba')).toBe(fallback);
	});

	test('swaps a dark-ground league logo for its light-ground variant on a light surface', () => {
		const eplDark = 'https://a.espncdn.com/i/leaguelogos/soccer/500-dark/23.png';
		expect(resolveLeagueLogoUrl('epl', eplDark, 'light')).toBe('https://a.espncdn.com/i/leaguelogos/soccer/500/23.png');
		expect(resolveLeagueLogoUrl('epl', eplDark)).toBe(eplDark);
		expect(resolveLeagueLogoUrl('ncaab', undefined, 'light')).toBe('https://a.espncdn.com/i/espn/misc_logos/500/ncaa.png');
		expect(resolveLeagueLogoUrl('nba', undefined, 'light')).toBe(leagueLogoFallbacks.nba);
		expect(resolveLeagueLogoUrl('olybb', undefined, 'light')).toBe('https://a.espncdn.com/i/espn/misc_logos/500/olympics.png');
	});

	test('creates default user preferences', () => {
		expect(createDefaultUserPreferences()).toEqual({
			sensitivity: 4,
			cooldownSeconds: 45,
			switchDelaySeconds: 0,
			contentAwareSwitching: false,
			enabled: true,
			enabledLeagues: [],
			favoriteTeamIds: [],
			favoriteTeamBonusPoints: 12,
			rivalTeamIds: [],
			teamPacks: [],
			showUpcomingGames: true,
			groupByLeague: false,
			keepFinalGames: false,
			hideFinalScores: false,
			followVideo: true,
			finishedTabAction: 'keep',
			proTipsEnabled: true,
			notificationsEnabled: true,
			sinceYouLeft: false,
			bossDecoyUrl: '',
			standbyStreamEnabled: false,
			standbyStreamThreshold: 15,
			multiviewEnabled: false,
			multiviewThreshold: 55,
			multiviewGames: 'hot',
			multiviewMaxBoxes: 4,
			bettingEnabled: false,
			temperatureUnit: 'F',
			romerUnlocked: false,
			openRevealEnabled: true,
			theme: 'dark',
			holidayDecorationsEnabled: true,
			holidaySnowEnabled: true,
			holidayLightsEnabled: true,
			holidayLeavesEnabled: true,
			holidayChristmasEnabled: true,
			holidayBuntingEnabled: true,
			holidayFireworksEnabled: true,
			holidayBowlsEnabled: true,
			postseasonBoostPoints: 8,
			rivalryBoostPoints: 8,
			upcomingGamesDays: 7,
			disabledSignals: [],
			scoringMode: 'classic',
			leagueModes: {},
			modeDisabledSignals: {},
			fantasyBlend: 60,
			fantasyScoring: {},
			collegeFilters: {},
		});
	});

	test('every default can be picked again on its own slider', () => {
		const defaults = createDefaultUserPreferences();
		expect(sensitivityThresholds[defaults.sensitivity]).toBeDefined();
		expect(secondsSliderSteps).toContain(defaults.cooldownSeconds);
		expect(streamDelaySliderSteps).toContain(defaults.switchDelaySeconds);
		expect(defaults.standbyStreamThreshold % scoreThresholdStep).toBe(0);
		expect(defaults.multiviewThreshold % scoreThresholdStep).toBe(0);
		expect(defaults.upcomingGamesDays).toBeGreaterThanOrEqual(upcomingGamesDaysMin);
		expect(defaults.upcomingGamesDays).toBeLessThanOrEqual(upcomingGamesDaysMax);
		expect(defaults.multiviewMaxBoxes).toBeGreaterThanOrEqual(multiviewMaxBoxesMin);
		expect(defaults.multiviewMaxBoxes).toBeLessThanOrEqual(multiviewMaxBoxesMax);
	});

	test('enumerated settings keep a stored valid choice and fall back otherwise', () => {
		expect(normalizeUserPreferences({ finishedTabAction: 'close' }).finishedTabAction).toBe('close');
		expect(normalizeUserPreferences({ finishedTabAction: 'free' }).finishedTabAction).toBe('free');
		for (const value of [undefined, 'CLOSE', 7]) {
			expect(normalizeUserPreferences({ finishedTabAction: value }).finishedTabAction).toBe('keep');
		}
		expect(normalizeUserPreferences({ theme: 'light' }).theme).toBe('light');
		expect(normalizeUserPreferences({ theme: 'system' }).theme).toBe('system');
		expect(normalizeUserPreferences({ theme: 'LIGHT' }).theme).toBe('dark');
		expect(normalizeUserPreferences({ theme: 1 }).theme).toBe('dark');
		expect(normalizeUserPreferences({ temperatureUnit: 'K' }).temperatureUnit).toBe('F');
		expect(normalizeUserPreferences({ temperatureUnit: 7 }).temperatureUnit).toBe('F');
	});

	test('strict boolean settings keep only a real stored boolean', () => {
		expect(normalizeUserPreferences({ openRevealEnabled: false }).openRevealEnabled).toBe(false);
		expect(normalizeUserPreferences({ openRevealEnabled: 'false' }).openRevealEnabled).toBe(true);
		expect(normalizeUserPreferences(undefined).contentAwareSwitching).toBe(false);
		expect(normalizeUserPreferences({ enabledLeagues: ['nba'] }).contentAwareSwitching).toBe(false);
		expect(normalizeUserPreferences({ contentAwareSwitching: true }).contentAwareSwitching).toBe(true);
	});

	test('keeps Multiview settings inside their ranges', () => {
		const normalized = normalizeUserPreferences({ multiviewEnabled: true, multiviewThreshold: 140, multiviewGames: 'all', multiviewMaxBoxes: 12.4 });
		expect(normalized).toMatchObject({ multiviewEnabled: true, multiviewThreshold: 100, multiviewGames: 'all', multiviewMaxBoxes: 8 });
		expect(normalizeUserPreferences({ multiviewThreshold: -5, multiviewMaxBoxes: 1, multiviewGames: 'some' }))
			.toMatchObject({ multiviewThreshold: 0, multiviewMaxBoxes: 2, multiviewGames: 'hot' });
		expect(normalizeUserPreferences({ multiviewEnabled: 'yes' }).multiviewEnabled).toBe(false);
	});

	test('a backup with an off-step threshold lands on a value its slider can show', () => {
		expect(normalizeUserPreferences({ standbyStreamThreshold: 17, multiviewThreshold: 53 })).toMatchObject({ standbyStreamThreshold: 15, multiviewThreshold: 55 });
		expect(normalizeUserPreferences({ standbyStreamThreshold: 98.6, multiviewThreshold: 2 })).toMatchObject({ standbyStreamThreshold: 100, multiviewThreshold: 0 });
	});

	test('starts a fresh install on the mixed list and keeps league sections for anyone upgrading', () => {
		expect(normalizeUserPreferences(undefined).groupByLeague).toBe(false);
		expect(normalizeUserPreferences({ enabledLeagues: ['nba'] }).groupByLeague).toBe(true);
		expect(normalizeUserPreferences({ groupByLeague: false }).groupByLeague).toBe(false);
		expect(normalizeUserPreferences({ groupByLeague: true }).groupByLeague).toBe(true);
	});

	test('has a short label for every league, short enough for a card status row', () => {
		for (const leagueId of allLeagueIds) {
			expect(leagueShortLabels[leagueId]).toBeTruthy();
			expect(leagueShortLabels[leagueId].length).toBeLessThanOrEqual(10);
		}
	});

	test('numeric settings clamp and round', () => {
		expect(normalizeUserPreferences({ favoriteTeamBonusPoints: 99999 }).favoriteTeamBonusPoints).toBe(100);
		expect(normalizeUserPreferences({ postseasonBoostPoints: -4 }).postseasonBoostPoints).toBe(0);
		expect(normalizeUserPreferences({}).postseasonBoostPoints).toBe(8);
		expect(normalizeUserPreferences({ postseasonBoostPoints: 12 }).postseasonBoostPoints).toBe(12);
		expect(normalizeUserPreferences({ postseasonBoostPoints: 7.9 }).postseasonBoostPoints).toBe(8);
		expect(normalizeUserPreferences({ postseasonBoostPoints: 'bad' }).postseasonBoostPoints).toBe(8);
		expect(normalizeUserPreferences({ sensitivity: 4.5 }).sensitivity).toBe(4);
		expect(normalizeUserPreferences({ sensitivity: 6 }).sensitivity).toBe(6);
		expect(normalizeUserPreferences({}).upcomingGamesDays).toBe(7);
		expect(normalizeUserPreferences({ upcomingGamesDays: 3 }).upcomingGamesDays).toBe(3);
		expect(normalizeUserPreferences({ upcomingGamesDays: 14 }).upcomingGamesDays).toBe(14);
		expect(normalizeUserPreferences({ upcomingGamesDays: 0 }).upcomingGamesDays).toBe(1);
		expect(normalizeUserPreferences({ upcomingGamesDays: -5 }).upcomingGamesDays).toBe(1);
		expect(normalizeUserPreferences({ upcomingGamesDays: 20 }).upcomingGamesDays).toBe(14);
		expect(normalizeUserPreferences({ upcomingGamesDays: 3.7 }).upcomingGamesDays).toBe(4);
		expect(normalizeUserPreferences({ upcomingGamesDays: 'bad' }).upcomingGamesDays).toBe(7);
	});

	test('normalizes invalid user preference input safely', () => {
		expect(normalizeUserPreferences(null)).toEqual(createDefaultUserPreferences());

		expect(normalizeUserPreferences({
			sensitivity: 99,
			cooldownSeconds: -3.2,
			switchDelaySeconds: 14.7,
			enabled: 'true',
			enabledLeagues: ['nba', 'not-a-league', 123],
			favoriteTeamIds: ['team-a', ' nba:20 ', 123, 'nba:20', 'nfl:20', '', 'invalid:team'],
			favoriteTeamBonusPoints: 10.8,
			showUpcomingGames: false,
			proTipsEnabled: false,
		})).toEqual({
			sensitivity: 4,
			cooldownSeconds: 0,
			switchDelaySeconds: 15,
			contentAwareSwitching: false,
			enabled: true,
			enabledLeagues: ['nba'],
			favoriteTeamIds: ['nba:20', 'nfl:20'],
			favoriteTeamBonusPoints: 11,
			rivalTeamIds: [],
			teamPacks: [],
			showUpcomingGames: false,
			groupByLeague: true,
			keepFinalGames: false,
			hideFinalScores: false,
			followVideo: true,
			finishedTabAction: 'keep',
			proTipsEnabled: false,
			notificationsEnabled: true,
			sinceYouLeft: false,
			bossDecoyUrl: '',
			standbyStreamEnabled: false,
			standbyStreamThreshold: 15,
			multiviewEnabled: false,
			multiviewThreshold: 55,
			multiviewGames: 'hot',
			multiviewMaxBoxes: 4,
			bettingEnabled: false,
			temperatureUnit: 'F',
			romerUnlocked: false,
			openRevealEnabled: true,
			theme: 'dark',
			holidayDecorationsEnabled: true,
			holidaySnowEnabled: true,
			holidayLightsEnabled: true,
			holidayLeavesEnabled: true,
			holidayChristmasEnabled: true,
			holidayBuntingEnabled: true,
			holidayFireworksEnabled: true,
			holidayBowlsEnabled: true,
			postseasonBoostPoints: 8,
			rivalryBoostPoints: 8,
			upcomingGamesDays: 7,
			disabledSignals: [],
			scoringMode: 'classic',
			leagueModes: {},
			modeDisabledSignals: {},
			fantasyBlend: 60,
			fantasyScoring: {},
			collegeFilters: {},
		});
	});

	test('keeps a trimmed decoy address and drops anything that is not text', () => {
		expect(normalizeUserPreferences({ bossDecoyUrl: '  https://example.com/board  ' }).bossDecoyUrl).toBe('https://example.com/board');
		expect(normalizeUserPreferences({ bossDecoyUrl: 42 }).bossDecoyUrl).toBe('');
		expect(normalizeUserPreferences({ bossDecoyUrl: `https://example.com/${'a'.repeat(5000)}` }).bossDecoyUrl).toHaveLength(2048);
	});

	test('the temperature default follows the region of the browser language', () => {
		['en-US', 'en', 'es-US', 'en_PR', 'en-LR', undefined, '', 'not a locale'].forEach(locale => expect(temperatureUnitForLocale(locale)).toBe('F'));
		['en-GB', 'de', 'ja', 'pt-BR', 'fr-CA', 'en-AU', 'es-MX', 'fil'].forEach(locale => expect(temperatureUnitForLocale(locale)).toBe('C'));
		expect(createDefaultUserPreferences('de-DE').temperatureUnit).toBe('C');
		expect(createDefaultUserPreferences().temperatureUnit).toBe('F');
	});

	test('a stored Rømer unit is kept and counts as the unlock', () => {
		expect(normalizeUserPreferences({ temperatureUnit: 'Ro', romerUnlocked: true }).temperatureUnit).toBe('Ro');
		expect(normalizeUserPreferences({ temperatureUnit: 'C' }).temperatureUnit).toBe('C');
		expect(normalizeUserPreferences({ temperatureUnit: 'F' }, 'de').temperatureUnit).toBe('F');
		expect(normalizeUserPreferences({ temperatureUnit: 'C' }, 'en-US').temperatureUnit).toBe('C');
		expect(normalizeUserPreferences({}, 'en-GB').temperatureUnit).toBe('C');
		expect(normalizeUserPreferences({ temperatureUnit: 'Ro' }).romerUnlocked).toBe(true);
		expect(normalizeUserPreferences({ temperatureUnit: 'F' }).romerUnlocked).toBe(false);
	});

	test('resets legacy raw team ids while keeping valid league-scoped keys', () => {
		const normalized = normalizeUserPreferences({
			favoriteTeamIds: ['20', 'nba:20', '  mlb:20  ', 'nfl:21', 'bad-format', 'nba:'],
		});

		expect(normalized.favoriteTeamIds).toEqual(['nba:20', 'mlb:20', 'nfl:21']);
	});

	test('enabledLeagues defaults to every league, keeps its stored order without duplicates, and reads a damaged list as every league', () => {
		const normalized = normalizeUserPreferences({ enabled: false });
		expect(normalized.enabledLeagues).toEqual(allLeagueIds);
		expect(normalized.enabled).toBe(false);
		expect(normalized.favoriteTeamIds).toEqual([]);
		expect(normalized.favoriteTeamBonusPoints).toBe(12);
		const custom = ['nhl', 'mlb', 'nba'];
		expect(normalizeUserPreferences({ enabledLeagues: custom }).enabledLeagues).toEqual(custom);
		expect(normalizeUserPreferences({ enabledLeagues: ['nhl', 'nba', 'nhl', 'mlb', 'nba'] }).enabledLeagues).toEqual(['nhl', 'nba', 'mlb']);
		for (const damaged of [null, 'nba', {}]) {
			expect(normalizeUserPreferences({ enabledLeagues: damaged }).enabledLeagues).toEqual(allLeagueIds);
		}
		expect(normalizeUserPreferences({ enabledLeagues: [] }).enabledLeagues).toEqual([]);
	});

	test('disabledSignals keeps valid names once, filters invalid values, and reads every signal off as none off', () => {
		expect(normalizeUserPreferences({}).disabledSignals).toEqual([]);
		expect(normalizeUserPreferences({ disabledSignals: ['closeness', 'momentum'] }).disabledSignals).toEqual(['closeness', 'momentum']);
		expect(normalizeUserPreferences({ disabledSignals: ['closeness', 'notASignal', 123] }).disabledSignals).toEqual(['closeness']);
		expect(normalizeUserPreferences({ disabledSignals: 'bad' }).disabledSignals).toEqual([]);
		expect(normalizeUserPreferences({ disabledSignals: [...allSignalNames] }).disabledSignals).toEqual([]);
		expect(normalizeUserPreferences({ disabledSignals: ['closeness', 'closeness', 'momentum', 'bogus'] }).disabledSignals).toEqual(['closeness', 'momentum']);
	});

	test('resolves a fallback for every NCAA league without an ESPN logo', () => {
		for (const leagueId of ['ncaab', 'ncaaw', 'ncaaf', 'ncaamh'] as const) {
			expect(resolveLeagueLogoUrl(leagueId)).toMatch(/^https?:\/\//);
		}
	});

	describe('teamLogoOnColor', () => {
		test('swaps a crest for the one drawn on a dark ground and leaves everything else as it came', () => {
			expect(teamLogoOnColor('https://a.espncdn.com/i/teamlogos/mlb/500/scoreboard/bos.png'))
				.toBe('https://a.espncdn.com/i/teamlogos/mlb/500-dark/scoreboard/bos.png');
			expect(teamLogoOnColor('https://a.espncdn.com/i/teamlogos/ncaa/500/120.png'))
				.toBe('https://a.espncdn.com/i/teamlogos/ncaa/500-dark/120.png');
			const dark = 'https://a.espncdn.com/i/teamlogos/soccer/500-dark/359.png';
			expect(teamLogoOnColor(dark)).toBe(dark);
			expect(teamLogoOnColor('https://example.com/500/logo.png')).toBe('https://example.com/500/logo.png');
			expect(teamLogoOnColor(undefined)).toBeUndefined();
		});
	});

	test.each([[10, 15], [1e9, 180], [-5, 0], [52.5, 45]])('snaps a %s second cooldown to %s', (stored, snapped) => {
		expect(normalizeUserPreferences({ cooldownSeconds: stored }).cooldownSeconds).toBe(snapped);
	});

	test.each([[10, 10], [12, 10], [1e9, 180], [-5, 0], [52.5, 45]])('snaps a %s second stream delay to %s', (stored, snapped) => {
		expect(normalizeUserPreferences({ switchDelaySeconds: stored }).switchDelaySeconds).toBe(snapped);
	});

	test.each([[NaN, 0], [-5, 0], [2.6, 3], [boostPointsMax + 50, boostPointsMax]])('clamps %s boost points to %s', (value, clamped) => {
		expect(clampBoostPoints(value)).toBe(clamped);
	});
});
