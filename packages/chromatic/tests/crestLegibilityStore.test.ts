const storageKey = 'arenaswap.crestLegibility';
const crest = 'https://a.espncdn.com/i/teamlogos/mlb/500/col.png';
const purple = '#260253';

const withStoredValue = async (raw: string | null) => {
	const store = new Map<string, string>();
	if (raw !== null) store.set(storageKey, raw);
	Object.defineProperty(globalThis, 'localStorage', {
		configurable: true,
		value: {
			getItem: (key: string) => store.get(key) ?? null,
			setItem: (key: string, value: string) => { store.set(key, value); },
		},
	});
	jest.resetModules();
	return import('../src/logoTint');
};

describe('a stored verdict carries the calibration that produced it', () => {
	test('trusts a stored verdict only under the calibration that produced it', async () => {
		const { legibilityCalibration } = await withStoredValue(null);
		const { cachedCrestReadsOn } = await withStoredValue(
			JSON.stringify({ calibration: legibilityCalibration, verdicts: { [`${crest}|${purple}`]: false } }),
		);
		expect(cachedCrestReadsOn(crest, purple)).toBe(false);

		const foreign = await withStoredValue(
			JSON.stringify({ calibration: '0.1/4.5/0.6/1.5/0.6/48', verdicts: { [`${crest}|${purple}`]: true } }),
		);
		expect(foreign.cachedCrestReadsOn(crest, purple)).toBeUndefined();

		const legacy = await withStoredValue(JSON.stringify({ [`${crest}|${purple}`]: true }));
		expect(legacy.cachedCrestReadsOn(crest, purple)).toBeUndefined();

		expect((await withStoredValue(null)).cachedCrestReadsOn(crest, purple)).toBeUndefined();
		expect((await withStoredValue('not json')).cachedCrestReadsOn(crest, purple)).toBeUndefined();
	});
});
