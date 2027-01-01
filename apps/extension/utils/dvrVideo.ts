import type { VideoTarget } from '@arenaswap/core/types';
import type { dvrPlace } from './dvr';
import { positionOf } from './dvrPlayer';
import { isSameLength } from './videoLength';

const longestAdSeconds = 20 * 60;
const steadyMs = 1_500;

export interface videoReading {
	src: string;
	time: number;
	duration: number | null;
	paused: boolean;
}

export interface videoAnchor {
	src: string;
	duration: number | null;
	at: number;
	tapeAt: number;
}

interface frameReading {
	playing: boolean;
	area: number;
	video: videoReading;
}

// Quirk: This runs inside the page, where nothing from this file exists, so it can't call anything defined outside it.
export const readFrameVideo = (): frameReading | null => {
	let best: frameReading | null = null;
	for (const video of document.querySelectorAll('video')) {
		const { width, height } = video.getBoundingClientRect();
		const area = Math.round(width * height);
		if (area === 0 || video.readyState < 1) continue;
		const playing = !video.paused;
		if (best && (best.playing === playing ? best.area >= area : best.playing)) continue;
		const duration = Number.isFinite(video.duration) ? video.duration : null;
		best = { playing, area, video: { src: video.currentSrc, time: video.currentTime, duration, paused: video.paused || video.ended } };
	}
	return best;
};

// Quirk: Runs inside the page too.
export const seekFrameVideo = (time: number, duration: number, paused: boolean): void => {
	for (const video of document.querySelectorAll('video')) {
		if (Math.abs(video.duration - duration) > 2) continue;
		video.currentTime = time;
		if (!paused) video.play().catch(() => {});
	}
};

export const pickVideo = (results: readonly { result?: unknown }[]): videoReading | null => {
	const found = results.flatMap(({ result }) => ((result as frameReading | null | undefined)?.video ? [result as frameReading] : []));
	return found.toSorted((a, b) => Number(b.playing) - Number(a.playing) || b.area - a.area)[0]?.video ?? null;
};

const isSameVideo = (anchor: videoAnchor, video: videoReading): boolean => (
	(video.src !== '' && video.src === anchor.src) || isSameLength(anchor.duration, video.duration)
);

const isAd = ({ duration }: videoReading): boolean => duration !== null && duration < longestAdSeconds;

export const followVideo = (place: dvrPlace, video: videoReading | null, now: number): dvrPlace => {
	const position = positionOf(place, now);
	const { video: anchor, boxed } = place;
	const kept = boxed ? { boxed } : {};
	if (!video) return place.following ? { ...kept, tapeAt: position, realAt: now, paused: true, video: anchor } : place;

	const isAnchored = anchor !== undefined && isSameVideo(anchor, video);
	if (!isAnchored && isAd(video)) {
		if (!anchor || (place.held && place.paused === video.paused)) return place;
		return { ...kept, tapeAt: position, realAt: now, paused: video.paused, held: true, following: true, video: anchor };
	}

	const next = isAnchored ? anchor : { src: video.src, duration: video.duration, at: video.time, tapeAt: position };
	const tapeAt = next.tapeAt + (video.time - next.at) * 1000;
	const isSteady = place.following && !place.held && isAnchored && place.paused === video.paused && Math.abs(tapeAt - position) < steadyMs;
	return isSteady ? place : { ...kept, tapeAt, realAt: now, paused: video.paused, following: true, video: next };
};

export const stopFollowing = (place: dvrPlace, now: number): dvrPlace => (
	place.following ? { tapeAt: positionOf(place, now), realAt: now, paused: place.paused, video: place.video } : place
);

export const videoTargetOf = (place: dvrPlace, now: number): VideoTarget | undefined => {
	const { video, paused, held } = place;
	if (!video || video.duration === null) return undefined;
	return { time: Math.max(0, video.at + (positionOf(place, now) - video.tapeAt) / 1000), asOf: now, duration: video.duration, paused: paused || held === true };
};
