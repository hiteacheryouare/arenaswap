import { browser } from 'wxt/browser';

export const uiLanguage = (): string | undefined => {
	try {
		return browser.i18n.getUILanguage();
	} catch {
		return undefined;
	}
};
