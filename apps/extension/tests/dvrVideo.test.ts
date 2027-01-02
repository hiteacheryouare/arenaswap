import type { dvrPlace } from '../utils/dvr';
import { positionOf } from '../utils/dvrPlayer';
import { followVideo, pickVideo, stopFollowing, videoTargetOf } from '../utils/dvrVideo';
import type { videoReading } from '../utils/dvrVideo';
import { nextSeek } from '../entrypoints/multiview/boxSeek';
import type { seekProgress } from '../entrypoints/multiview/boxSeek';

const kickoff = Date.UTC(2027, 0, 1, 18);
const sitDown = kickoff + 24 * 60 * 60 * 1000;
const second = 1000;
const replay = { src: 'blob:replay', duration: 9_000, paused: false };
const ad = { src: 'blob:ad', duration: 30, paused: false, time: 4 };
const at = (time: number, more: Partial<videoReading> = {}): videoReading => ({ ...replay, time, ...more });

const watch = (start: dvrPlace, readings: readonly [number, videoReading | null][]) => {
	let place = start;
	for (const [seconds, video] of readings) place = followVideo(place, video, sitDown + seconds * second);
	return place;
};
const secondsIn = (place: dvrPlace, seconds: number) => Math.round((positionOf(place, sitDown + seconds * second) - kickoff) / second);

const clockSet: dvrPlace = { tapeAt: kickoff + 60 * second, realAt: sitDown, paused: false };
const following = followVideo(clockSet, at(300), sitDown);

describe('following the video', () => {
	test('starts from the clock the fan set, and keeps up through a pause, a skip and a rewind', () => {
		expect(secondsIn(following, 10)).toBe(70);

		const paused = watch(following, [[10, at(310, { paused: true })], [600, at(310, { paused: true })]]);
		expect(secondsIn(paused, 900)).toBe(70);
		expect(secondsIn(watch(paused, [[901, at(311)]]), 901)).toBe(71);
		expect(secondsIn(watch(following, [[10, at(1_300)]]), 10)).toBe(1_060);
		expect(secondsIn(watch(following, [[10, at(280)]]), 10)).toBe(40);
	});

	test('writes nothing down while the video plays along normally', () => {
		expect(watch(following, [[5, at(305)], [10, at(310.4)], [15, at(315)]])).toBe(following);
	});

	test('waits out an ad that takes over the player, then carries on', () => {
		const duringAd = watch(following, [[10, ad], [25, { ...ad, time: 19 }]]);
		expect(secondsIn(duringAd, 30)).toBe(70);
		expect(secondsIn(watch(duringAd, [[40, at(310)]]), 42)).toBe(72);
	});

	test('finds its place again after the page reloads, and re-anchors on a different recording', () => {
		const reloaded = watch(following, [[10, null], [20, at(500, { src: 'blob:again' })]]);
		expect(secondsIn(reloaded, 20)).toBe(260);
		const otherCopy = watch(following, [[10, at(5_000, { src: 'blob:other', duration: 7_777 })]]);
		expect(secondsIn(otherCopy, 15)).toBe(75);
	});

	test('pauses once when the video goes away, then leaves the buttons to the fan', () => {
		const gone = watch(following, [[10, null]]);
		expect(gone).toMatchObject({ paused: true });
		expect(gone.following).toBeUndefined();
		const resumedByHand = { ...gone, paused: false };
		expect(followVideo(resumedByHand, null, sitDown + 20 * second)).toBe(resumedByHand);
	});

	test('leaves the clock to the fan when there is only an ad or nothing to follow yet', () => {
		expect(followVideo(clockSet, ad, sitDown)).toBe(clockSet);
		expect(followVideo(clockSet, null, sitDown)).toBe(clockSet);
		expect(secondsIn(stopFollowing(following, sitDown + 10 * second), 20)).toBe(80);
	});
});

test('picks the playing video over a paused one, and the biggest of those', () => {
	const frame = (src: string, playing: boolean, area: number) => ({ result: { playing, area, video: at(1, { src }) } });
	expect(pickVideo([frame('poster', false, 900), { result: null }, frame('small', true, 10), frame('game', true, 500)])?.src).toBe('game');
	expect(pickVideo([{ result: null }, {}])).toBeNull();
});

describe('bringing a Multiview box to the right place', () => {
	const target = videoTargetOf(following, sitDown)!;
	const box = (seeks: (time: number) => number) => {
		let time = 0;
		let progress: seekProgress | undefined;
		for (let elapsed = 1; elapsed <= 60; elapsed++) {
			time += 1;
			const step = nextSeek(progress, { time, duration: 9_000.4 }, target, sitDown + elapsed * second);
			progress = step.progress;
			if (step.seekTo !== undefined) time = seeks(step.seekTo);
			if (step.stuck || progress.caughtUp) return { caughtUp: progress.caughtUp, time, elapsed };
		}
		return undefined;
	};

	test('jumps to where the game tab is', () => {
		const landed = box(time => time)!;
		expect(landed.caughtUp).toBe(true);
		expect(landed.time - landed.elapsed).toBeCloseTo(300, 0);
	});

	test('gives up when the site will not allow it, or the game never loads', () => {
		expect(box(() => 0)).toMatchObject({ caughtUp: false });
		const waiting = nextSeek(undefined, ad, target, sitDown).progress;
		expect(nextSeek(waiting, ad, target, sitDown + 30 * second).stuck).toBe(false);
		expect(nextSeek(waiting, ad, target, sitDown + 120 * second).stuck).toBe(true);
	});
});
