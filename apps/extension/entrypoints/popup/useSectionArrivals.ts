import { useState } from 'react';

const noArrivals: ReadonlySet<string> = new Set();

const useSectionArrivals = (presentKeys: readonly string[], ready: boolean) => {
	const signature = ready ? presentKeys.join(' ') : null;
	const [seen, setSeen] = useState<string | null>(null);
	const [arriving, setArriving] = useState(noArrivals);
	if (signature !== seen) {
		setSeen(signature);
		const before = seen === null ? null : new Set(seen.split(' '));
		const stillArriving = [...arriving].filter(key => presentKeys.includes(key));
		const arrived = before && signature !== null ? presentKeys.filter(key => !before.has(key)) : [];
		setArriving(new Set([...stillArriving, ...arrived]));
	}

	const settle = (key: string) => setArriving(current => {
		if (!current.has(key)) return current;
		const next = new Set(current);
		next.delete(key);
		return next;
	});

	return { arriving, settle };
};

export default useSectionArrivals;
