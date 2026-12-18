import {
	leagueConfigs,
	leagueConfigMap,
	scorerTunables,
	scoreMaxCloseness,
	scoreMaxLateGame,
	scoreMaxMomentum,
	scoreMaxLeadChanges,
	scoreMaxComeback,
	scoreMaxTotal,
	scoreWinProbVarianceMax,
	sportTypeConfigMap,
} from '../src/constants';
import { computePowerScore, computeScoringOpportunityBoost, computeWinProbVarianceScore, isPlayFrozen, normalizePowerScoreResult } from '../src/scorer';
import type { Game, PowerScoreResult, ScoreSnapshot } from '../src/types';

const makeGame = (overrides: Partial<Game> = {}): Game => ({
	id: 'game-1',
	league: 'nba',
	sportType: 'basketball',
	homeTeam: { abbreviation: 'HOM', score: 80 },
	awayTeam: { abbreviation: 'AWY', score: 78 },
	period: 2,
	clockSeconds: 600,
	...overrides,
});

const makeHistory = (scores: Array<[number, number]>): ScoreSnapshot[] => (
	scores.map(([homeScore, awayScore], index) => ({
		gameId: 'game-1',
		timestamp: index * 15_000,
		homeScore,
		awayScore,
	}))
);

describe('computePowerScore', () => {
	test('a stored result from before the newer signals is filled in, clamped, and never poisoned', () => {
		const legacyResult: Partial<PowerScoreResult> & Pick<PowerScoreResult, 'gameId'> = {
			gameId: 'legacy-game',
			total: 35,
			closeness: 35,
			lateGame: 0,
			momentum: 0,
			reason: 'tied',
		};

		const legacy = normalizePowerScoreResult(legacyResult);
		expect(legacy.leadChanges).toBe(0);
		expect(legacy.comeback).toBe(0);
		expect(legacy.total).toBe(35);

		const overflowing = normalizePowerScoreResult({
			gameId: 'legacy-overflow',
			closeness: 50,
			lateGame: 100,
			momentum: -1,
			leadChanges: 99,
			comeback: 25,
			total: 999,
		});

		expect(overflowing.closeness).toBe(scoreMaxCloseness);
		expect(overflowing.lateGame).toBe(scoreMaxLateGame);
		expect(overflowing.momentum).toBe(0);
		expect(overflowing.leadChanges).toBe(scoreMaxLeadChanges);
		expect(overflowing.comeback).toBe(scoreMaxComeback);
		expect(overflowing.total).toBe(scoreMaxTotal);

		const nanTotal = normalizePowerScoreResult({
			gameId: 'nan-total',
			total: Number.NaN,
			closeness: 42,
			lateGame: 20,
			momentum: 10,
			leadChanges: 5,
			comeback: 2,
			breakPenalty: 25,
			reason: '',
		});
		expect(nanTotal.total).toBe(54);
	});

	test('overflow-allowed results keep favorite, game and postseason points', () => {
		const favoriteOnly = normalizePowerScoreResult({
			gameId: 'favorite-overflow',
			closeness: 30,
			lateGame: 30,
			momentum: 20,
			leadChanges: 12,
			comeback: 8,
			signalsSubtotal: 100,
			favoriteBonus: 20,
			favoriteTeamCount: 2,
			total: 120,
			reason: 'favorite bonus',
		}, { allowTotalOverflow: true });

		expect(favoriteOnly.total).toBe(120);
		expect(favoriteOnly.signalsSubtotal).toBe(100);
		expect(favoriteOnly.favoriteBonus).toBe(20);
		expect(favoriteOnly.favoriteTeamCount).toBe(2);

		const gameBoostOnly = normalizePowerScoreResult({
			gameId: 'boost-test',
			closeness: 30,
			lateGame: 30,
			momentum: 20,
			leadChanges: 12,
			comeback: 8,
			signalsSubtotal: 100,
			favoriteBonus: 0,
			favoriteTeamCount: 0,
			gameBoost: 25,
			total: 125,
			reason: 'late game, game boost (+25)',
		}, { allowTotalOverflow: true });

		expect(gameBoostOnly.total).toBe(125);
		expect(gameBoostOnly.gameBoost).toBe(25);
		expect(gameBoostOnly.signalsSubtotal).toBe(100);

		const favoriteAndGame = normalizePowerScoreResult({
			gameId: 'stacked-boost',
			closeness: 30,
			lateGame: 30,
			momentum: 20,
			leadChanges: 12,
			comeback: 8,
			signalsSubtotal: 100,
			favoriteBonus: 10,
			favoriteTeamCount: 1,
			gameBoost: 15,
			total: 125,
			reason: 'favorite bonus (+10), game boost (+15)',
		}, { allowTotalOverflow: true });

		expect(favoriteAndGame.total).toBe(125);
		expect(favoriteAndGame.favoriteBonus).toBe(10);
		expect(favoriteAndGame.gameBoost).toBe(15);

		const postseasonOnly = normalizePowerScoreResult({
			gameId: 'postseason-test',
			closeness: 25,
			lateGame: 20,
			momentum: 15,
			leadChanges: 10,
			comeback: 6,
			signalsSubtotal: 76,
			favoriteBonus: 0,
			favoriteTeamCount: 0,
			gameBoost: 0,
			postseasonBoost: 5,
			total: 81,
			reason: 'postseason (+5)',
		}, { allowTotalOverflow: true });

		expect(postseasonOnly.total).toBe(81);
		expect(postseasonOnly.postseasonBoost).toBe(5);
		expect(postseasonOnly.signalsSubtotal).toBe(76);

		const allThree = normalizePowerScoreResult({
			gameId: 'all-bonuses',
			closeness: 30,
			lateGame: 25,
			momentum: 20,
			leadChanges: 15,
			comeback: 10,
			signalsSubtotal: 100,
			favoriteBonus: 10,
			favoriteTeamCount: 1,
			gameBoost: 8,
			postseasonBoost: 5,
			total: 123,
			reason: 'favorite bonus (+10), game boost (+8), postseason (+5)',
		}, { allowTotalOverflow: true });

		expect(allThree.total).toBe(123);
		expect(allThree.favoriteBonus).toBe(10);
		expect(allThree.gameBoost).toBe(8);
		expect(allThree.postseasonBoost).toBe(5);
	});

	test('postseason points are whole numbers, never negative, and absent stays absent', () => {
		const absent = normalizePowerScoreResult({
			gameId: 'no-postseason',
			closeness: 20,
			lateGame: 10,
			momentum: 5,
			leadChanges: 0,
			comeback: 0,
			total: 35,
			reason: 'best game available',
		});
		expect(absent.postseasonBoost).toBeUndefined();

		const negative = normalizePowerScoreResult({
			gameId: 'negative-postseason',
			closeness: 20,
			lateGame: 10,
			momentum: 5,
			leadChanges: 0,
			comeback: 0,
			postseasonBoost: -3,
			total: 35,
			reason: 'postseason',
		}, { allowTotalOverflow: true });
		expect(negative.postseasonBoost).toBe(0);

		const fractional = normalizePowerScoreResult({
			gameId: 'fractional-postseason',
			closeness: 20,
			lateGame: 10,
			momentum: 5,
			leadChanges: 0,
			comeback: 0,
			postseasonBoost: 4.7,
			total: 40,
			reason: 'postseason',
		}, { allowTotalOverflow: true });
		expect(fractional.postseasonBoost).toBe(5);
	});

	test('frozen play scores zero whether it is an intermission or a delay', () => {
		const zeroed = {
			gameId: 'game-1',
			total: 0,
			closeness: 0,
			lateGame: 0,
			momentum: 0,
			leadChanges: 0,
			comeback: 0,
			reason: '',
		};
		const history = makeHistory([[80, 78], [82, 78], [84, 78]]);

		expect(computePowerScore(makeGame({ intermission: true }), history)).toEqual(zeroed);
		expect(computePowerScore(makeGame({ delayed: true }), history)).toEqual(zeroed);

		expect(isPlayFrozen(makeGame())).toBe(false);
		expect(isPlayFrozen(makeGame({ intermission: true }))).toBe(true);
		expect(isPlayFrozen(makeGame({ delayed: true }))).toBe(true);
		expect(isPlayFrozen(makeGame({ intermission: false, delayed: false }))).toBe(false);

		const live = computePowerScore(makeGame(), history);
		const delayed = computePowerScore(makeGame({ delayed: true }), history);
		expect(live.total).toBeGreaterThan(0);
		expect(delayed.total).toBe(0);
	});

	test('scores 0-0 with sport-specific period caveats', () => {
		const basketball = makeGame({
			league: 'nba',
			sportType: 'basketball',
			homeTeam: { ...makeGame().homeTeam, score: 0 },
			awayTeam: { ...makeGame().awayTeam, score: 0 },
		});
		const earlyHockey = makeGame({
			league: 'nhl',
			sportType: 'hockey',
			period: 2,
			clockSeconds: 600,
			homeTeam: { ...makeGame().homeTeam, score: 0 },
			awayTeam: { ...makeGame().awayTeam, score: 0 },
		});
		const lateHockey = makeGame({
			league: 'nhl',
			sportType: 'hockey',
			period: 3,
			clockSeconds: 600,
			homeTeam: { ...makeGame().homeTeam, score: 0 },
			awayTeam: { ...makeGame().awayTeam, score: 0 },
		});
		const earlySoccer = makeGame({
			league: 'mls',
			sportType: 'soccer',
			period: 1,
			clockSeconds: 1_000,
			homeTeam: { ...makeGame().homeTeam, score: 0 },
			awayTeam: { ...makeGame().awayTeam, score: 0 },
		});
		const lateSoccer = makeGame({
			league: 'mls',
			sportType: 'soccer',
			period: 2,
			clockSeconds: 2_500,
			homeTeam: { ...makeGame().homeTeam, score: 0 },
			awayTeam: { ...makeGame().awayTeam, score: 0 },
		});

		const basketballResult = computePowerScore(basketball, []);
		const earlyHockeyResult = computePowerScore(earlyHockey, []);
		const lateHockeyResult = computePowerScore(lateHockey, []);
		const earlySoccerResult = computePowerScore(earlySoccer, []);
		const lateSoccerResult = computePowerScore(lateSoccer, []);

		expect(basketballResult.closeness).toBeGreaterThan(0);
		expect(earlyHockeyResult.closeness).toBeGreaterThan(0);
		expect(lateHockeyResult.closeness).toBeGreaterThan(earlyHockeyResult.closeness);
		expect(lateSoccerResult.closeness).toBeGreaterThan(earlySoccerResult.closeness);
		expect(earlyHockeyResult.reason).toMatch(/^Tied /);
		expect(lateHockeyResult.reason).toMatch(/^Tied /);
	});

	test('applies basketball closeness thresholds at boundary margins', () => {
		const cases = [
			{ margin: 5, positive: true },
			{ margin: 6, positive: true },
			{ margin: 10, positive: true },
			{ margin: 11, positive: true },
			{ margin: 18, positive: true },
			{ margin: 19, positive: false },
		];

		let previousCloseness = Number.POSITIVE_INFINITY;
		for (const { margin, positive } of cases) {
			const game = makeGame({
				period: 1,
				clockSeconds: 600,
				homeTeam: { ...makeGame().homeTeam, score: 90 },
				awayTeam: { ...makeGame().awayTeam, score: 90 - margin },
			});

			const result = computePowerScore(game, []);
			expect(result.reason).toBe(`HOM up ${margin} in the 1st quarter`);
			expect(result.closeness).toBeLessThanOrEqual(previousCloseness);
			if (positive) expect(result.closeness).toBeGreaterThan(0);
			else expect(result.closeness).toBe(0);
			previousCloseness = result.closeness;
		}
	});

	test('closeness ramps with game progress (early ties score far below late ties)', () => {
		const tiedAt = (period: number, clockSeconds: number) => makeGame({
			period,
			clockSeconds,
			homeTeam: { ...makeGame().homeTeam, score: 50 },
			awayTeam: { ...makeGame().awayTeam, score: 50 },
		});

		const earlyTie = computePowerScore(tiedAt(1, 700), []);
		const lateTie = computePowerScore(tiedAt(4, 30), []);

		expect(earlyTie.closeness).toBeGreaterThan(0);
		expect(earlyTie.closeness).toBeLessThanOrEqual(20);
		expect(lateTie.closeness).toBeGreaterThan(earlyTie.closeness);
		expect(lateTie.closeness).toBeLessThanOrEqual(scoreMaxCloseness);
	});

	test('the countdown ramp climbs through the whole final period and stays near-linear', () => {
		const withClock = (period: number, clockSeconds: number) => makeGame({
			period,
			clockSeconds,
			homeTeam: { ...makeGame().homeTeam, score: 110 },
			awayTeam: { ...makeGame().awayTeam, score: 103 },
		});

		const firstHalf = computePowerScore(withClock(1, 300), []);
		const prevStart = computePowerScore(withClock(3, 720), []);
		const prevEnd = computePowerScore(withClock(3, 1), []);
		const finalStart = computePowerScore(withClock(4, 720), []);
		const finalMid = computePowerScore(withClock(4, 360), []);
		const finalEnd = computePowerScore(withClock(4, 1), []);

		expect(firstHalf.lateGame).toBe(0);
		expect(prevStart.lateGame).toBe(0);
		expect(prevEnd.lateGame).toBeGreaterThan(prevStart.lateGame);
		expect(finalStart.lateGame).toBeGreaterThanOrEqual(prevEnd.lateGame);
		expect(finalMid.lateGame).toBeGreaterThan(finalStart.lateGame);
		expect(finalEnd.lateGame).toBeGreaterThan(finalMid.lateGame);
		expect(finalEnd.lateGame).toBeGreaterThanOrEqual(Math.ceil(scoreMaxLateGame * 0.8));
		expect(finalEnd.lateGame).toBeLessThanOrEqual(scorerTunables.scores.lateGame.closeCeiling);
		expect(finalMid.reason).toMatch(/with \d+:\d{2} left$/);

		const { closeCeiling, finalPeriodStart } = scorerTunables.scores.lateGame;
		const sample = (fraction: number) => computePowerScore(withClock(4, Math.round(720 * (1 - fraction))), []).lateGame;

		const points = [0, 0.25, 0.5, 0.75, 1].map(sample);
		expect(points[0]).toBe(finalPeriodStart);
		expect(points[4]).toBe(closeCeiling);

		const deltas = points.slice(1).map((value, index) => value - points[index]!);
		const expectedStep = (closeCeiling - finalPeriodStart) / 4;
		for (const delta of deltas) {
			expect(Math.abs(delta - expectedStep)).toBeLessThanOrEqual(1.5);
		}
	});

	test('builds a monotonic whole-period late-game ramp for count-up sports', () => {
		const withElapsed = (period: number, clockSeconds: number) => makeGame({
			league: 'mls',
			sportType: 'soccer',
			period,
			clockSeconds,
			homeTeam: { ...makeGame().homeTeam, score: 2 },
			awayTeam: { ...makeGame().awayTeam, score: 1 },
		});

		const prevStart = computePowerScore(withElapsed(1, 0), []);
		const prevEnd = computePowerScore(withElapsed(1, 2_700), []);
		const finalStart = computePowerScore(withElapsed(2, 2_700), []);
		const finalMid = computePowerScore(withElapsed(2, 4_050), []);
		const finalEnd = computePowerScore(withElapsed(2, 5_399), []);

		expect(prevStart.lateGame).toBe(0);
		expect(prevEnd.lateGame).toBeGreaterThan(prevStart.lateGame);
		expect(finalStart.lateGame).toBeGreaterThanOrEqual(prevEnd.lateGame);
		expect(finalMid.lateGame).toBeGreaterThan(finalStart.lateGame);
		expect(finalEnd.lateGame).toBeGreaterThan(finalMid.lateGame);
		expect(finalEnd.lateGame).toBeGreaterThanOrEqual(Math.ceil(scoreMaxLateGame * 0.8));
		expect(finalEnd.lateGame).toBeLessThanOrEqual(scorerTunables.scores.lateGame.closeCeiling);
		expect(finalMid.reason).toMatch(/in the \d+(st|nd|rd|th) minute$/);
	});

	test('baseball ramps through the regulation innings to the close ceiling', () => {
		const { closeCeiling, finalPeriodStart } = scorerTunables.scores.lateGame;
		const withInning = (period: number, awayScore: number) => makeGame({
			league: 'mlb',
			sportType: 'baseball',
			period,
			clockSeconds: 0,
			homeTeam: { ...makeGame().homeTeam, score: 4 },
			awayTeam: { ...makeGame().awayTeam, score: awayScore },
		});

		const beforeWindow = computePowerScore(withInning(5, 2), []);
		const early = computePowerScore(withInning(6, 2), []);
		const mid = computePowerScore(withInning(7, 2), []);
		const late = computePowerScore(withInning(8, 2), []);
		const endOfRegulation = computePowerScore(withInning(9, 2), []);

		expect(beforeWindow.lateGame).toBe(0);
		expect(early.lateGame).toBeGreaterThan(beforeWindow.lateGame);
		expect(mid.lateGame).toBeGreaterThan(early.lateGame);
		expect(late.lateGame).toBeGreaterThan(mid.lateGame);
		expect(endOfRegulation.lateGame).toBeGreaterThan(late.lateGame);
		expect(endOfRegulation.lateGame).toBeGreaterThanOrEqual(Math.ceil(scoreMaxLateGame * 0.8));
		expect(endOfRegulation.lateGame).toBeLessThanOrEqual(scoreMaxLateGame);
		expect(endOfRegulation.reason).toBe('HOM up 2 in the 9th');

		const fifth = computePowerScore(withInning(5, 1), []);
		const sixth = computePowerScore(withInning(6, 1), []);
		const eighth = computePowerScore(withInning(8, 1), []);
		const ninth = computePowerScore(withInning(9, 1), []);

		expect(fifth.lateGame).toBe(0);
		expect(sixth.lateGame).toBe(finalPeriodStart);
		expect(eighth.lateGame).toBeGreaterThan(sixth.lateGame);
		expect(ninth.lateGame).toBe(closeCeiling);
	});

	test('every clock league ramps the whole final period up to the close ceiling', () => {
		const representativeLeagueIds = ['nba', 'nhl', 'nfl', 'mls'] as const;
		const { closeCeiling } = scorerTunables.scores.lateGame;

		for (const leagueId of representativeLeagueIds) {
			const league = leagueConfigMap[leagueId];
			const sportConfig = sportTypeConfigMap[league.sportType];
			const toClockSeconds = (secsRemaining: number): number => {
				if (sportConfig.clockCountsUp) {
					const inPeriodElapsed = Math.max(0, league.periodDurationSecs - secsRemaining);
					const priorPeriodsOffset = sportConfig.clockIsFullGameElapsed
						? (league.regularPeriods - 1) * league.periodDurationSecs
						: 0;
					return priorPeriodsOffset + inPeriodElapsed;
				}
				return secsRemaining;
			};
			const inFinalPeriod = (secsRemaining: number) => makeGame({
				league: league.id,
				sportType: league.sportType,
				period: league.regularPeriods,
				clockSeconds: toClockSeconds(secsRemaining),
				homeTeam: { ...makeGame().homeTeam, score: 3 },
				awayTeam: { ...makeGame().awayTeam, score: 2 },
			});

			const startFinal = computePowerScore(inFinalPeriod(league.periodDurationSecs), []);
			const midFinal = computePowerScore(inFinalPeriod(Math.floor(league.periodDurationSecs / 2)), []);
			const endFinal = computePowerScore(inFinalPeriod(1), []);

			expect(midFinal.lateGame).toBeGreaterThan(startFinal.lateGame);
			expect(endFinal.lateGame).toBeGreaterThan(midFinal.lateGame);
			expect(endFinal.lateGame).toBe(closeCeiling);
		}
	});

	test('scores overtime and extra innings at max late-game pressure', () => {
		const overtime = makeGame({
			period: 5,
			clockSeconds: 120,
			homeTeam: { ...makeGame().homeTeam, score: 105 },
			awayTeam: { ...makeGame().awayTeam, score: 105 },
		});

		const game = makeGame({
			league: 'mlb',
			sportType: 'baseball',
			period: 10,
			clockSeconds: 0,
			homeTeam: { ...makeGame().homeTeam, score: 4 },
			awayTeam: { ...makeGame().awayTeam, score: 4 },
		});

		const overtimeResult = computePowerScore(overtime, []);
		const extraInningsResult = computePowerScore(game, []);

		expect(overtimeResult.lateGame).toBe(scoreMaxLateGame);
		expect(overtimeResult.reason).toBe('Tied with 2:00 left in overtime');
		expect(extraInningsResult.lateGame).toBe(scoreMaxLateGame);
		expect(extraInningsResult.reason).toBe('Tied in the 10th');
	});

	test('scores a tense tied late regulation game high but below max', () => {
		const game = makeGame({
			period: 4,
			clockSeconds: 10,
			homeTeam: { abbreviation: 'HOM', score: 78 },
			awayTeam: { abbreviation: 'AWY', score: 78 },
		});
		const history = makeHistory([
			[70, 65],
			[72, 73],
			[75, 76],
		]);

		const result = computePowerScore(game, history);
		expect(result.total).toBeGreaterThanOrEqual(78);
		expect(result.lateGame).toBe(scoreMaxLateGame);
	});

	test('reserves 100 for exceptional overtime scenarios', () => {
		const game = makeGame({
			period: 5,
			clockSeconds: 120,
			homeTeam: { abbreviation: 'HOM', score: 115 },
			awayTeam: { abbreviation: 'AWY', score: 115 },
		});
		const history = makeHistory([
			[95, 80],
			[100, 102],
			[110, 102],
			[110, 112],
		]);

		const result = computePowerScore(game, history);
		expect(result.closeness).toBe(scoreMaxCloseness);
		expect(result.lateGame).toBe(scoreMaxLateGame);
		expect(result.momentum).toBe(scoreMaxMomentum);
		expect(result.leadChanges).toBe(scoreMaxLeadChanges);
		expect(result.comeback).toBe(scoreMaxComeback);
		expect(result.total).toBe(scoreMaxTotal);
	});

	test('applies momentum boundaries for none, small, and big runs', () => {
		const game = makeGame({
			homeTeam: { abbreviation: 'HOM', score: 100 },
			awayTeam: { abbreviation: 'AWY', score: 70 },
			period: 1,
			clockSeconds: 720,
		});

		const noRun = computePowerScore(game, makeHistory([[90, 60], [92, 62], [94, 64]]));
		expect(noRun.momentum).toBe(scorerTunables.scores.momentum.none);
		expect(noRun.reason).toBe('HOM up 30 in the 1st quarter');

		const smallRun = computePowerScore(game, makeHistory([[90, 60], [93, 60], [95, 60]]));
		expect(smallRun.momentum).toBe(scorerTunables.scores.momentum.smallRun);
		expect(smallRun.reason).toBe('HOM on a 5–0 run. Up 30 in the 1st quarter');

		const bigRun = computePowerScore(game, makeHistory([[90, 60], [95, 60], [100, 60]]));
		expect(bigRun.momentum).toBe(scorerTunables.scores.momentum.bigRun);
		expect(bigRun.reason).toBe('HOM on a 10–0 run. Up 30 in the 1st quarter');
	});

	test('names the run, then the score and the clock', () => {
		const game = makeGame({
			period: 4,
			clockSeconds: 119,
			homeTeam: { abbreviation: 'HOM', score: 80 },
			awayTeam: { abbreviation: 'AWY', score: 78 },
		});
		const history = makeHistory([[60, 56], [65, 56], [70, 56]]);

		const result = computePowerScore(game, history);
		expect(result.reason).toBe('HOM on a 10–0 run. Up 2 with 1:59 left');
	});

	test('the reason falls back to the score when the signals are state-only or silent', () => {
		const stateOnly = computePowerScore(
			makeGame({
				period: 3,
				clockSeconds: 300,
				homeTeam: { ...makeGame().homeTeam, score: 111 },
				awayTeam: { ...makeGame().awayTeam, score: 100 },
			}),
			makeHistory([[100, 90], [103, 93], [106, 96]]),
		);
		expect(stateOnly.closeness).toBe(scorerTunables.scores.closeness.fringe);
		expect(stateOnly.lateGame).toBeGreaterThan(0);
		expect(stateOnly.lateGame).toBeLessThan(scoreMaxLateGame);
		expect(stateOnly.momentum).toBe(scorerTunables.scores.momentum.none);
		expect(stateOnly.total).toBe(stateOnly.closeness + stateOnly.lateGame + stateOnly.momentum + stateOnly.leadChanges + stateOnly.comeback);
		expect(stateOnly.reason).toBe('HOM up 11 in the 3rd quarter');

		const silent = computePowerScore(
			makeGame({
				homeTeam: { ...makeGame().homeTeam, score: 120 },
				awayTeam: { ...makeGame().awayTeam, score: 80 },
				period: 1,
				clockSeconds: 650,
			}),
			makeHistory([[120, 80], [120, 80], [120, 80]]),
		);
		expect(silent.reason).toBe('HOM up 40 in the 1st quarter');
		expect(silent.momentum).toBe(0);
		expect(silent.lateGame).toBe(0);
		expect(silent.closeness).toBe(0);
	});

	test('scores lead changes: none, single, and multiple', () => {
		const game = makeGame({ period: 2, clockSeconds: 600 });

		const noChange = computePowerScore(game, makeHistory([[50, 48], [52, 48], [54, 50]]));
		expect(noChange.leadChanges).toBe(scorerTunables.scores.leadChanges.none);

		const singleChange = computePowerScore(
			makeGame({ homeTeam: { abbreviation: 'HOM', score: 50 }, awayTeam: { abbreviation: 'AWY', score: 51 } }),
			makeHistory([[50, 48], [51, 50], [50, 51]]),
		);
		expect(singleChange.leadChanges).toBe(scorerTunables.scores.leadChanges.single);
		expect(singleChange.reason).toContain('AWY just took the lead');

		const multiChange = computePowerScore(
			makeGame({ homeTeam: { abbreviation: 'HOM', score: 60 }, awayTeam: { abbreviation: 'AWY', score: 58 } }),
			makeHistory([[50, 48], [50, 52], [54, 52], [54, 56], [60, 58]]),
		);
		expect(multiChange.leadChanges).toBe(scorerTunables.scores.leadChanges.multiple);
		expect(multiChange.reason).toContain('4 lead changes in the last minute');
	});

	test('scores comeback: none, moderate, and big', () => {
		const noComeback = computePowerScore(
			makeGame({ homeTeam: { ...makeGame().homeTeam, score: 90 }, awayTeam: { ...makeGame().awayTeam, score: 80 } }),
			makeHistory([[80, 70], [84, 74], [90, 80]]),
		);
		expect(noComeback.comeback).toBe(scorerTunables.scores.comeback.none);

		const moderateComeback = computePowerScore(
			makeGame({ period: 4, clockSeconds: 1, homeTeam: { ...makeGame().homeTeam, score: 89 }, awayTeam: { ...makeGame().awayTeam, score: 84 } }),
			makeHistory([[80, 70], [83, 75], [89, 84]]),
		);
		expect(moderateComeback.comeback).toBe(scorerTunables.scores.comeback.moderate);
		expect(moderateComeback.reason).toContain('AWY cut the deficit from 10 to 5');

		const bigComeback = computePowerScore(
			makeGame({ period: 4, clockSeconds: 1, homeTeam: { ...makeGame().homeTeam, score: 90 }, awayTeam: { ...makeGame().awayTeam, score: 88 } }),
			makeHistory([[80, 70], [84, 74], [90, 88]]),
		);
		expect(bigComeback.comeback).toBe(scorerTunables.scores.comeback.big);
		expect(bigComeback.reason).toContain('AWY cut the deficit from 10 to 2');
	});

	test('a comeback that goes all the way to the lead keeps paying', () => {
		const history = makeHistory([[84, 90], [86, 90], [88, 90]]);
		const comebackAt = (margin: number) => {
			const awayScore = 90;
			const homeScore = awayScore + margin;
			const game = makeGame({ period: 4, clockSeconds: 300, homeTeam: { ...makeGame().homeTeam, score: homeScore }, awayTeam: { ...makeGame().awayTeam, score: awayScore } });
			return computePowerScore(game, [...history.slice(0, 2), { ...history[2]!, homeScore, awayScore }]);
		};
		const points = [-3, 0, 3, 6, 8].map(margin => comebackAt(margin).comeback);
		points.slice(1).forEach((value, index) => expect(value).toBeGreaterThanOrEqual(points[index]!));
		expect(comebackAt(6).comeback).toBeGreaterThan(comebackAt(-3).comeback);
		expect(comebackAt(6).reason).toContain('HOM came back from 6 down to lead');
	});

	test('a comeback that ends in a rout pays nothing, a never-behind game pays nothing, and a huge hole still pays the big tier', () => {
		const comebackFor = (periodOverrides: Partial<Game>, from: [number, number], now: [number, number]) => {
			const base = makeGame(periodOverrides);
			const game = { ...base, homeTeam: { ...base.homeTeam, score: now[0] }, awayTeam: { ...base.awayTeam, score: now[1] } };
			return computePowerScore(game, makeHistory([from, [from[0] + 2, from[1]], now])).comeback;
		};
		expect(comebackFor({ period: 4, clockSeconds: 300 }, [84, 90], [115, 90])).toBe(0);
		expect(comebackFor({ sportType: 'football', league: 'nfl', period: 4, clockSeconds: 300 }, [13, 20], [41, 20])).toBe(0);
		expect(comebackFor({ period: 4, clockSeconds: 300 }, [65, 90], [101, 90])).toBe(comebackFor({ period: 4, clockSeconds: 300 }, [84, 90], [90, 90]));

		const neverBehind = makeGame({ period: 4, clockSeconds: 300, homeTeam: { ...makeGame().homeTeam, score: 90 }, awayTeam: { ...makeGame().awayTeam, score: 96 } });
		expect(computePowerScore(neverBehind, makeHistory([[84, 84], [87, 87], [90, 96]])).comeback).toBe(0);
	});

	test('a comeback built on a run is one sentence, and a level game takes the time instead of "Tied"', () => {
		const game = makeGame({
			period: 2,
			clockSeconds: 600,
			homeTeam: { ...makeGame().homeTeam, score: 84 },
			awayTeam: { ...makeGame().awayTeam, score: 84 },
		});
		const history = makeHistory([[80, 70], [81, 75], [84, 84]]);
		const result = computePowerScore(game, history);
		expect(result.comeback).toBeGreaterThan(0);
		expect(result.momentum).toBeGreaterThan(0);
		expect(result.reason).toBe('AWY came back from 10 down in the 2nd quarter');
	});

	test('produces numeric lead-change and comeback scores for every league', () => {
		for (const league of leagueConfigs) {
			const game = makeGame({
				league: league.id,
				sportType: league.sportType,
				period: Math.max(1, league.regularPeriods - 1),
				clockSeconds: league.periodDurationSecs > 0 ? Math.min(600, league.periodDurationSecs) : 0,
				homeTeam: { abbreviation: 'HOM', score: 16 },
				awayTeam: { abbreviation: 'AWY', score: 15 },
			});

			const history = makeHistory([
				[10, 0],
				[10, 12],
				[14, 12],
				[15, 14],
			]);

			const result = computePowerScore(game, history);
			expect(Number.isFinite(result.leadChanges)).toBe(true);
			expect(Number.isFinite(result.comeback)).toBe(true);
			expect(result.leadChanges).toBeGreaterThan(0);
			expect(result.comeback).toBeGreaterThan(0);
		}
	});
});

describe('PowerScore v2 — live-action decay & overtime anticipation', () => {
	const runGame = (overrides: Partial<Game> = {}) => makeGame({
		period: 1,
		clockSeconds: 720,
		homeTeam: { abbreviation: 'HOM', score: 68 },
		awayTeam: { abbreviation: 'AWY', score: 60 },
		...overrides,
	});

	test('momentum fades as the scoring run ages (≈half a basketball half-life out)', () => {
		const fresh = computePowerScore(runGame(), makeHistory([[60, 60], [64, 60], [68, 60]]));
		const oneHalfLife = computePowerScore(runGame(), makeHistory([[60, 60], [68, 60], [68, 60], [68, 60], [68, 60]]));
		const stale = computePowerScore(runGame(), makeHistory([[60, 60], [68, 60], [68, 60], [68, 60], [68, 60], [68, 60], [68, 60]]));

		expect(fresh.momentum).toBe(scorerTunables.scores.momentum.bigRun);
		expect(oneHalfLife.momentum).toBeLessThan(fresh.momentum);
		expect(stale.momentum).toBeLessThan(oneHalfLife.momentum);
		expect(stale.momentum).toBeGreaterThan(0);
		expect(oneHalfLife.momentum).toBeGreaterThanOrEqual(Math.round(scorerTunables.scores.momentum.bigRun * 0.5) - 1);
		expect(oneHalfLife.momentum).toBeLessThanOrEqual(Math.round(scorerTunables.scores.momentum.bigRun * 0.5) + 1);
	});

	test('low-scoring sports retain a scoring spike longer than basketball', () => {
		const agedHistory = makeHistory([[5, 5], [13, 5], [13, 5]]);
		const basketball = computePowerScore(
			makeGame({ league: 'nba', sportType: 'basketball', period: 1, clockSeconds: 720, homeTeam: { abbreviation: 'HOM', score: 13 }, awayTeam: { abbreviation: 'AWY', score: 5 } }),
			agedHistory,
		);
		const hockey = computePowerScore(
			makeGame({ league: 'nhl', sportType: 'hockey', period: 1, clockSeconds: 1_200, homeTeam: { abbreviation: 'HOM', score: 13 }, awayTeam: { abbreviation: 'AWY', score: 5 } }),
			agedHistory,
		);

		expect(hockey.momentum).toBeGreaterThan(basketball.momentum);
		expect(basketball.momentum).toBeGreaterThan(0);
	});

	test('a fully faded signal stops appearing in the headline reason', () => {
		const longQuiet = makeHistory([[10, 10], [30, 10], ...Array.from({ length: 20 }, () => [30, 10] as [number, number])]);
		const result = computePowerScore(
			makeGame({ league: 'nba', sportType: 'basketball', period: 1, clockSeconds: 720, homeTeam: { abbreviation: 'HOM', score: 30 }, awayTeam: { abbreviation: 'AWY', score: 10 } }),
			longQuiet,
		);
		expect(result.momentum).toBe(0);
		expect(result.reason).not.toContain('run');
	});

	test('tied games earn a ramping OT pre-boost in the final minute', () => {
		const tiedAt = (clockSeconds: number) => computePowerScore(makeGame({
			period: 4,
			clockSeconds,
			homeTeam: { abbreviation: 'HOM', score: 100 },
			awayTeam: { abbreviation: 'AWY', score: 100 },
		}), []);
		const nonTiedBuzzer = computePowerScore(makeGame({
			period: 4,
			clockSeconds: 1,
			homeTeam: { abbreviation: 'HOM', score: 100 },
			awayTeam: { abbreviation: 'AWY', score: 98 },
		}), []);

		const tied60 = tiedAt(60);
		const tied30 = tiedAt(30);
		const tied1 = tiedAt(1);

		expect(tied30.lateGame).toBeGreaterThan(tied60.lateGame);
		expect(tied1.lateGame).toBeGreaterThan(tied30.lateGame);
		expect(tied1.lateGame).toBe(scoreMaxLateGame);
		expect(tied1.reason).toBe('Tied with 0:01 left');
		expect(nonTiedBuzzer.lateGame).toBe(scorerTunables.scores.lateGame.closeCeiling);
		expect(tied1.lateGame).toBeGreaterThan(nonTiedBuzzer.lateGame);
	});

	test('a lead built inside extra innings or overtime gives back the overtime premium past the close margin', () => {
		const tenth = (home: number, away: number) => computePowerScore(makeGame({
			league: 'mlb',
			sportType: 'baseball',
			period: 10,
			clockSeconds: 0,
			homeTeam: { abbreviation: 'HOM', score: home },
			awayTeam: { abbreviation: 'AWY', score: away },
		}), []).lateGame;
		expect(tenth(4, 7)).toBe(scorerTunables.scores.lateGame.overtime);
		expect(tenth(4, 9)).toBe(scorerTunables.scores.lateGame.fringeCeiling);
		expect(tenth(4, 10)).toBe(scorerTunables.scores.lateGame.blowoutCeiling);

		const overtimeBy = (margin: number) => computePowerScore(makeGame({
			period: 5,
			clockSeconds: 30,
			homeTeam: { ...makeGame().homeTeam, score: 110 + margin },
			awayTeam: { ...makeGame().awayTeam, score: 110 },
		}), []).lateGame;
		expect(overtimeBy(10)).toBe(scorerTunables.scores.lateGame.overtime);
		expect(overtimeBy(12)).toBe(scorerTunables.scores.lateGame.fringeCeiling);
	});

	test('history shorter than three snapshots yields no live-action signals', () => {
		const game = makeGame({ period: 2, clockSeconds: 400, homeTeam: { abbreviation: 'HOM', score: 70 }, awayTeam: { abbreviation: 'AWY', score: 60 } });
		for (const history of [[], makeHistory([[60, 60]]), makeHistory([[60, 60], [68, 60]])]) {
			const result = computePowerScore(game, history);
			expect(result.momentum).toBe(0);
			expect(result.leadChanges).toBe(0);
			expect(result.comeback).toBe(0);
		}
	});
});

describe('PowerScore calibration targets', () => {
	test('calibration floors: a tied buzzer, a 1-point final minute, and a close hockey or football finish', () => {
		const tiedBuzzer = computePowerScore(makeGame({
			period: 4,
			clockSeconds: 1,
			homeTeam: { abbreviation: 'HOM', score: 100 },
			awayTeam: { abbreviation: 'AWY', score: 100 },
		}), []);
		expect(tiedBuzzer.total).toBeGreaterThanOrEqual(78);

		const finalMinute = computePowerScore(makeGame({
			period: 4,
			clockSeconds: 30,
			homeTeam: { abbreviation: 'HOM', score: 100 },
			awayTeam: { abbreviation: 'AWY', score: 99 },
		}), []);
		expect(finalMinute.total).toBeGreaterThanOrEqual(63);

		const hockey = computePowerScore(makeGame({
			league: 'nhl',
			sportType: 'hockey',
			period: 3,
			clockSeconds: 1,
			homeTeam: { abbreviation: 'HOM', score: 2 },
			awayTeam: { abbreviation: 'AWY', score: 1 },
		}), []);
		expect(hockey.total).toBeGreaterThanOrEqual(63);

		const football = computePowerScore(makeGame({
			league: 'nfl',
			sportType: 'football',
			period: 4,
			clockSeconds: 1,
			homeTeam: { abbreviation: 'HOM', score: 21 },
			awayTeam: { abbreviation: 'AWY', score: 18 },
		}), []);
		expect(football.total).toBeGreaterThanOrEqual(63);
	});

	test('blowout (>t3) scores lower lateGame ceiling than a close game in same period', () => {
		const closeGame = makeGame({
			period: 4,
			clockSeconds: 1,
			homeTeam: { abbreviation: 'HOM', score: 100 },
			awayTeam: { abbreviation: 'AWY', score: 99 },
		});
		const blowout = makeGame({
			period: 4,
			clockSeconds: 1,
			homeTeam: { abbreviation: 'HOM', score: 120 },
			awayTeam: { abbreviation: 'AWY', score: 90 },
		});
		const closeResult = computePowerScore(closeGame, []);
		const blowoutResult = computePowerScore(blowout, []);
		expect(closeResult.lateGame).toBeGreaterThan(blowoutResult.lateGame);
	});

});

const makeBaseballGame = (overrides: Partial<Game> = {}): Game => ({
	id: 'g1', league: 'mlb', sportType: 'baseball',
	homeTeam: { score: 2 }, awayTeam: { score: 1 },
	status: 'in', ...overrides,
});
const makeFootballGame = (overrides: Partial<Game> = {}): Game => ({
	id: 'g1', league: 'nfl', sportType: 'football',
	homeTeam: { score: 7 }, awayTeam: { score: 10 },
	status: 'in', ...overrides,
});

describe('computeScoringOpportunityBoost', () => {
	test('pays nothing when the situation cannot score', () => {
		expect(computeScoringOpportunityBoost(makeBaseballGame({ status: 'pre' }))).toBe(0);
		expect(computeScoringOpportunityBoost(makeBaseballGame({ status: 'post' }))).toBe(0);

		expect(computeScoringOpportunityBoost(makeBaseballGame({
			baseRunners: { first: false, second: false, third: false },
		}))).toBe(0);
		expect(computeScoringOpportunityBoost(makeBaseballGame({ baseRunners: undefined }))).toBe(0);

		expect(computeScoringOpportunityBoost(makeBaseballGame({
			delayed: true,
			baseRunners: { first: true, second: true, third: true },
		}))).toBe(0);
		expect(computeScoringOpportunityBoost(makeFootballGame({ delayed: true, isRedZone: true }))).toBe(0);

		expect(computeScoringOpportunityBoost(makeBaseballGame({
			intermission: true,
			baseRunners: { first: true, second: true, third: true },
		}))).toBe(0);
		expect(computeScoringOpportunityBoost(makeFootballGame({ intermission: true, isRedZone: true }))).toBe(0);

		expect(computeScoringOpportunityBoost(makeFootballGame({ isRedZone: false }))).toBe(0);
		expect(computeScoringOpportunityBoost(makeFootballGame({ isRedZone: undefined }))).toBe(0);

		const basketball: Game = { id: 'g1', league: 'nba', sportType: 'basketball',
			homeTeam: { score: 80 }, awayTeam: { score: 78 }, status: 'in' };
		expect(computeScoringOpportunityBoost(basketball)).toBe(0);
	});

	test('baseball and softball pay by runner count', () => {
		expect(computeScoringOpportunityBoost(makeBaseballGame({
			baseRunners: { first: true, second: false, third: false },
		}))).toBe(3);
		expect(computeScoringOpportunityBoost(makeBaseballGame({
			baseRunners: { first: true, second: true, third: false },
		}))).toBe(6);
		expect(computeScoringOpportunityBoost(makeBaseballGame({
			baseRunners: { first: true, second: true, third: true },
		}))).toBe(10);

		const softball: Game = { ...makeBaseballGame(), league: 'csoft', sportType: 'softball',
			baseRunners: { first: false, second: true, third: true } };
		expect(computeScoringOpportunityBoost(softball)).toBe(6);
	});

	describe('red zone scaling', () => {
		const redZone = (margin: number, extra: Partial<Game> = {}) => computeScoringOpportunityBoost(
			makeFootballGame({ isRedZone: true, awayTeam: { score: 7 + margin }, ...extra }),
		);

		test('pays by how close the score is', () => {
			expect(redZone(0)).toBe(10);
			expect(redZone(3)).toBe(10);
			expect(redZone(9)).toBe(10);
			expect(redZone(10)).toBe(5);
			expect(redZone(14)).toBe(5);
			expect(redZone(15)).toBe(0);
			expect(redZone(31)).toBe(0);
			expect(redZone(31, { down: 4, isGoalToGo: true })).toBe(0);
		});

		test('weights the snap by down, with 4th-and-goal the highest-leverage case', () => {
			expect(redZone(3, { down: 1, distance: 10 })).toBe(10);
			expect(redZone(3, { down: 2, distance: 4 })).toBe(10);
			expect(redZone(3, { down: 3, distance: 8 })).toBe(10);
			expect(redZone(3, { down: 3, distance: 2 })).toBe(12);
			expect(redZone(3, { down: 4, distance: 5 })).toBe(14);
			expect(redZone(3, { down: 4, distance: 1, isGoalToGo: true })).toBe(15);

			expect(redZone(12, { down: 4, isGoalToGo: true })).toBe(8);
			expect(redZone(12, { down: 4, distance: 2 })).toBe(7);

			expect(redZone(3, { down: undefined })).toBe(10);
			expect(redZone(3, { down: 3, distance: undefined })).toBe(10);

			expect(redZone(3, { down: 1, isGoalToGo: true })).toBe(10);
			expect(redZone(3, { down: 2, isGoalToGo: true })).toBe(10);
		});

	});

});

describe('computePowerScore — win probability volatility boost/penalty integration', () => {
	const baseGame = makeGame({
		period: 3,
		clockSeconds: 300,
		homeTeam: { abbreviation: 'HOM', score: 80 },
		awayTeam: { abbreviation: 'AWY', score: 78 },
	});
	const shortHistory = makeHistory([[78, 76], [79, 77], [80, 78]]);

	test('the variance is omitted until there are enough readings', () => {
		expect(computePowerScore(baseGame, shortHistory, []).winProbabilityVariance).toBeUndefined();
		expect(computePowerScore(baseGame, shortHistory, [0.5, 0.6]).winProbabilityVariance).toBeUndefined();
	});

	test('volatility adds to the total, not to the signals or the reason', () => {
		const alternating = Array.from({ length: 20 }, (_, i) => (i % 2 === 0 ? 0.15 : 0.85));
		expect(computePowerScore(baseGame, shortHistory, alternating).winProbabilityVariance).toBeGreaterThan(0);

		const swinging = Array.from({ length: 30 }, (_, i) => (i % 2 === 0 ? 0.35 : 0.65));
		const decided = Array.from({ length: 30 }, () => 0.98);
		const swingingResult = computePowerScore(baseGame, shortHistory, swinging);
		const decidedResult = computePowerScore(baseGame, shortHistory, decided);
		expect(swingingResult.total).toBeGreaterThan(decidedResult.total);

		const steady = computePowerScore(baseGame, shortHistory, Array.from({ length: 20 }, () => 0.8));
		const signalsSubtotal = steady.closeness + steady.lateGame + steady.momentum + steady.leadChanges + steady.comeback;
		expect(steady.signalsSubtotal).toBe(signalsSubtotal);
		expect(steady.winProbabilityVariance).toBeDefined();
		expect(steady.total).toBe(signalsSubtotal + (steady.winProbabilityVariance ?? 0));

		const reasoned = computePowerScore(baseGame, shortHistory, Array.from({ length: 20 }, (_, i) => (i % 2 === 0 ? 0.2 : 0.8)));
		expect(reasoned.reason).not.toContain('variance');
	});

});

describe('normalizePowerScoreResult — winProbabilityVariance', () => {
	test('win-probability variance is stored beside the signals, clamped both ways, and absent stays absent', () => {
		const stored = normalizePowerScoreResult({
			gameId: 'test',
			closeness: 20,
			lateGame: 10,
			momentum: 5,
			leadChanges: 0,
			comeback: 0,
			winProbabilityVariance: 4,
			total: 39,
			reason: 'test',
		});
		expect(stored.winProbabilityVariance).toBe(4);
		expect(stored.total).toBe(39);

		const high = normalizePowerScoreResult({ gameId: 'g', winProbabilityVariance: 15, total: 50, reason: '' });
		const low = normalizePowerScoreResult({ gameId: 'g', winProbabilityVariance: -15, total: 50, reason: '' });
		expect(high.winProbabilityVariance).toBe(scoreWinProbVarianceMax);
		expect(low.winProbabilityVariance).toBe(-scoreWinProbVarianceMax);

		const omitted = normalizePowerScoreResult({ gameId: 'g', total: 30, reason: '' });
		expect(omitted.winProbabilityVariance).toBeUndefined();
	});

});

describe('computePowerScore — a missing clock means unknown, not 0:00', () => {
	const nbaFinalPeriod = (clockSeconds?: number): Game => makeGame({
		period: 4,
		clockSeconds,
		homeTeam: { abbreviation: 'HOM', score: 100 },
		awayTeam: { abbreviation: 'AWY', score: 99 },
	});

	test('a missing or non-finite clock is unknown, not 0:00', () => {
		const withClock = computePowerScore(nbaFinalPeriod(700), []);
		const withoutClock = computePowerScore(nbaFinalPeriod(undefined), []);

		expect(withoutClock.lateGame).toBe(scorerTunables.scores.lateGame.finalPeriodStart);
		expect(withoutClock.lateGame).toBeLessThan(scoreMaxLateGame);
		expect(withoutClock.total).toBeLessThanOrEqual(withClock.total);
		expect(withoutClock.reason).not.toContain('left');
		expect(withoutClock.reason).not.toContain('0:00');

		expect(computePowerScore(nbaFinalPeriod(20), []).reason).toContain('0:20 left');

		const nan = computePowerScore(nbaFinalPeriod(Number.NaN), []);
		expect(nan.lateGame).toBe(scorerTunables.scores.lateGame.finalPeriodStart);
		expect(Number.isFinite(nan.total)).toBe(true);
	});

	test('count-up sport: an absent clock does not claim a position in the half', () => {
		const soccerAt = (clockSeconds?: number): Game => makeGame({
			league: 'mls',
			sportType: 'soccer',
			period: 2,
			clockSeconds,
			homeTeam: { abbreviation: 'HOM', score: 2 },
			awayTeam: { abbreviation: 'AWY', score: 1 },
		});
		const withClock = computePowerScore(soccerAt(5_340), []);
		const withoutClock = computePowerScore(soccerAt(undefined), []);

		expect(withClock.lateGame).toBeGreaterThan(withoutClock.lateGame);
		expect(withoutClock.lateGame).toBe(scorerTunables.scores.lateGame.finalPeriodStart);
		expect(withoutClock.reason).not.toContain('min left');
	});

});

describe('computePowerScore — soccer has no overtime', () => {
	const soccerAt = (period: number, clockSeconds: number, home: number, away: number): Game => makeGame({
		league: 'mls',
		sportType: 'soccer',
		period,
		clockSeconds,
		homeTeam: { abbreviation: 'HOM', score: home },
		awayTeam: { abbreviation: 'AWY', score: away },
	});

	test('reports extra time, a penalty shootout and elapsed minutes, never overtime', () => {
		for (const period of [3, 4]) {
			const result = computePowerScore(soccerAt(period, 300, 1, 1), []);
			expect(result.lateGame).toBe(scoreMaxLateGame);
			expect(result.reason).toBe('Tied in extra time');
		}

		const shootout = computePowerScore(soccerAt(5, 0, 1, 1), []);
		expect(shootout.lateGame).toBe(scoreMaxLateGame);
		expect(shootout.reason).toBe('Penalty shootout');

		const lateLevel = computePowerScore(soccerAt(2, 5_390, 1, 1), []);
		expect(lateLevel.lateGame).toBe(scoreMaxLateGame);
		expect(lateLevel.lateGame).toBeGreaterThan(scorerTunables.scores.lateGame.closeCeiling);
		expect(lateLevel.reason).toBe('Tied in the 89th minute');

		expect(computePowerScore(soccerAt(2, 5_640, 2, 1), []).reason).toBe('HOM up 1 in the 94th minute');

		const basketballOvertime = computePowerScore(makeGame({
			period: 5,
			clockSeconds: 120,
			homeTeam: { abbreviation: 'HOM', score: 105 },
			awayTeam: { abbreviation: 'AWY', score: 105 },
		}), []);
		expect(basketballOvertime.reason).toBe('Tied with 2:00 left in overtime');
	});

});

describe('computePowerScore — a tie is not a lead change', () => {
	test('a tie is not a lead change', () => {
		const trailLevelLead = computePowerScore(
			makeGame({
				league: 'nfl',
				sportType: 'football',
				period: 4,
				clockSeconds: 600,
				homeTeam: { abbreviation: 'HOM', score: 31 },
				awayTeam: { abbreviation: 'AWY', score: 24 },
			}),
			makeHistory([[17, 24], [24, 24], [31, 24]]),
		);
		expect(trailLevelLead.leadChanges).toBe(scorerTunables.scores.leadChanges.single);

		const leadLevelTrail = computePowerScore(
			makeGame({
				league: 'nhl',
				sportType: 'hockey',
				period: 3,
				clockSeconds: 600,
				homeTeam: { abbreviation: 'HOM', score: 1 },
				awayTeam: { abbreviation: 'AWY', score: 2 },
			}),
			makeHistory([[1, 0], [1, 1], [1, 2]]),
		);
		expect(leadLevelTrail.leadChanges).toBe(scorerTunables.scores.leadChanges.single);

		const leadLevelLead = computePowerScore(
			makeGame({
				league: 'nhl',
				sportType: 'hockey',
				period: 3,
				clockSeconds: 600,
				homeTeam: { abbreviation: 'HOM', score: 2 },
				awayTeam: { abbreviation: 'AWY', score: 1 },
			}),
			makeHistory([[1, 0], [1, 1], [2, 1]]),
		);
		expect(leadLevelLead.leadChanges).toBe(scorerTunables.scores.leadChanges.none);

		const backAndForth = computePowerScore(
			makeGame({
				homeTeam: { abbreviation: 'HOM', score: 60 },
				awayTeam: { abbreviation: 'AWY', score: 58 },
			}),
			makeHistory([[50, 48], [48, 52], [54, 52], [52, 56], [60, 58]]),
		);
		expect(backAndForth.leadChanges).toBe(scorerTunables.scores.leadChanges.multiple);
	});

});

describe('computePowerScore — momentum reasons state what the number supports', () => {
	test('names both scores, because the run value is a differential', () => {
		const result = computePowerScore(
			makeGame({
				homeTeam: { abbreviation: 'BOS', score: 70 },
				awayTeam: { abbreviation: 'LAL', score: 62 },
			}),
			makeHistory([[60, 60], [65, 61], [70, 62]]),
		);
		expect(result.momentum).toBe(scorerTunables.scores.momentum.bigRun);
		expect(result.reason).toContain('BOS on a 10–2 run');
		expect(result.reason).not.toContain('8–0');
	});
});

describe('computePowerScore — non-finite win probability input', () => {
	const game = makeGame({
		period: 4,
		clockSeconds: 30,
		homeTeam: { abbreviation: 'HOM', score: 100 },
		awayTeam: { abbreviation: 'AWY', score: 99 },
	});
	const history = makeHistory([[94, 93], [97, 96], [100, 99]]);

	test('non-finite win probability is dropped, not scored', () => {
		const clean = computePowerScore(game, history, [0.5, 0.5, 0.5, 0.5]);
		const poisoned = computePowerScore(game, history, [0.5, 0.5, Number.NaN, 0.5, 0.5]);
		expect(poisoned.total).toBe(clean.total);

		const finiteOnly = computeWinProbVarianceScore([0.5, 0.5, 0.5, 0.5, 0.5]);
		expect(computeWinProbVarianceScore([0.5, 0.5, Number.NaN, 0.5, 0.5, 0.5])).toBe(finiteOnly);

		expect(computeWinProbVarianceScore([0.5, Number.NaN, 0.5])).toBeUndefined();
		expect(computeWinProbVarianceScore([0.5, Number.POSITIVE_INFINITY, Number.NaN, 0.5])).toBeUndefined();
	});

});

describe('computePowerScore — leagues the map has never heard of', () => {
	test('scores instead of throwing, the way an unknown sport type does', () => {
		const game: Game = {
			...makeGame({ period: 4, clockSeconds: 60 }),
			league: 'kabaddi' as unknown as Game['league'],
		};
		expect(() => computePowerScore(game, [])).not.toThrow();

		const result = computePowerScore(game, []);
		expect(Number.isFinite(result.total)).toBe(true);
		expect(result.total).toBeGreaterThanOrEqual(0);
		expect(result.total).toBeLessThanOrEqual(scoreMaxTotal);
	});
});

describe('computePowerScore — baseball half-innings', () => {
	const mlbNinth = (topOfInning?: boolean): Game => makeGame({
		league: 'mlb',
		sportType: 'baseball',
		period: 9,
		clockSeconds: 0,
		topOfInning,
		homeTeam: { abbreviation: 'HOM', score: 3 },
		awayTeam: { abbreviation: 'AWY', score: 2 },
	});

	test('the bottom of the 9th outscores the top, and an unreported half sits between', () => {
		const top = computePowerScore(mlbNinth(true), []);
		const bottom = computePowerScore(mlbNinth(false), []);
		expect(bottom.closeness).toBeGreaterThan(top.closeness);
		expect(bottom.total).toBeGreaterThan(top.total);

		const unknown = computePowerScore(mlbNinth(undefined), []);
		expect(unknown.closeness).toBeGreaterThanOrEqual(top.closeness);
		expect(unknown.closeness).toBeLessThanOrEqual(bottom.closeness);
	});

});
