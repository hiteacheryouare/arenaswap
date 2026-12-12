import { nextTemperatureUnit } from '../utils/temperatureUnitCycle';

describe('nextTemperatureUnit', () => {
	test('is a two-state toggle until Rømer has been found, and never strands a locked user on it', () => {
		expect(nextTemperatureUnit('F', false)).toBe('C');
		expect(nextTemperatureUnit('C', false)).toBe('F');
		expect(nextTemperatureUnit('Ro', false)).toBe('F');
	});

	test('adds Rømer as a third stop once unlocked', () => {
		expect(nextTemperatureUnit('F', true)).toBe('C');
		expect(nextTemperatureUnit('C', true)).toBe('Ro');
		expect(nextTemperatureUnit('Ro', true)).toBe('F');
	});
});
