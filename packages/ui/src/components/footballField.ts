import type { Game } from '@arenaswap/core/types';

const fieldYards = 100;
export const endZoneYards = 10;
export const stripYards = fieldYards + endZoneYards * 2;

// Quirk: The feed's yardLine is absolute: 0 is the home team's own goal line, 100 is the away team's.
export const yardLineToX = (yardLine: number): number => endZoneYards + (fieldYards - yardLine);

export const turfColor = '#22683B';
export const mownColor = '#2A7645';

export const awayEndZoneX = 0;
export const homeEndZoneX = endZoneYards + fieldYards;

export const yardNumbers = [10, 20, 30, 40, 50, 60, 70, 80, 90].map(fromAwayGoal => ({
	x: endZoneYards + fromAwayGoal,
	label: fromAwayGoal > 50 ? fieldYards - fromAwayGoal : fromAwayGoal,
	isMidfield: fromAwayGoal === 50,
}));

export const fieldWidthYards = 160 / 3;
export const stripHeight = 32;

export const acrossToY = (fromSideline: number): number => (fromSideline / fieldWidthYards) * stripHeight;

const hashInsetYards: Record<string, number> = {
	nfl: 70.75 / 3,
	ncaaf: 20,
};

export const resolveHashRows = (league: string): [number, number] => {
	const inset = hashInsetYards[league] ?? hashInsetYards.nfl!;
	return [acrossToY(inset), acrossToY(fieldWidthYards - inset)];
};

export const hashLength = 2 / 3;

export const buildHashPath = (rows: [number, number]): string => {
	const segments: string[] = [];
	for (let yard = 1; yard < fieldYards; yard += 1) {
		if (yard % 5 === 0) continue;
		const x = endZoneYards + yard - hashLength / 2;
		for (const row of rows) segments.push(`M${x} ${row}h${hashLength}`);
	}
	return segments.join('');
};

export const numberRowsY: [number, number] = [acrossToY(12), acrossToY(fieldWidthYards - 12)];

export interface FieldDiagram {
	ballX: number;
	firstDownX: number | null;
	driveStartX: number | null;
	possession: 'home' | 'away' | null;
	drivesRight: boolean | null;
}

export interface FieldFrame {
	gameId: string;
	yardLine: number;
	diagram: FieldDiagram;
}

const clampToField = (yardLine: number): number => Math.min(Math.max(yardLine, 0), fieldYards);

// Quirk: A live yardLine is not on its own proof that there is a snap to draw. A college kickoff arrives
// as `down: 1, distance: 10, yardLine: 65` — identical in shape to a real first down — and the only
// thing separating them is that the feed nulls every text field on a kickoff. The NFL sends `down: 0`
// for the same play, so the down alone cannot carry the gate either, and after any score both
// leagues send `down: -1` alongside a yardLine that is simply wrong: one home field goal reported
// 35 and the touchdown before it 65 for what is the same spot.
const isFootballSituation = (game: Game): boolean => (
	game.sportType === 'football'
	&& game.status === 'in'
	&& typeof game.yardLine === 'number'
	&& typeof game.down === 'number' && game.down >= 1
	&& typeof game.distance === 'number' && game.distance >= 0
	&& game.fieldPosition !== undefined
);

const resolvePossession = (game: Game): 'home' | 'away' | null => {
	if (game.possessionTeamId === game.homeTeam.id) return 'home';
	if (game.possessionTeamId === game.awayTeam.id) return 'away';
	return null;
};

const resolveFirstDownYardLine = (game: Game, possession: 'home' | 'away'): number | null => {
	const { yardLine, distance } = game;
	if (typeof yardLine !== 'number' || typeof distance !== 'number' || distance <= 0) return null;
	// Quirk: On goal to go the feed sets `distance` to exactly the yards remaining, so the ordinary
	// arithmetic already lands on the paint.
	return clampToField(possession === 'home' ? yardLine + distance : yardLine - distance);
};

// Quirk: `lastPlay.drive` still describes the *previous* team's drive for the one poll after a
// change of possession — a punt leaves it pointing tens of yards the wrong way, and every one of
// those stale reads is negative in the new offense's direction.
const resolveDriveStartX = (game: Game, possession: 'home' | 'away' | null): number | null => {
	const { driveStartYardLine, yardLine } = game;
	if (possession === null || typeof driveStartYardLine !== 'number' || typeof yardLine !== 'number') return null;
	// Quirk: A drive never opens on a goal line. The feed publishes exactly 0 or 100 as a placeholder on a
	// drive it has only just opened — three live games carried `drive.start.yardLine: 0` under a
	// truthful "1 play, 5 yards" description at the same moment — and taking it literally would
	// draw the length of the field as ground gained. That one inflates the gain rather than
	// inverting it, so the stale-possession guard below sails straight past it.
	if (driveStartYardLine <= 0 || driveStartYardLine >= fieldYards) return null;
	const gained = possession === 'home' ? yardLine - driveStartYardLine : driveStartYardLine - yardLine;
	return gained > 0 ? yardLineToX(driveStartYardLine) : null;
};

export const resolveFieldDiagram = (game: Game): FieldDiagram | null => {
	if (!isFootballSituation(game)) return null;
	const possession = resolvePossession(game);
	const firstDownYardLine = possession === null ? null : resolveFirstDownYardLine(game, possession);

	return {
		ballX: yardLineToX(clampToField(game.yardLine!)),
		firstDownX: typeof firstDownYardLine === 'number' ? yardLineToX(firstDownYardLine) : null,
		driveStartX: resolveDriveStartX(game, possession),
		possession,
		drivesRight: possession === null ? null : possession === 'away',
	};
};

// Quirk: The feed clears the down and the yard marker at every dead ball. After a score the same
// fields clear but the yardLine also jumps to a meaningless value, and whether the yard line moved
// is what tells the two states apart.
//
// Both college teams attack the same physical end zone in a given overtime period, and the feed
// does not represent that — it normalizes overtime into the ordinary home/away frame.
export const resolveFieldFrame = (game: Game, held: FieldFrame | null): FieldFrame | null => {
	const diagram = resolveFieldDiagram(game);
	if (diagram !== null) return { gameId: game.id, yardLine: game.yardLine!, diagram };
	if (held !== null && held.gameId === game.id && game.yardLine === held.yardLine) return held;
	return null;
};
