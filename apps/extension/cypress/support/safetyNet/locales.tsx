import type { ReactNode } from 'react';
import { LocaleContext, TranslationContext } from '@arenaswap/ui/src/components/i18nContext';
import { i18n, setStubLocale } from '#i18n';
import { resetSharedModules } from './freshWorld';
import de from '../../../locales/de.json';
import en from '../../../locales/en.json';
import es from '../../../locales/es.json';
import fil from '../../../locales/fil.json';
import fr from '../../../locales/fr.json';
import itLocale from '../../../locales/it.json';
import ja from '../../../locales/ja.json';
import ko from '../../../locales/ko.json';
import ptBR from '../../../locales/pt_BR.json';
import ptPT from '../../../locales/pt_PT.json';
import zhCN from '../../../locales/zh_CN.json';
import zhTW from '../../../locales/zh_TW.json';

export interface shippedLocale {
	folder: string;
	tag: string;
	messages: typeof en;
}

export const shippedLocales: readonly shippedLocale[] = [
	{ folder: 'de', tag: 'de', messages: de },
	{ folder: 'en', tag: 'en', messages: en },
	{ folder: 'es', tag: 'es', messages: es },
	{ folder: 'fil', tag: 'fil', messages: fil },
	{ folder: 'fr', tag: 'fr', messages: fr },
	{ folder: 'it', tag: 'it', messages: itLocale },
	{ folder: 'ja', tag: 'ja', messages: ja },
	{ folder: 'ko', tag: 'ko', messages: ko },
	{ folder: 'pt_BR', tag: 'pt-BR', messages: ptBR },
	{ folder: 'pt_PT', tag: 'pt-PT', messages: ptPT },
	{ folder: 'zh_CN', tag: 'zh-CN', messages: zhCN },
	{ folder: 'zh_TW', tag: 'zh-TW', messages: zhTW },
];

export const english = shippedLocales.find(locale => locale.folder === 'en')!;

interface localeSweep {
	folder: string;
	misfits: string[];
}

let sweep: localeSweep | null = null;

export const activeLocaleSweep = () => sweep;

beforeEach(() => {
	sweep = null;
	setStubLocale();
	document.documentElement.lang = english.tag;
});

export const withLocale = (locale: shippedLocale, node: ReactNode) => {
	setStubLocale(locale.messages);
	document.documentElement.lang = locale.tag;
	return (
		<LocaleContext.Provider value={locale.tag}>
			<TranslationContext.Provider value={i18n.t}>
				{node}
			</TranslationContext.Provider>
		</LocaleContext.Provider>
	);
};

export const inEveryLocale = (title: string, body: (locale: shippedLocale) => void) => {
	it(`${title} (every locale)`, () => {
		const misfits: string[] = [];
		cy.on('fail', error => {
			if (sweep) error.message = `[${sweep.folder}] ${error.message}`;
			sweep = null;
			throw error;
		});
		for (const locale of shippedLocales) {
			cy.then(() => {
				resetSharedModules();
				sweep = { folder: locale.folder, misfits };
				body(locale);
			});
		}
		cy.then(() => {
			sweep = null;
			expect(misfits, `everything stays inside its surface in every locale:\n${misfits.join('\n')}`).to.deep.equal([]);
		});
	});
};
