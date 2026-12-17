import { liveScoreFor, scoreLiveGame, scoreOptionsFor, toLiveScore } from '../src/scoring';
import { chooseSwitchTarget } from '../src/switchPolicy';
import { normalizeUserPreferences } from '../src/constants';
import type { ScoringPrefs } from '../src/scoring';
import type { SwitchCandidateTab } from '../src/switchPolicy';
import type { Game, Team } from '../src/types';

const team = (id: string, abbreviation: string, name: string, score: number): Team => ({ id, name, abbreviation, score });

const eaglesCowboys = (eagles: number, cowboys: number): Game => ({
	id: 'phi-dal',
	league: 'nfl',
	sportType: 'football',
	homeTeam: team('21', 'PHI', 'Philadelphia Eagles', eagles),
	awayTeam: team('6', 'DAL', 'Dallas Cowboys', cowboys),
	period: 3,
	clockSeconds: 600,
	status: 'in',
});

const celticsHeat = (celtics: number, heat: number): Game => ({
	id: 'bos-mia',
	league: 'nba',
	sportType: 'basketball',
	homeTeam: team('2', 'BOS', 'Boston Celtics', celtics),
	awayTeam: team('14', 'MIA', 'Miami Heat', heat),
	period: 3,
	clockSeconds: 300,
	status: 'in',
});

const now = Date.UTC(2026, 10, 9, 21, 0);
const blowoutsWithCowboys: ScoringPrefs = {
	favoriteTeamIds: [],
	favoriteTeamBonusPoints: 10,
	postseasonBoostPoints: 0,
	disabledSignals: [],
	scoringMode: 'blowouts',
	rivalTeamIds: ['nfl:6'],
};

const live = (game: Game, prefs: ScoringPrefs) => toLiveScore(scoreLiveGame({ game, history: [], onBreak: false, winProbability: [], now }, prefs, 0));

describe('stored rivals', () => {
	test('drop junk and repeats, and never keep a team that is also a favorite', () => {
		const prefs = normalizeUserPreferences({
			favoriteTeamIds: ['nfl:21'],
			rivalTeamIds: ['nfl:6', 'nfl:6', 'ncaamh:104', 'nfl:21', 'nope', 42],
		});
		expect(prefs.favoriteTeamIds).toEqual(['nfl:21']);
		expect(prefs.rivalTeamIds).toEqual(['nfl:6', 'ncaamh:104']);
	});
});

describe('scoring with rivals', () => {
	test('rivals reach scoring only in Blowouts, and the popup breakdown says a rival is getting beaten', () => {
		const game = eaglesCowboys(31, 7);
		expect(scoreOptionsFor(game, blowoutsWithCowboys, 0).rivalSides).toEqual(['away']);
		expect(scoreOptionsFor(game, { ...blowoutsWithCowboys, scoringMode: 'classic' }, 0).rivalSides).toBeUndefined();
		expect(scoreOptionsFor(game, { ...blowoutsWithCowboys, scoringMode: 'custom', leagueModes: { nfl: 'fantasy' } }, 0).rivalSides).toBeUndefined();
		expect(scoreOptionsFor(game, { ...blowoutsWithCowboys, rivalTeamIds: [] }, 0).rivalSides).toBeUndefined();
		expect(scoreOptionsFor(celticsHeat(98, 54), blowoutsWithCowboys, 0).rivalSides).toEqual([]);
		expect(live(eaglesCowboys(31, 7), blowoutsWithCowboys).breakdown?.rivalry).toMatchObject({ kind: 'beatdown', side: 'away' });
	});
});

describe('switching to a rival getting beaten', () => {
	const registry: SwitchCandidateTab[] = [{ tabId: 1, gameId: 'bos-mia' }, { tabId: 2, gameId: 'phi-dal' }];
	const heldRout = Array.from({ length: 21 }, (_, i) => ({
		gameId: 'bos-mia', timestamp: now - 300_000 + i * 15_000, homeScore: 80 + Math.round(18 * i / 20), awayScore: 50 + Math.round(4 * i / 20),
	}));
	const rout = toLiveScore(scoreLiveGame({ game: { ...celticsHeat(98, 54), period: 2 }, history: heldRout, onBreak: false, winProbability: [], now }, blowoutsWithCowboys, 0));
	const beatdown = live(eaglesCowboys(24, 7), blowoutsWithCowboys);
	const decide = (sensitivity: 1 | 7) => chooseSwitchTarget({
		registry, scores: [rout, beatdown], activeTabId: 1, sensitivity, cooldownSeconds: 0, lastSwitchTime: 0, now,
	});

	test('ranks the rival above the rout, and still needs the Sensitivity gap to switch', () => {
		expect(beatdown.total).toBeGreaterThan(rout.total);
		expect(beatdown.total - rout.total).toBeLessThan(37);
		expect(decide(1)).toBeNull();
		expect(decide(7)).toMatchObject({ tabId: 2, gameId: 'phi-dal' });
	});
});

describe('the Standby line with rivals saved', () => {
	test('measures a favorite\'s game as if it were not a favorite, even after Blowouts scales it', () => {
		const favoriteCeltics = { ...blowoutsWithCowboys, favoriteTeamIds: ['nba:2'], favoriteTeamBonusPoints: 12 };
		const game = { ...celticsHeat(88, 70), period: 4 };
		const asFavorite = liveScoreFor({ game, history: [], onBreak: false, winProbability: [], now }, favoriteCeltics, 0);
		const asStranger = live(game, blowoutsWithCowboys);
		expect(asFavorite.totalWithoutFavorite).toBe(asStranger.total);
		expect(asFavorite.total - favoriteCeltics.favoriteTeamBonusPoints).toBeLessThan(asStranger.total);
	});
});
