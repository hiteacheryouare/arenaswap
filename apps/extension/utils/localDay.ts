import type { Game } from '@arenaswap/core/types';

export const isSameLocalDay = (ms: number, other: number): boolean => {
	const a = new Date(ms);
	const b = new Date(other);
	return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
};

export const isLiveOrLaterToday = (game: Game, now: number): boolean => {
	if (game.status === 'in') return true;
	if (game.status !== 'pre' || !game.startTime) return false;
	return isSameLocalDay(Date.parse(game.startTime), now);
};
