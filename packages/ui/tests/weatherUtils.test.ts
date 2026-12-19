import { conditionIcon, formatTemperature } from '../src/components/weatherUtils';

describe('conditionIcon', () => {
	// Quirk: The feed's "w/" phrasing contains a slash, so splitting on it alone left "mostly cloudy w".
	test('reads the icon off the label, ignoring case and whitespace, taking the primary condition of a compound label and the precipitation of a "w/" label', () => {
		expect(conditionIcon('Sunny')).toBe('bi-sun');
		expect(conditionIcon('Heavy Rain')).toBe('bi-cloud-rain-heavy');
		expect(conditionIcon('  CLOUDY  ')).toBe('bi-clouds');
		expect(conditionIcon('Partly Cloudy/Windy')).toBe('bi-cloud-sun');
		expect(conditionIcon('Thunderstorms/Wind')).toBe('bi-cloud-lightning-rain');
		expect(conditionIcon('Mostly cloudy w/ t-storms')).toBe('bi-cloud-lightning-rain');
		expect(conditionIcon('Mostly cloudy w/ showers')).toBe('bi-cloud-drizzle');
		expect(conditionIcon('Partly sunny w/ flurries')).toBe('bi-cloud-snow');
	});

	test('falls back to a generic cloud, prefers the AccuWeather code, draws a moon for night codes and reads the label for an unassigned code', () => {
		expect(conditionIcon('Volcanic Ash')).toBe('bi-cloud');
		expect(conditionIcon('')).toBe('bi-cloud');
		expect(conditionIcon('Thunderstorms', 15)).toBe('bi-cloud-lightning-rain');
		expect(conditionIcon('Some new phrasing', 26)).toBe('bi-cloud-sleet');
		expect(conditionIcon('Clear', 33)).toBe('bi-moon-stars');
		expect(conditionIcon('Intermittent clouds', 36)).toBe('bi-cloud-moon');
		expect(conditionIcon('Intermittent clouds', 4)).toBe('bi-cloud-sun');
		expect(conditionIcon('Rain', 9)).toBe('bi-cloud-rain');
	});
});

describe('formatTemperature', () => {
	test('renders Fahrenheit unchanged, converts to Celsius rounded, and handles sub-freezing in both units', () => {
		expect(formatTemperature(62, 'F')).toBe('62°F');
		expect(formatTemperature(32, 'C')).toBe('0°C');
		expect(formatTemperature(212, 'C')).toBe('100°C');
		expect(formatTemperature(62, 'C')).toBe('17°C');
		expect(formatTemperature(-4, 'F')).toBe('-4°F');
		expect(formatTemperature(-4, 'C')).toBe('-20°C');
	});

	test('converts to Rømer at its reference points, keeps one decimal but no trailing zero, and takes sub-brine negative', () => {
		expect(formatTemperature(32, 'Ro')).toBe('7.5°Rø');
		expect(formatTemperature(212, 'Ro')).toBe('60°Rø');
		expect(formatTemperature(62, 'Ro')).toBe('16.3°Rø');
		expect(formatTemperature(85, 'Ro')).toBe('23°Rø');
		expect(formatTemperature(-4, 'Ro')).toBe('-3°Rø');
	});
});
