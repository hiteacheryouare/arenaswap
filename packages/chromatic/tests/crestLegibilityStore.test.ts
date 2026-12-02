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
	test('serves a verdict stored under the calibration in force', async () => {
		const { legibilityCalibration } = await withStoredValue(null);
		const { cachedCrestReadsOn } = await withStoredValue(
			JSON.stringify({ calibration: legibilityCalibration, verdicts: { [`${crest}|${purple}`]: false } }),
		);
		expect(cachedCrestReadsOn(crest, purple)).toBe(false);
	});

	test('discards one stored under any other', async () => {
		const { cachedCrestReadsOn } = await withStoredValue(
			JSON.stringify({ calibration: '0.1/4.5/0.6/1.5/0.6/48', verdicts: { [`${crest}|${purple}`]: true } }),
		);
		expect(cachedCrestReadsOn(crest, purple)).toBeUndefined();
	});

	test('discards a store written before the calibration existed', async () => {
		const { cachedCrestReadsOn } = await withStoredValue(JSON.stringify({ [`${crest}|${purple}`]: true }));
		expect(cachedCrestReadsOn(crest, purple)).toBeUndefined();
	});

	test('survives an empty store and a store full of nonsense', async () => {
		expect((await withStoredValue(null)).cachedCrestReadsOn(crest, purple)).toBeUndefined();
		expect((await withStoredValue('not json')).cachedCrestReadsOn(crest, purple)).toBeUndefined();
	});

	test('is every threshold the verdict depends on', async () => {
		const { legibilityCalibration } = await withStoredValue(null);
		expect(legibilityCalibration).toBe('0.04/4.5/0.35/1.3/0.57/0.9/48/128');
	});
});
