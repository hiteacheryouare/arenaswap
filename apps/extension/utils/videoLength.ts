const sameLengthSeconds = 2;

export const isSameLength = (a: number | null, b: number | null): boolean => (
	a !== null && b !== null && Math.abs(a - b) <= sameLengthSeconds
);
