import { defaultStarterName, shownRivalryName, starterRivalryNameKey } from '../utils/rivalryName';

const translate = (key: string): string => `translated ${key}`;

describe('starterRivalryNameKey', () => {
	test('names the translation key for a starter', () => {
		expect(starterRivalryNameKey('ironBowl')).toBe('rivalryNames.ironBowl');
	});
});

describe('defaultStarterName', () => {
	test('translates the name of a named starter', () => {
		expect(defaultStarterName('ironBowl', translate)).toBe('translated rivalryNames.ironBowl');
	});

	test('is undefined for a starter with no name and for an unknown id', () => {
		expect(defaultStarterName('uclaUsc', translate)).toBeUndefined();
		expect(defaultStarterName('madeUp', translate)).toBeUndefined();
	});
});

describe('shownRivalryName', () => {
	test('shows the translated name while the stored name is still the default', () => {
		expect(shownRivalryName('ironBowl', 'Iron Bowl', translate)).toBe('translated rivalryNames.ironBowl');
	});

	test('lets a custom name win over the default', () => {
		expect(shownRivalryName('ironBowl', 'Bama Week', translate)).toBe('Bama Week');
		expect(shownRivalryName('uclaUsc', 'Bruins and Trojans', translate)).toBe('Bruins and Trojans');
	});

	test('is undefined for a blank or non-string name', () => {
		expect(shownRivalryName('ironBowl', '', translate)).toBeUndefined();
		expect(shownRivalryName('ironBowl', 42, translate)).toBeUndefined();
		expect(shownRivalryName('ironBowl', null, translate)).toBeUndefined();
		expect(shownRivalryName('uclaUsc', undefined, translate)).toBeUndefined();
	});

	test('falls back to the stored name when the id is not a starter', () => {
		expect(shownRivalryName('madeUp', 'Old Grudge', translate)).toBe('Old Grudge');
		expect(shownRivalryName(42, 'Iron Bowl', translate)).toBe('Iron Bowl');
		expect(shownRivalryName(undefined, undefined, translate)).toBeUndefined();
	});
});
