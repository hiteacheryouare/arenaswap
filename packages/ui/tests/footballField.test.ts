import type { Game } from '@arenaswap/core/types';
import {
	acrossToY,
	buildHashPath,
	hashLength,
	numberRowsY,
	resolveFieldDiagram,
	resolveFieldFrame,
	resolveHashRows,
	stripHeight,
	stripYards,
	yardLineToX,
	yardNumbers,
} from '../src/components/footballField';

const makeGame = (overrides: Partial<Game> = {}): Game => ({
	id: 'g1',
	league: 'nfl',
	sportType: 'football',
	homeTeam: { id: 'phi', name: 'Philadelphia Eagles', abbreviation: 'PHI', score: 17 },
	awayTeam: { id: 'dal', name: 'Dallas Cowboys', abbreviation: 'DAL', score: 14 },
	period: 4,
	clockSeconds: 480,
	status: 'in',
	down: 1,
	distance: 10,
	fieldPosition: 'PHI 30',
	...overrides,
});

describe('yardLineToX', () => {
	test('puts the away goal line at 10 and the home goal line at 110, and reproduces the yard marker ESPN labels a spot with', () => {
		expect(yardLineToX(100)).toBe(10);
		expect(yardLineToX(0)).toBe(110);
		expect(yardLineToX(50)).toBe(60);
		// Quirk: "UTEP 18" on an away team's own 18 arrives as 82, and sits 18 yards inside the left edge.
		expect(yardLineToX(82)).toBe(28);
		// Quirk: "STAN 25" on a home team's own 25 arrives as 25, and sits 25 yards inside the right one.
		expect(stripYards - yardLineToX(25)).toBe(35);
	});
});

describe('yardNumbers', () => {
	test('paints the yard numbers mirrored about the 50, ten yards apart inside the goal lines', () => {
		expect(yardNumbers.map(n => n.label)).toEqual([10, 20, 30, 40, 50, 40, 30, 20, 10]);
		expect(yardNumbers.map(n => n.x)).toEqual([20, 30, 40, 50, 60, 70, 80, 90, 100]);
		expect(yardNumbers.filter(n => n.isMidfield)).toHaveLength(1);
	});
});

describe('resolveHashRows', () => {
	test('sets the college rows more than twice as far apart as the professional ones, centred on the field', () => {
		const [nflTop, nflBottom] = resolveHashRows('nfl');
		const [collegeTop, collegeBottom] = resolveHashRows('ncaaf');
		expect(nflBottom - nflTop).toBeCloseTo(acrossToY(18.5 / 3), 6);
		expect(collegeBottom - collegeTop).toBeCloseTo(acrossToY(40 / 3), 6);
		expect(collegeBottom - collegeTop).toBeGreaterThan((nflBottom - nflTop) * 2);
		expect((nflTop + nflBottom) / 2).toBeCloseTo(stripHeight / 2, 6);
		expect((collegeTop + collegeBottom) / 2).toBeCloseTo(stripHeight / 2, 6);
		expect(resolveHashRows('xfl')).toEqual(resolveHashRows('nfl'));
		const [top, bottom] = numberRowsY;
		expect((top + bottom) / 2).toBeCloseTo(stripHeight / 2, 6);
		expect(top).toBeCloseTo(acrossToY(12), 6);
	});
});

describe('buildHashPath', () => {
	const rows = resolveHashRows('nfl');
	const marks = buildHashPath(rows)
		.split('M')
		.filter(Boolean)
		.map(segment => {
			const [start, length] = segment.split('h');
			const [x, y] = start!.trim().split(' ').map(Number);
			return { x: x!, y: y!, length: Number(length) };
		});

	test('paints every yard that has no line on it, in both rows, 24 inches long, clear of the end zones', () => {
		expect(marks).toHaveLength(160);
		expect(new Set(marks.map(mark => mark.y))).toEqual(new Set(rows));
		expect(new Set(marks.map(mark => mark.length))).toEqual(new Set([hashLength]));
		expect(hashLength).toBeCloseTo(2 / 3, 6);
		const centres = marks.map(mark => mark.x + hashLength / 2);
		expect(centres).toContain(11);
		expect(centres).toContain(109);
		expect(Math.min(...centres)).toBeGreaterThan(yardLineToX(100));
		expect(Math.max(...centres)).toBeLessThan(yardLineToX(0));
		expect(centres.some(centre => (centre - 10) % 5 === 0)).toBe(false);
	});
});

describe('resolveFieldDiagram', () => {
	test('draws nothing without a football game in progress or without a yard line', () => {
		expect(resolveFieldDiagram(makeGame({ sportType: 'basketball', yardLine: 40 }))).toBeNull();
		expect(resolveFieldDiagram(makeGame({ status: 'pre', yardLine: 40 }))).toBeNull();
		expect(resolveFieldDiagram(makeGame({ status: 'post', yardLine: 40 }))).toBeNull();
		expect(resolveFieldDiagram(makeGame({ possessionTeamId: 'phi' }))).toBeNull();
	});

	// Quirk: A college kickoff is the shape that makes this necessary: `down: 1, distance: 10` with a real
	// yard line on it, and nothing but the nulled text to say it is not a first down. The NFL sends
	// `down: 0` for the same play, so the down cannot carry the gate on its own.
	// Quirk: A yardLine sent after a score is not a spot at all: one home field goal reported 35 and
	// the touchdown before it 65 for what is the same place on the field.
	test('draws nothing at a non-snap: a college kickoff, an NFL kickoff, or after a score', () => {
		expect(resolveFieldDiagram(makeGame({
			yardLine: 65, down: 1, distance: 10, fieldPosition: undefined,
		}))).toBeNull();
		expect(resolveFieldDiagram(makeGame({
			yardLine: 65, down: 0, distance: 0, fieldPosition: undefined,
		}))).toBeNull();
		expect(resolveFieldDiagram(makeGame({
			yardLine: 35, down: -1, distance: -1, fieldPosition: undefined,
		}))).toBeNull();
	});

	test('puts the ball where the yard line says, clamped at the goal lines', () => {
		expect(resolveFieldDiagram(makeGame({ yardLine: 25 }))?.ballX).toBe(85);
		expect(resolveFieldDiagram(makeGame({ yardLine: 95 }))?.ballX).toBe(15);
		expect(resolveFieldDiagram(makeGame({ yardLine: -4 }))?.ballX).toBe(110);
		expect(resolveFieldDiagram(makeGame({ yardLine: 104 }))?.ballX).toBe(10);
	});

	// Quirk: The feed drops possession on the first snap after every kickoff, so an unknown offense is a real state.
	test('sends the offense the right way, and keeps the field but not the direction when possession is unknown', () => {
		const home = resolveFieldDiagram(makeGame({ yardLine: 40, possessionTeamId: 'phi' }))!;
		expect(home.possession).toBe('home');
		expect(home.drivesRight).toBe(false);

		const away = resolveFieldDiagram(makeGame({ yardLine: 40, possessionTeamId: 'dal' }))!;
		expect(away.possession).toBe('away');
		expect(away.drivesRight).toBe(true);

		const unknown = resolveFieldDiagram(makeGame({ yardLine: 40 }))!;
		expect(unknown.possession).toBeNull();
		expect(unknown.drivesRight).toBeNull();
		expect(unknown.firstDownX).toBeNull();
		expect(unknown.ballX).toBe(70);
	});

	// Quirk: The feed sets `distance` to exactly the yards remaining on goal-to-go: a real "4th & Goal at
	// MIA 6" arrived as `distance: 6, yardLine: 94`, so the ordinary arithmetic already lands on the paint, from either end.
	test('sets the line to gain ahead of the ball, on the goal line on goal to go, and holds it at the goal line', () => {
		const home = resolveFieldDiagram(makeGame({ yardLine: 30, distance: 5, down: 3, possessionTeamId: 'phi' }))!;
		expect(home.firstDownX).toBe(75);
		expect(home.firstDownX!).toBeLessThan(home.ballX);

		const away = resolveFieldDiagram(makeGame({ yardLine: 55, distance: 8, down: 2, possessionTeamId: 'dal' }))!;
		expect(away.firstDownX).toBe(63);
		expect(away.firstDownX!).toBeGreaterThan(away.ballX);

		expect(resolveFieldDiagram(makeGame({
			yardLine: 95, distance: 5, down: 3, possessionTeamId: 'phi',
		}))!.firstDownX).toBe(10);
		expect(resolveFieldDiagram(makeGame({
			yardLine: 5, distance: 5, down: 4, possessionTeamId: 'dal',
		}))!.firstDownX).toBe(110);
		expect(resolveFieldDiagram(makeGame({
			yardLine: 17, distance: 25, down: 1, possessionTeamId: 'phi',
		}))!.firstDownX).toBe(68);

		const onGoalLine = resolveFieldDiagram(makeGame({
			yardLine: 0, distance: 10, down: 1, possessionTeamId: 'phi',
		}))!;
		expect(onGoalLine.ballX).toBe(110);
		expect(onGoalLine.firstDownX).toBe(100);

		expect(resolveFieldDiagram(makeGame({
			yardLine: 92, distance: 10, down: 1, possessionTeamId: 'phi',
		}))!.firstDownX).toBe(10);
	});

	test('draws no line to gain when there is no distance left or the offense is unknown', () => {
		expect(resolveFieldDiagram(makeGame({
			yardLine: 30, distance: 0, down: 1, possessionTeamId: 'phi',
		}))!.firstDownX).toBeNull();
		expect(resolveFieldDiagram(makeGame({ yardLine: 30, distance: 5 }))!.firstDownX).toBeNull();
	});

	test('measures a drive bar as the ground taken toward the far end zone, for a home and an away drive', () => {
		const home = resolveFieldDiagram(makeGame({
			yardLine: 94, driveStartYardLine: 25, possessionTeamId: 'phi',
		}))!;
		expect(home.driveStartX).toBe(85);
		expect(home.driveStartX! - home.ballX).toBe(69);

		const away = resolveFieldDiagram(makeGame({
			yardLine: 30, driveStartYardLine: 75, possessionTeamId: 'dal',
		}))!;
		expect(away.driveStartX).toBe(35);
		expect(away.ballX - away.driveStartX!).toBe(45);
	});

	// Quirk: Fresno State's "1 play, -1 yard" drive, and the shape every stale read takes for the one
	// poll after a punt or a turnover, when lastPlay still describes the other team's drive.
	// Quirk: The feed publishes a goal line as the start of a drive it has only just opened, under a
	// description that reports the real yardage. Taken literally it draws 40 yards of bar for a
	// drive that gained 5, and it inflates rather than inverts, so nothing else catches it.
	test('draws no drive bar without ground gained, at the opening snap, without a drive or possession, or from a goal-line placeholder', () => {
		expect(resolveFieldDiagram(makeGame({
			yardLine: 76, driveStartYardLine: 75, possessionTeamId: 'dal',
		}))!.driveStartX).toBeNull();
		expect(resolveFieldDiagram(makeGame({
			yardLine: 20, driveStartYardLine: 80, possessionTeamId: 'phi',
		}))!.driveStartX).toBeNull();
		expect(resolveFieldDiagram(makeGame({
			yardLine: 25, driveStartYardLine: 25, possessionTeamId: 'phi',
		}))!.driveStartX).toBeNull();
		expect(resolveFieldDiagram(makeGame({ yardLine: 40, possessionTeamId: 'phi' }))!.driveStartX).toBeNull();
		expect(resolveFieldDiagram(makeGame({ yardLine: 40, driveStartYardLine: 20 }))!.driveStartX).toBeNull();
		expect(resolveFieldDiagram(makeGame({
			yardLine: 40, driveStartYardLine: 0, possessionTeamId: 'phi',
		}))!.driveStartX).toBeNull();
		expect(resolveFieldDiagram(makeGame({
			yardLine: 60, driveStartYardLine: 100, possessionTeamId: 'dal',
		}))!.driveStartX).toBeNull();
	});
});

// Quirk: A timeout, the two-minute warning and the end of a period all clear the down and the yard marker
// while the ball sits where it is; a score clears the same fields and moves the yard line to
// something meaningless. Both were captured live: timeouts held at 62, 84, 6 and 75, and three
// post-score states jumped 6 to 65, 83 to 35 and 97 to 65.
describe('resolveFieldFrame', () => {
	test('holds the frame through a dead ball and clears it when the yard line moves or the game changes', () => {
		const live = makeGame({ yardLine: 62, possessionTeamId: 'phi', driveStartYardLine: 30 });
		const frame = resolveFieldFrame(live, null)!;
		expect(frame.yardLine).toBe(62);
		expect(frame.diagram.ballX).toBe(48);

		const timeout = makeGame({ yardLine: 62, down: 0, distance: 0, fieldPosition: undefined });
		expect(resolveFieldFrame(timeout, frame)).toBe(frame);

		const afterScore = makeGame({ yardLine: 35, down: -1, distance: -1, fieldPosition: undefined });
		expect(resolveFieldFrame(afterScore, frame)).toBeNull();

		const otherGame = { ...timeout, id: 'another-game' };
		expect(resolveFieldFrame(otherGame, frame)).toBeNull();

		expect(resolveFieldFrame(timeout, null)).toBeNull();

		expect(resolveFieldFrame(live, frame)).toEqual(frame);
		expect(resolveFieldFrame(timeout, resolveFieldFrame(timeout, frame))).toBe(frame);
	});
});
