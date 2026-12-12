const storageKey = 'arenaswap.logoSwitchColors';
const crest = 'https://a.espncdn.com/i/teamlogos/ncaa/500/120.png';
const marylandRed = '#CE1126';
const gold = '#F8DB3F';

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
	return import('../src/logoSwitchColor');
};

describe('a stored switch colour carries the calibration that picked it', () => {
	test('trusts a stored switch colour only under the calibration that picked it', async () => {
		const { switchColorCalibration } = await withStoredValue(null);
		const current = await withStoredValue(
			JSON.stringify({
				calibration: switchColorCalibration,
				colors: { [`${crest}|${marylandRed.toLowerCase()}`]: gold, [`${crest}|#c6011f`]: null },
			}),
		);
		expect(current.cachedLogoSwitchColor(crest, marylandRed)).toBe(gold);
		expect(current.cachedLogoSwitchColor(crest, '#C6011F')).toBeNull();

		const foreign = await withStoredValue(
			JSON.stringify({ calibration: '96/200/3/12/0.06/90/15/4', colors: { [`${crest}|${marylandRed.toLowerCase()}`]: gold } }),
		);
		expect(foreign.cachedLogoSwitchColor(crest, marylandRed)).toBeUndefined();

		expect((await withStoredValue(null)).cachedLogoSwitchColor(crest, marylandRed)).toBeUndefined();
		expect((await withStoredValue('not json')).cachedLogoSwitchColor(crest, marylandRed)).toBeUndefined();
		expect((await withStoredValue(JSON.stringify({ calibration: 'x', colors: 'gold' }))).cachedLogoSwitchColor(crest, marylandRed)).toBeUndefined();
	});
});
