import { browser } from 'wxt/browser';

const shippedLocales = ['de', 'en', 'es', 'fil', 'fr', 'it', 'ja', 'ko', 'pt-BR', 'pt-PT', 'zh-CN', 'zh-TW'];

// Quirk: The browser shows our strings from the folder that matches its UI language exactly, then from
// the bare language, then from English.
const findShippedLocale = (uiLanguage: string): string | undefined => {
	const lowered = uiLanguage.toLowerCase();
	const language = lowered.split('-')[0];
	return shippedLocales.find(locale => locale.toLowerCase() === lowered) ?? shippedLocales.find(locale => locale === language);
};

export const resolveDisplayLocale = (uiLanguage: string): string => (findShippedLocale(uiLanguage) ? uiLanguage : 'en');

export const shippedLocale = (uiLanguage: string): string => findShippedLocale(uiLanguage) ?? 'en';

export const displayLocale = (): string => resolveDisplayLocale(browser.i18n.getUILanguage());
