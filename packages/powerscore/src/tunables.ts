import type { ScorerTunables } from './types';
import { scoreMaxCloseness, scoreMaxLateGame, scoreMaxMomentum, scoreMaxLeadChanges, scoreMaxComeback } from './scoreMaxima';

const lateGameCloseCeiling = 36;

export const scorerTunables: ScorerTunables = {
	scores: {
		closeness: {
			tied: scoreMaxCloseness,
			tight: 34,
			zeroZero: 22,
			close: 20,
			fringe: 8,
			none: 0,
		},
		closenessFlatFloor: 12,
		lateGame: {
			overtime: scoreMaxLateGame,
			closeCeiling: lateGameCloseCeiling,
			fringeCeiling: 22,
			blowoutCeiling: 15,
			finalPeriodStart: 3,
			previousPeriodTouch: 3,
			otPreBoostMax: scoreMaxLateGame - lateGameCloseCeiling,
			none: 0,
		},
		momentum: {
			bigRun: scoreMaxMomentum,
			smallRun: 20,
			none: 0,
		},
		leadChanges: {
			multiple: scoreMaxLeadChanges,
			single: 12,
			none: 0,
		},
		comeback: {
			big: scoreMaxComeback,
			moderate: 11,
			flatFloor: 2,
			none: 0,
		},
		winProbabilityVariance: {
			halfLife: 0.1,
			swingWeight: 0.3,
			coinFlipZeroDistance: 0.175,
			openLead: 0.8,
			decidedLead: 0.97,
			penaltyFromProgress: 0.5,
			scales: { movementFullScale: 1.77, swingFullScale: 0.27, neutralBlend: 0.52 },
		},
	},
	reasons: {
		fallback: 'best game available',
	},
};

export const boostBucketCaps = {
	moment: 20,
	noHitter: 70,
	context: 16,
} as const;

export const goAheadRunTunables = { goAhead: 8, tyingRun: 5, earlyFactor: 0.5, lastChanceFactor: 1.25 } as const;

export const twoMinuteDrillTunables = { max: 12, oneScore: 8, peakYards: 35, ownTwentyFactor: 0.4, onsideFactor: 0.75, onsideWindowMs: 5 * 60_000 } as const;

export const automaticRunnerFactor = 0.5;

export const lastShotTunables = { max: 12, shotClockSecs: 24, peakSecs: 5, earlyFactor: 0.6, needsThreeFactor: 0.75 } as const;

export const suddenDeathTunables = { perOvertime: 4, max: 12, shootoutByGap: [12, 8, 4] as const, untrackedShootout: 10 } as const;

export const noHitterTunables = {
	ladder: [10, 22, 38, 52] as const,
	finalStagePerOut: 5,
	battingFactor: 0.7,
	softballFactor: 0.6,
} as const;

export const redCardTunables = { fullMinutes: 2, fadeMinutes: 10, secondCardFactor: 1.5, siegeClosenessBump: 4, tiedMagnitude: 10 } as const;

export const upsetTunables = { max: 12 } as const;

export const upsetTableTunables = {
	priorGames: {
		nba: 14, wnba: 12, nfl: 11, ufl: 11, mlb: 70, nhl: 36,
		epl: 20, laliga: 20, bundesliga: 20, seriea: 20, mls: 30, nwsl: 30, ligamx: 30,
		ncaab: 10, ncaaw: 10, ncaaf: 6, cbase: 40, csoft: 25, ncaamh: 25,
	} as Readonly<Record<string, number>>,
	minimumPlayed: {
		nba: 5, wnba: 5, nfl: 4, ufl: 4, mlb: 25, nhl: 12,
		epl: 6, laliga: 6, bundesliga: 6, seriea: 6, mls: 10, nwsl: 10, ligamx: 10,
		ncaab: 3, ncaaw: 3, ncaaf: 2, cbase: 6, csoft: 6, ncaamh: 3,
	} as Readonly<Record<string, number>>,
	homeEdge: {
		nba: 0.2, wnba: 0.2, nfl: 0.15, mlb: 0.15, nhl: 0.15, ufl: 0.1,
		ncaab: 0.4, ncaaw: 0.35, ncaaf: 0.25, cbase: 0.25, csoft: 0.2, ncaamh: 0.2,
		epl: 0.3, laliga: 0.3, bundesliga: 0.3, seriea: 0.3, nwsl: 0.3, mls: 0.45, ligamx: 0.45,
	} as Readonly<Record<string, number>>,
	perRankStep: { ncaab: 0.045, ncaaw: 0.06, ncaaf: 0.05, cbase: 0.02, csoft: 0.03, ncaamh: 0.025 } as Readonly<Record<string, number>>,
	perSeedStep: { ncaab: 0.035, ncaaw: 0.05 } as Readonly<Record<string, number>>,
	unrankedAs: 35,
	pollSize: 25,
	courtStorm: { points: 3, visitorRankAtMost: 10, rankGapAtLeast: 10 },
} as const;

export const stakesTunables = { max: 10, raceMax: 6 } as const;

export const hockeyTunables = { emptyNetWindowSecs: 240 } as const;
