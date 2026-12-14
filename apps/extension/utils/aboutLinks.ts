import { shippedLocale } from './displayLocale';

const websiteRoot = 'https://hiteacheryouare.github.io/arenaswap/';

export const githubUrl = 'https://github.com/hiteacheryouare/arenaswap';

export const latticeUrl = 'https://latticeandcompany.github.io';

export const websitePage = (uiLanguage: string, path = ''): string => {
	const locale = shippedLocale(uiLanguage);
	return `${websiteRoot}${locale === 'en' ? '' : `${locale}/`}${path}`;
};
