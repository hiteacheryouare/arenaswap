export const foldForSearch = (value: string): string =>
	value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

export const foldForNameSearch = (value: string): string =>
	foldForSearch(value).replace(/[.'\u2018\u2019\u02BB\u02BC]/g, '');

const saintAliases = [[/\bsaint\b/, ' st'], [/\bst\b/, ' saint']] as const;

export const nameSearchText = (value: string): string => {
	const folded = foldForNameSearch(value);
	return saintAliases.reduce((text, [pattern, alias]) => (pattern.test(folded) ? `${text}${alias}` : text), folded);
};
