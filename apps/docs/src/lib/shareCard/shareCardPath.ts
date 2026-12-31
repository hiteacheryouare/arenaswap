export const shareCardDirectory = 'og/';

export const shareCardSize = { width: 1200, height: 630 };

export const shareCardPath = (base: string, localePrefix: string, path: string) =>
	`${base}${shareCardDirectory}${localePrefix}${path.replace(/\/$/, '')}.jpg`;

export const shareCardTitle = (pageTitle: string) => pageTitle.split(' | ')[0]!;
