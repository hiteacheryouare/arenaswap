import { leagueConfigMap } from '../src/constants';
import { MockGameSimulator } from '../src/mockGames';
import type { Game } from '../src/types';

interface SimState {
	streak: 'home' | 'away' | null;
	streakTicks: number;
	postTicks: number;
	preTicks: number;
	driveIndex: number;
}

interface SimulatorInternals {
	games: Game[];
	state: Map<string, SimState>;
}

const getGameById = (games: Game[], id: string): Game => {
	const game = games.find(candidate => candidate.id === id);
	if (!game) throw new Error(`Expected game ${id} to exist`);
	return game;
};

const getInternals = (simulator: MockGameSimulator): SimulatorInternals => (
	simulator as unknown as SimulatorInternals
);

const advancesTheDriveWithoutScoring = 0.1;
const yardsFromOwnGoal = (fieldPosition: string): number => {
	const [side, yardLine] = fieldPosition.split(' ');
	return side === 'PHI' ? Number(yardLine) : 100 - Number(yardLine);
};

describe('MockGameSimulator', () => {
	test('a game moves through its lifecycle on the clock', () => {
		const randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0.99);

		const countdown = new MockGameSimulator();
		let games = countdown.tick();
		for (let i = 0; i < 4; i++) {
			games = countdown.tick();
		}
		expect(getGameById(games, 'mock-6').status).toBe('pre');
		games = countdown.tick();
		const nowLive = getGameById(games, 'mock-6');
		expect(nowLive.status).toBe('in');
		expect(nowLive.period).toBe(1);
		expect(nowLive.clockSeconds).toBe(leagueConfigMap[nowLive.league].periodDurationSecs);

		const preGame = new MockGameSimulator();
		const preInternals = getInternals(preGame);
		const upcoming = preInternals.games.find(candidate => candidate.id === 'mock-6')!;
		upcoming.status = 'pre';
		preInternals.state.set(upcoming.id, { streak: null, streakTicks: 0, postTicks: 0, preTicks: 1, driveIndex: 0 });
		const waiting = getGameById(preGame.tick(), upcoming.id);
		expect(waiting.status).toBe('pre');
		expect(preInternals.state.get(upcoming.id)?.preTicks).toBe(0);
		const started = getGameById(preGame.tick(), upcoming.id);
		expect(started.status).toBe('in');
		expect(started.period).toBe(1);
		expect(started.clockSeconds).toBe(leagueConfigMap[started.league].periodDurationSecs);

		const tied = new MockGameSimulator();
		const nbaGame = getInternals(tied).games.find(game => game.id === 'mock-2')!;
		nbaGame.status = 'in';
		nbaGame.period = leagueConfigMap[nbaGame.league].regularPeriods;
		nbaGame.clockSeconds = 15;
		nbaGame.homeTeam.score = 50;
		nbaGame.awayTeam.score = 50;
		const overtime = getGameById(tied.tick(), 'mock-2');
		expect(overtime.status).toBe('in');
		expect(overtime.period).toBe(leagueConfigMap[nbaGame.league].regularPeriods + 1);
		expect(overtime.clockSeconds).toBe(300);

		const level = new MockGameSimulator();
		const epl = getInternals(level).games.find(game => game.league === 'epl')!;
		epl.status = 'in';
		epl.period = leagueConfigMap.epl.regularPeriods;
		epl.clockSeconds = 15;
		epl.homeTeam.score = 1;
		epl.awayTeam.score = 1;
		const fullTime = getGameById(level.tick(), epl.id);
		expect(fullTime.status).toBe('post');
		expect(fullTime.period).toBe(leagueConfigMap.epl.regularPeriods);

		const midGame = new MockGameSimulator();
		const early = getInternals(midGame).games.find(candidate => candidate.id === 'mock-2')!;
		early.status = 'in';
		early.period = 2;
		early.clockSeconds = 15;
		early.homeTeam.score = 75;
		early.awayTeam.score = 72;
		const nextPeriod = getGameById(midGame.tick(), early.id);
		expect(nextPeriod.status).toBe('in');
		expect(nextPeriod.period).toBe(3);
		expect(nextPeriod.clockSeconds).toBe(leagueConfigMap[early.league].periodDurationSecs);
		expect(nextPeriod.homeTeam.score).toBe(75);
		expect(nextPeriod.awayTeam.score).toBe(72);

		const untied = new MockGameSimulator();
		const untiedInternals = getInternals(untied);
		const decided = untiedInternals.games.find(candidate => candidate.id === 'mock-2')!;
		decided.status = 'in';
		decided.period = leagueConfigMap[decided.league].regularPeriods;
		decided.clockSeconds = 15;
		decided.homeTeam.score = 90;
		decided.awayTeam.score = 82;
		untiedInternals.state.set(decided.id, { streak: null, streakTicks: 0, postTicks: 2, preTicks: 0, driveIndex: 0 });
		const finished = getGameById(untied.tick(), decided.id);
		expect(finished.status).toBe('post');
		expect(finished.period).toBe(leagueConfigMap[decided.league].regularPeriods);
		expect(finished.clockSeconds).toBe(0);
		expect(untiedInternals.state.get(decided.id)?.postTicks).toBe(0);

		randomSpy.mockRestore();
	});

	test('a finished game restarts clean', () => {
		const randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0.99);
		const simulator = new MockGameSimulator();
		const internals = getInternals(simulator);

		const game = internals.games.find(candidate => candidate.id === 'mock-1')!;
		game.status = 'post';
		game.period = 4;
		game.clockSeconds = 0;
		game.homeTeam.score = 99;
		game.awayTeam.score = 90;
		internals.state.set(game.id, { streak: 'home', streakTicks: 2, postTicks: 2, preTicks: 0, driveIndex: 0 });

		const beforeReset = getGameById(simulator.tick(), game.id);
		expect(beforeReset.status).toBe('post');
		expect(internals.state.get(game.id)?.postTicks).toBe(3);
		expect(beforeReset.homeTeam.score).toBe(99);
		expect(beforeReset.awayTeam.score).toBe(90);

		const reset = getGameById(simulator.tick(), game.id);
		const state = internals.state.get(game.id);
		expect(reset.status).toBe('in');
		expect(reset.period).toBe(1);
		expect(reset.clockSeconds).toBe(leagueConfigMap[game.league].periodDurationSecs);
		expect(reset.homeTeam.score).toBe(0);
		expect(reset.awayTeam.score).toBe(0);
		expect(state?.streak).toBeNull();
		expect(state?.streakTicks).toBe(0);

		const football = new MockGameSimulator();
		const footballInternals = getInternals(football);
		const nfl = footballInternals.games.find(candidate => candidate.id === 'mock-5')!;
		Object.assign(nfl, { status: 'post', down: 3, distance: 5, isRedZone: true, isGoalToGo: true, downDistance: '4th & 2' });
		footballInternals.state.get(nfl.id)!.postTicks = 1_000;
		const restarted = getGameById(football.tick(), 'mock-5');
		expect(restarted.status).toBe('in');
		expect(restarted).toMatchObject({ down: 1, distance: 10, isRedZone: false, isGoalToGo: false, downDistance: '1st & 10' });

		const baseball = new MockGameSimulator();
		const baseballInternals = getInternals(baseball);
		const mlb = baseballInternals.games.find(candidate => candidate.id === 'mock-4')!;
		mlb.status = 'post';
		mlb.bso = { balls: 2, strikes: 1, outs: 2 };
		baseballInternals.state.set(mlb.id, { streak: null, streakTicks: 0, postTicks: 3, preTicks: 0, driveIndex: 3 });
		expect(getGameById(baseball.tick(), mlb.id).bso).toEqual({ balls: 0, strikes: 0, outs: 0 });

		randomSpy.mockRestore();
	});

	test('a third strike is an out', () => {
		const randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0.45);
		const simulator = new MockGameSimulator();
		const mlb = getInternals(simulator).games.find(game => game.league === 'mlb' && game.status === 'in' && game.bso && !game.dueUp)!;
		mlb.bso = { balls: 1, strikes: 2, outs: 1 };

		expect(getGameById(simulator.tick(), mlb.id).bso).toEqual({ balls: 0, strikes: 0, outs: 2 });

		randomSpy.mockRestore();
	});

	test('preserves core state invariants across deterministic ticks, and keeps every count in range', () => {
		const randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0.99);
		const simulator = new MockGameSimulator();
		const internals = getInternals(simulator);

		for (let i = 0; i < 12; i++) {
			const games = simulator.tick();
			expect(games).toHaveLength(internals.games.length);
			for (const game of games) {
				expect(game.period).toBeGreaterThanOrEqual(1);
				expect(Number.isInteger(game.homeTeam.score)).toBe(true);
				expect(Number.isInteger(game.awayTeam.score)).toBe(true);
				expect(game.homeTeam.score).toBeGreaterThanOrEqual(0);
				expect(game.awayTeam.score).toBeGreaterThanOrEqual(0);
				expect(internals.state.has(game.id)).toBe(true);

				if (game.status === 'in') {
					const maxClock = leagueConfigMap[game.league].periodDurationSecs;
					expect(game.clockSeconds).toBeGreaterThanOrEqual(0);
					expect(game.clockSeconds).toBeLessThanOrEqual(maxClock);
				}
			}
		}

		randomSpy.mockRestore();

		const counting = new MockGameSimulator();
		for (let i = 0; i < 30; i++) {
			for (const game of counting.tick()) {
				if (!game.bso) continue;
				expect(game.bso.balls).toBeGreaterThanOrEqual(0);
				expect(game.bso.balls).toBeLessThanOrEqual(3);
				expect(game.bso.strikes).toBeGreaterThanOrEqual(0);
				expect(game.bso.strikes).toBeLessThanOrEqual(2);
				expect(game.bso.outs).toBeGreaterThanOrEqual(0);
				expect(game.bso.outs).toBeLessThanOrEqual(2);
			}
		}
	});

	test('tick() returns deep copies', () => {
		const randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0.99);
		const simulator = new MockGameSimulator();

		const firstTick = simulator.tick();
		const firstGame = getGameById(firstTick, 'mock-1');
		const firstScore = firstGame.homeTeam.score;
		firstGame.homeTeam.score = 999;
		firstGame.homeTeam.name = 'Mutated Team';
		const mlbGame = getGameById(firstTick, 'mock-4');
		expect(mlbGame.bso).toBeDefined();
		mlbGame.bso!.balls = 999;
		mlbGame.bso!.strikes = 999;

		const secondTick = simulator.tick();
		const updatedGame = getGameById(secondTick, 'mock-1');
		expect(updatedGame.homeTeam.score).toBe(firstScore);
		expect(updatedGame.homeTeam.name).not.toBe('Mutated Team');
		const updatedMlb = getGameById(secondTick, 'mock-4');
		expect(updatedMlb.bso?.balls).toBeLessThanOrEqual(3);
		expect(updatedMlb.bso?.strikes).toBeLessThanOrEqual(2);

		randomSpy.mockRestore();
	});

	test('baseball demo games never carry the at-bat pair and a due-up list together, and a due-up game stays a still between-innings frame', () => {
		const randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0.1);
		const simulator = new MockGameSimulator();
		const games = simulator.tick();
		expect(games.filter(g => g.atBat && g.dueUp)).toEqual([]);
		expect(getGameById(games, 'mock-4').atBat).toBeDefined();
		expect(getGameById(games, 'mock-16').dueUp).toHaveLength(3);
		expect(getGameById(games, 'mock-16').atBat).toBeUndefined();

		const before = getGameById(games, 'mock-16');
		for (let tick = 0; tick < 20; tick++) simulator.tick();
		const after = getGameById(simulator.tick(), 'mock-16');
		expect(after.bso).toEqual({ balls: 0, strikes: 0, outs: 0 });
		expect(after.period).toBe(before.period);
		expect(after.homeTeam.score).toBe(before.homeTeam.score);
		expect(after.awayTeam.score).toBe(before.awayTeam.score);
		expect(after.dueUp).toHaveLength(3);
		randomSpy.mockRestore();
	});

	test('yards never go backward inside a drive', () => {
		const randomSpy = jest.spyOn(Math, 'random').mockReturnValue(advancesTheDriveWithoutScoring);
		const simulator = new MockGameSimulator();

		const walk = Array.from({ length: 9 }, () => {
			const game = getGameById(simulator.tick(), 'mock-5');
			return { downDistance: game.downDistance!, fieldPosition: game.fieldPosition! };
		});

		const startOfDrive = { downDistance: '1st & 10', fieldPosition: 'PHI 25' };
		walk.forEach((snap, index) => {
			const previous = index === 0 ? startOfDrive : walk[index - 1]!;
			if (previous.downDistance === '3rd & Goal') {
				expect(snap.downDistance).toBe('1st & 10');
				return;
			}
			expect(yardsFromOwnGoal(snap.fieldPosition))
				.toBeGreaterThanOrEqual(yardsFromOwnGoal(previous.fieldPosition));
		});
		expect(walk.some(snap => snap.downDistance === '3rd & Goal')).toBe(true);

		randomSpy.mockRestore();
	});
});
