import type { VideoTarget } from '@arenaswap/core/types';
import { isSameLength } from '../../utils/videoLength';

const closeEnoughSeconds = 3;
const seekEveryMs = 4_000;
const seekLimit = 5;
const giveUpMs = 90_000;

export interface seekProgress {
	waitingSince: number;
	tries: number;
	triedAt: number;
	caughtUp: boolean;
}

interface seekStep {
	progress: seekProgress;
	seekTo?: number;
	stuck?: boolean;
}

export const nextSeek = (
	previous: seekProgress | undefined,
	video: { time: number; duration: number | null },
	target: VideoTarget,
	now: number,
): seekStep => {
	const progress = previous ?? { waitingSince: now, tries: 0, triedAt: 0, caughtUp: false };
	const isLate = now - progress.waitingSince > giveUpMs;
	if (!isSameLength(video.duration, target.duration)) return { progress, stuck: !progress.caughtUp && isLate };

	const wanted = target.time + (target.paused ? 0 : (now - target.asOf) / 1000);
	if (Math.abs(video.time - wanted) <= closeEnoughSeconds) return { progress: { waitingSince: now, tries: 0, triedAt: 0, caughtUp: true } };
	if (now - progress.triedAt < seekEveryMs) return { progress };
	if (progress.tries >= seekLimit) return { progress, stuck: true };
	return { progress: { ...progress, tries: progress.tries + 1, triedAt: now, caughtUp: false }, seekTo: wanted };
};
