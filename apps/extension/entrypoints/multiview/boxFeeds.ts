import type { MultiviewBox } from '@arenaswap/core/types';
import type { ReactNode } from 'react';

export const stallMs = 3000;

export interface boxFeeds {
	readyIds: ReadonlySet<string>;
	onAirIds: ReadonlySet<string>;
	startedIds: ReadonlySet<string>;
	pictureOf: (box: MultiviewBox, title: string) => ReactNode;
}

export interface playbackReport {
	playing: boolean;
	paused: boolean;
	time: number;
}

export interface playbackState {
	reportedAt: number;
	time: number;
	advancedAt?: number;
	paused: boolean;
}

export const trackPlayback = (previous: playbackState | undefined, report: playbackReport, now: number) => {
	const advanced = report.playing && previous !== undefined && report.time > previous.time;
	const state: playbackState = { reportedAt: now, time: report.time, advancedAt: advanced ? now : previous?.advancedAt, paused: report.paused };
	return { state, advanced };
};

export const isOnAir = (state: playbackState, now: number): boolean => (
	state.advancedAt !== undefined
	&& now - state.reportedAt < stallMs
	&& (state.paused || now - state.advancedAt < stallMs)
);

export const sameIds = (a: ReadonlySet<string>, b: ReadonlySet<string>) => a.size === b.size && [...a].every(id => b.has(id));

export const keepOnly = (ids: ReadonlySet<string>, kept: ReadonlySet<string>): ReadonlySet<string> => (
	[...ids].every(id => kept.has(id)) ? ids : new Set([...ids].filter(id => kept.has(id)))
);
