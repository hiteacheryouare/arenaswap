import {
	automaticRivalryIdPrefix,
	customRivalryIdPrefix,
	customRivalryLimit,
	customRivalryPairKey,
	normalizeRivalries,
	normalizeRivalryName,
	noRivalrySide,
	starterRivalries,
	starterRivalryMap,
	starterRivalryPairKey,
} from '@arenaswap/core';
import type { CustomRivalry, StoredRivalries } from '@arenaswap/core';

export type customRivalryProblem = 'full' | 'invalid' | 'exists';

export type customRivalryResult =
	| { ok: true; rivalries: StoredRivalries; id: string }
	| { ok: false; problem: customRivalryProblem; id?: string };

export const customRivalryId = (index: number): string => `${customRivalryIdPrefix}${index}`;

const customIndexOf = (id: string): number | undefined => {
	if (!id.startsWith(customRivalryIdPrefix)) return undefined;
	const index = Number(id.slice(customRivalryIdPrefix.length));
	return Number.isInteger(index) && index >= 0 ? index : undefined;
};

const withCustomAt = (rivalries: StoredRivalries, index: number, change: (rivalry: CustomRivalry) => CustomRivalry): StoredRivalries => {
	if (!rivalries.custom[index]) return rivalries;
	return { ...rivalries, custom: rivalries.custom.map((rivalry, at) => (at === index ? change(rivalry) : rivalry)) };
};

const without = <T>(record: Record<string, T>, key: string): Record<string, T> => {
	const { [key]: _removed, ...rest } = record;
	return rest;
};

export const isRivalryOn = (rivalries: StoredRivalries, id: string): boolean => {
	const customIndex = customIndexOf(id);
	if (customIndex !== undefined) return rivalries.custom[customIndex]?.off !== true;
	return !rivalries.off.includes(id);
};

export const withRivalryOn = (rivalries: StoredRivalries, id: string, on: boolean): StoredRivalries => {
	if (isRivalryOn(rivalries, id) === on) return rivalries;
	const customIndex = customIndexOf(id);
	if (customIndex !== undefined) {
		return withCustomAt(rivalries, customIndex, ({ off: _old, ...rivalry }) => (on ? rivalry : { ...rivalry, off: true }));
	}
	if (!starterRivalryMap.has(id) && !id.startsWith(automaticRivalryIdPrefix)) return rivalries;
	return { ...rivalries, off: on ? rivalries.off.filter(offId => offId !== id) : [...rivalries.off, id] };
};

export const withRivalryRenamed = (rivalries: StoredRivalries, id: string, name: string): StoredRivalries => {
	const clean = normalizeRivalryName(name) ?? '';
	const customIndex = customIndexOf(id);
	if (customIndex !== undefined) {
		return withCustomAt(rivalries, customIndex, ({ name: _old, ...rivalry }) => (clean ? { ...rivalry, name: clean } : rivalry));
	}
	if (id.startsWith(automaticRivalryIdPrefix)) {
		return { ...rivalries, names: clean ? { ...rivalries.names, [id]: clean } : without(rivalries.names, id) };
	}
	const starter = starterRivalryMap.get(id);
	if (!starter) return rivalries;
	const names = clean === (starter.name ?? '') ? without(rivalries.names, id) : { ...rivalries.names, [id]: clean };
	return { ...rivalries, names };
};

export const withRivalrySide = (rivalries: StoredRivalries, id: string, team: string | undefined): StoredRivalries => {
	const customIndex = customIndexOf(id);
	if (customIndex !== undefined) {
		return withCustomAt(rivalries, customIndex, ({ side: _old, ...rivalry }) => (
			team !== undefined && (team === noRivalrySide || rivalry.teams.includes(team)) ? { ...rivalry, side: team } : rivalry
		));
	}
	const starter = starterRivalryMap.get(id);
	if (!starter) return rivalries;
	const sides = team !== undefined && (team === noRivalrySide || starter.teams.includes(team)) ? { ...rivalries.sides, [id]: team } : without(rivalries.sides, id);
	return { ...rivalries, sides };
};

export const rivalryIdForPair = (rivalries: StoredRivalries, pair: string): string | undefined => {
	const customIndex = rivalries.custom.findIndex(rivalry => customRivalryPairKey(rivalry) === pair);
	if (customIndex >= 0) return customRivalryId(customIndex);
	return starterRivalries.find(starter => starterRivalryPairKey(starter) === pair)?.id;
};

export const withCustomRivalryAdded = (rivalries: StoredRivalries, rivalry: CustomRivalry): customRivalryResult => {
	const [added] = normalizeRivalries({ custom: [rivalry] }).custom;
	if (!added) return { ok: false, problem: 'invalid' };
	const existing = rivalryIdForPair(rivalries, customRivalryPairKey(added));
	if (existing) return { ok: false, problem: 'exists', id: existing };
	if (rivalries.custom.length >= customRivalryLimit) return { ok: false, problem: 'full' };
	return { ok: true, rivalries: { ...rivalries, custom: [...rivalries.custom, added] }, id: customRivalryId(rivalries.custom.length) };
};

export const withCustomRivalryRemoved = (rivalries: StoredRivalries, id: string): StoredRivalries => {
	const customIndex = customIndexOf(id);
	if (customIndex === undefined || !rivalries.custom[customIndex]) return rivalries;
	return { ...rivalries, custom: rivalries.custom.filter((_rivalry, at) => at !== customIndex) };
};
