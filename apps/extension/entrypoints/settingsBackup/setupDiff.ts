export interface diffedItem<T> {
	item: T;
	key: string;
	removed: boolean;
}

export interface setupDiff<T> {
	items: diffedItem<T>[];
	added: number;
	removed: number;
}

export const diffList = <T>(next: readonly T[], now: readonly T[] | undefined, keyOf: (item: T) => string): setupDiff<T> => {
	if (!now) return { items: next.map(item => ({ item, key: keyOf(item), removed: false })), added: 0, removed: 0 };
	const nowKeys = new Set(now.map(keyOf));
	const nextKeys = new Set(next.map(keyOf));
	const lost = now.filter(item => !nextKeys.has(keyOf(item)));
	return {
		items: [...next.map(item => ({ item, key: keyOf(item), removed: false })), ...lost.map(item => ({ item, key: keyOf(item), removed: true }))],
		added: next.filter(item => !nowKeys.has(keyOf(item))).length,
		removed: lost.length,
	};
};
