import { standbyActs, standbyGames } from '../../apps/docs/src/components/standby/standbyActs';
import { openingGameIndex, standbyFrames, standbyThreshold } from '../../apps/docs/src/components/standby/standbyTimeline';
import { bestOf } from '../../apps/docs/src/components/hero/heroTimeline';

const failures: string[] = [];
const pad = (value: string, width: number) => value.padEnd(width);
const label = (screen: number | 'standby') => (screen === 'standby' ? 'Highlights' : standbyGames[screen].tabTitle);

console.log(pad('act.tick', 10) + standbyGames.map(g => pad(`${g.base.awayTeam.abbreviation}@${g.base.homeTeam.abbreviation}`, 14)).join('') + 'on screen');
standbyFrames.forEach(frame => {
	const cells = frame.board.map(entry => {
		const watching = entry.index === frame.screen ? '<' : ' ';
		const brk = entry.game.intermission ? 'b' : ' ';
		return pad(`${String(entry.result.total).padStart(3)}${watching}${brk}${entry.game.awayTeam.score}-${entry.game.homeTeam.score}`, 14);
	});
	console.log(pad(`${frame.act}.${frame.tick}`, 10) + cells.join('') + label(frame.screen));
});
console.log(`\nstandby below ${standbyThreshold}, holds ${standbyActs.map(act => `${act.deadAir} ${act.holdTicks}`).join(', ')} ticks before the switch`);

standbyActs.forEach((act, actIndex) => {
	const frames = standbyFrames.filter(frame => frame.act === actIndex);
	const name = `act ${actIndex + 1} (${act.deadAir})`;
	const opening = frames[0];

	if (bestOf(opening.board).index !== opening.watching) {
		failures.push(`${name}: opens on ${label(opening.watching)}, but it is not the top game, so a normal switch would move you first`);
	}

	const standbyTicks = frames.filter(frame => frame.screen === 'standby').map(frame => frame.tick);
	if (standbyTicks.length < 2) failures.push(`${name}: on Highlights for ${standbyTicks.length} ticks, needs at least 2`);
	if (standbyTicks[0] !== act.holdTicks + 1) failures.push(`${name}: reaches Highlights at tick ${standbyTicks[0]}, the dead air before it is timed for tick ${act.holdTicks + 1}`);
	if (frames.filter(frame => frame.inDeadAir).length !== act.holdTicks) failures.push(`${name}: dead air plays for ${frames.filter(frame => frame.inDeadAir).length} ticks, expected ${act.holdTicks}`);

	const last = frames[frames.length - 1];
	if (last.screen === 'standby' || last.screen === opening.watching) {
		failures.push(`${name}: ends on ${label(last.screen)}, it has to end back on a different game`);
	}

	frames.filter(frame => frame.screen === 'standby').forEach(frame => {
		frame.board.forEach(entry => {
			if (entry.result.total >= standbyThreshold) failures.push(`${name} t${frame.tick}: ${label(entry.index)} scores ${entry.result.total} while on Highlights`);
		});
	});

	frames.filter(frame => frame.returnedTo !== null).forEach(frame => {
		const total = frame.board[frame.returnedTo!].result.total;
		if (total < standbyThreshold) failures.push(`${name} t${frame.tick}: back on ${label(frame.returnedTo!)} at ${total}, under the line`);
	});

	if (act.deadAir === 'blowout') {
		frames.filter(frame => frame.screen === 'standby').forEach(frame => {
			frame.board.forEach(entry => {
				if (entry.game.intermission) failures.push(`${name} t${frame.tick}: ${label(entry.index)} is on a break, a blowout act needs live games`);
			});
		});
	} else {
		frames.filter(frame => frame.screen === 'standby').forEach(frame => {
			frame.board.forEach(entry => {
				if (!entry.game.intermission) failures.push(`${name} t${frame.tick}: ${label(entry.index)} is live while every game is meant to be on ${act.deadAir}`);
			});
		});
	}
});

const finalScreen = standbyFrames[standbyFrames.length - 1].screen;
if (finalScreen !== openingGameIndex) failures.push(`the loop ends on ${label(finalScreen)} but restarts on ${label(openingGameIndex)}`);
if (standbyFrames.length !== standbyActs.reduce((sum, act) => sum + act.ticks, 0)) failures.push('frame count does not match the acts');

if (failures.length > 0) {
	console.error(`\n${failures.length} problem(s):`);
	failures.forEach(failure => console.error(`  ${failure}`));
	process.exit(1);
}
console.log('\nstandby timeline ok');
