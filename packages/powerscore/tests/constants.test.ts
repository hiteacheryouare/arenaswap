import { scoreMaxCloseness, scoreMaxLateGame, scoreMaxMomentum, scoreMaxLeadChanges, scoreMaxComeback, scoreMaxTotal, allLeagueIds, leagueConfigMap, leagueConfigs, sportTypeConfigs } from '../src/constants';

describe('scoreMaxTotal', () => {
	it('is below the sum of per-signal ceilings (overcomplete, so exciting games can saturate)', () => {
		const sumOfCeilings = scoreMaxCloseness + scoreMaxLateGame + scoreMaxMomentum + scoreMaxLeadChanges + scoreMaxComeback;
		expect(sumOfCeilings).toBeGreaterThan(scoreMaxTotal);
	});
});

describe('leagueConfigMap coverage', () => {
	it('every league has an entry, and its shape follows its sport', () => {
		for (const id of allLeagueIds) {
			expect(leagueConfigMap[id]).toBeDefined();
			expect(leagueConfigMap[id].id).toBe(id);
		}

		expect(new Set(allLeagueIds).size).toBe(allLeagueIds.length);
		const paths = leagueConfigs.map(league => league.espnPath);
		expect(new Set(paths).size).toBe(paths.length);
		for (const path of paths) {
			expect(path).toMatch(/^[^/]+\/[^/]+$/);
		}

		for (const league of leagueConfigs) {
			const shape = { id: league.id, sportType: league.sportType, regularPeriods: league.regularPeriods, periodFormat: league.periodFormat, periodDurationSecs: league.periodDurationSecs };
			switch (league.sportType) {
				case 'soccer':
					expect(shape).toEqual({ ...shape, regularPeriods: 2, periodFormat: 'halves', periodDurationSecs: 2700 });
					break;
				case 'football':
					expect(shape).toEqual({ ...shape, regularPeriods: 4, periodFormat: 'quarters', periodDurationSecs: 900 });
					break;
				case 'hockey':
					expect(shape).toEqual({ ...shape, regularPeriods: 3, periodFormat: 'periods', periodDurationSecs: 1200 });
					break;
				case 'baseball':
					expect(shape).toEqual({ ...shape, regularPeriods: 9, periodFormat: 'innings', periodDurationSecs: 0 });
					break;
				case 'softball':
					expect(shape).toEqual({ ...shape, regularPeriods: 7, periodFormat: 'innings', periodDurationSecs: 0 });
					break;
				case 'basketball':
					expect([
						[4, 'quarters', 600],
						[4, 'quarters', 720],
						[2, 'halves', 1200],
					]).toContainEqual([shape.regularPeriods, shape.periodFormat, shape.periodDurationSecs]);
					break;
				default:
					throw new Error(`${league.id} has a sport type this test does not know`);
			}
		}

		const sportOf = { ncaaw: 'basketball', epl: 'soccer', fifawc: 'soccer', cbase: 'baseball', csoft: 'softball', olybb: 'baseball', wbbc: 'baseball', olysocm: 'soccer', olysocw: 'soccer', laliga: 'soccer', bundesliga: 'soccer', seriea: 'soccer', ligamx: 'soccer', ucl: 'soccer', uel: 'soccer', nwsl: 'soccer', fifawwc: 'soccer', olybkm: 'basketball', olybkw: 'basketball', olymih: 'hockey', olywih: 'hockey', ufl: 'football' } as const;
		for (const [id, sportType] of Object.entries(sportOf)) {
			expect(leagueConfigMap[id as keyof typeof sportOf].sportType).toBe(sportType);
		}

		for (const id of ['olybkm', 'olybkw'] as const) {
			expect(leagueConfigMap[id].periodDurationSecs).toBe(600);
		}
		expect(leagueConfigMap.ncaaw.regularPeriods).toBe(4);
		expect(leagueConfigMap.ncaaw.periodFormat).toBe('quarters');
	});
});

describe('inning sport type configs', () => {
	it('baseball and softball are inning sports with no overtime pre-boost', () => {
		const softball = sportTypeConfigs.find(c => c.id === 'softball');
		const baseball = sportTypeConfigs.find(c => c.id === 'baseball');
		expect(softball!.clockBased).toBe(false);
		expect(softball!.lateGameCurve?.model).toBe('baseball');
		if (softball!.lateGameCurve?.model === 'baseball') {
			expect(softball!.lateGameCurve.regulationInnings).toBe(7);
			expect(softball!.lateGameCurve.regulationStartInning).toBe(5);
		}
		expect(baseball!.lateGameCurve?.model).toBe('baseball');
		if (baseball!.lateGameCurve?.model === 'baseball') {
			expect(baseball!.lateGameCurve.regulationInnings).toBe(9);
			expect(baseball!.lateGameCurve.regulationStartInning).toBe(6);
		}
		expect(softball!.otPreBoostWindowSecs).toBe(0);
		expect(baseball!.otPreBoostWindowSecs).toBe(0);
	});
});

describe('sportTypeConfigs late-game config', () => {
	it('clock sports derive the ramp from period/clock and carry no inning curve', () => {
		for (const config of sportTypeConfigs) {
			if (!config.clockBased) continue;
			expect(config.lateGameCurve).toBeUndefined();
			expect(config.otPreBoostWindowSecs).toBeGreaterThan(0);
		}
	});

	it('every sport defines sport-scaled decay half-lives', () => {
		for (const config of sportTypeConfigs) {
			expect(config.decayHalfLifeMs.momentum).toBeGreaterThan(0);
			expect(config.decayHalfLifeMs.leadChange).toBeGreaterThan(0);
			expect(config.decayHalfLifeMs.comeback).toBeGreaterThan(0);
		}
	});
});

describe('history windows', () => {
	it('every sport holds at least four of its longest half-lives of history', () => {
		const tooShort = sportTypeConfigs.filter(config => config.historyWindowMs < 4 * Math.max(...Object.values(config.decayHalfLifeMs))).map(config => config.id);
		expect(tooShort).toEqual([]);
	});
});
