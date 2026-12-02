import { browser } from 'wxt/browser';

const shippedLocales = ['de', 'en', 'es', 'fil', 'fr', 'it', 'ja', 'ko', 'pt-BR', 'pt-PT', 'zh-CN', 'zh-TW'];

// Quirk: The browser shows our strings from the folder that matches its UI language exactly, then from
// the bare language, then from English.
export const resolveDisplayLocale = (uiLanguage: string): string => {
	const lowered = uiLanguage.toLowerCase();
	const language = lowered.split('-')[0];
	const shipped = shippedLocales.some(locale => locale.toLowerCase() === lowered || locale === language);
	return shipped ? uiLanguage : 'en';
};

export const displayLocale = (): string => resolveDisplayLocale(browser.i18n.getUILanguage());
