import { foldForNameSearch, foldForSearch, nameSearchText } from '../utils/searchText';

describe('foldForSearch', () => {
	test('strips accents, lowercases and trims', () => {
		expect(foldForSearch('São Paulo')).toBe('sao paulo');
		expect(foldForSearch('  Atlético Madrid ')).toBe('atletico madrid');
		expect(foldForSearch('Montréal')).toBe('montreal');
	});

	test('keeps periods and straight or curly apostrophes', () => {
		expect(foldForSearch("St. John's")).toBe("st. john's");
		expect(foldForSearch('Saint Mary’s')).toBe('saint mary’s');
		expect(foldForSearch('Hawai‘i')).toBe('hawai‘i');
	});

	test('drops the ʻokina along with the accents', () => {
		expect(foldForSearch('Hawaiʻi')).toBe('hawaii');
	});
});

describe('foldForNameSearch', () => {
	test('drops periods and every apostrophe spelling', () => {
		expect(foldForNameSearch("St. John's")).toBe('st johns');
		expect(foldForNameSearch('Saint Mary’s')).toBe('saint marys');
		expect(foldForNameSearch('Hawai‘i Rainbow Warriors')).toBe('hawaii rainbow warriors');
		expect(foldForNameSearch('Hawaiʻi Rainbow Warriors')).toBe('hawaii rainbow warriors');
		expect(foldForNameSearch('Hawaiʼi Rainbow Warriors')).toBe('hawaii rainbow warriors');
	});
});

describe('nameSearchText', () => {
	test('adds the Saint alias to an abbreviated name, and the abbreviation to a spelled-out one', () => {
		expect(nameSearchText("St. John's")).toBe('st johns saint');
		expect(nameSearchText('Saint Johns')).toBe('saint johns st');
	});

	test('lets "St. John\'s" and "Saint Johns" find each other word by word', () => {
		const abbreviated = nameSearchText("St. John's");
		const spelledOut = nameSearchText('Saint Johns');
		expect(foldForNameSearch('Saint Johns').split(' ').every(word => abbreviated.includes(word))).toBe(true);
		expect(foldForNameSearch("St. John's").split(' ').every(word => spelledOut.includes(word))).toBe(true);
	});

	test('adds no alias when neither spelling is present as a word', () => {
		expect(nameSearchText('Boston Celtics')).toBe('boston celtics');
		expect(nameSearchText('Austin')).toBe('austin');
	});
});
