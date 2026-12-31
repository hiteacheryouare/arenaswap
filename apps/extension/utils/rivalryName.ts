import { starterRivalryMap } from '@arenaswap/core';

type translate = (key: string) => string;

export const starterRivalryNameKey = (id: string): string => `rivalryNames.${id}`;

export const defaultStarterName = (id: string, t: translate): string | undefined => (
	starterRivalryMap.get(id)?.name ? t(starterRivalryNameKey(id)) : undefined
);

export const shownRivalryName = (id: unknown, name: unknown, t: translate): string | undefined => {
	const starter = typeof id === 'string' ? starterRivalryMap.get(id) : undefined;
	if (starter?.name && name === starter.name) return t(starterRivalryNameKey(starter.id));
	return typeof name === 'string' && name ? name : undefined;
};
