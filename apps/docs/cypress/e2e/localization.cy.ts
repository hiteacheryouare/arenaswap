const locales = ['de', 'es', 'fil', 'fr', 'it', 'ja', 'ko', 'pt-BR', 'pt-PT', 'zh-CN', 'zh-TW'];
const everyLocale = ['', ...locales.map(locale => `${locale}/`)];

const navWidths = [1200, 1280];

const readRow = () =>
	cy.get('.nav-row').then($row => ({
		row: $row[0].getBoundingClientRect(),
		logo: $row.find('.nav-logo')[0].getBoundingClientRect(),
		links: $row.find('.nav-desktop-links')[0].getBoundingClientRect(),
		end: $row.find('.nav-end')[0].getBoundingClientRect(),
	}));

describe('the navigation fits every language', () => {
	everyLocale.forEach(locale => {
		it(`does not collide at 1200 or 1280, and the install button holds its label: /${locale}`, () => {
			navWidths.forEach(width => {
				cy.viewport(width, 900);
				cy.visit(`/${locale}`);
				cy.get('.nav-desktop-links a').should('be.visible');

				readRow().then(({ row, logo, links, end }) => {
					expect(logo.right, `logo clear of the links at ${width}`).to.be.lessThan(links.left + 1);
					expect(links.right, `links clear of the call to action at ${width}`).to.be.lessThan(end.left + 1);
					expect(end.right, `nothing past the right edge at ${width}`).to.be.lessThan(row.right + 1);
				});

				cy.get('.nav-desktop-links a').each($link => {
					const style = window.getComputedStyle($link[0]);
					const lineHeight = Number.parseFloat(style.lineHeight) || Number.parseFloat(style.fontSize) * 1.5;
					expect($link[0].getBoundingClientRect().height, 'link stayed on one line')
						.to.be.lessThan(lineHeight + 14);
				});

				if (width === 1280) {
					cy.get('.hero-actions [data-install-cta]').then($cta => {
						expect($cta[0].getBoundingClientRect().height, 'call to action stayed one line')
							.to.be.lessThan(60);
					});
				}
			});
		});
	});
});

describe('a visit stays in the language it started in', () => {
	locales.forEach(locale => {
		it(`survives the documentation in ${locale}`, () => {
			cy.viewport(1280, 900);
			cy.visit(`/${locale}/`);

			cy.get('.nav-desktop-links a').each($link => {
				expect($link[0].getAttribute('href'), 'navigation link keeps the locale')
					.to.match(new RegExp(`^/arenaswap/${locale}/`));
			});

			cy.get(`.nav-desktop-links a[href="/arenaswap/${locale}/docs/"]`).click();
			cy.location('pathname').should('eq', `/arenaswap/${locale}/docs/`);
			cy.get('html').should('have.attr', 'lang', locale);
			cy.get('.untranslated-notice').should('not.exist');

			cy.get('.docs-hub-list a').first().click();
			cy.location('pathname').should('match', new RegExp(`^/arenaswap/${locale}/docs/`));

			cy.get('.docs-nav a').eq(3).click();
			cy.location('pathname').should('match', new RegExp(`^/arenaswap/${locale}/docs/`));
			cy.get('html').should('have.attr', 'lang', locale);
			cy.get('.untranslated-notice').should('not.exist');
			cy.get('article.prose').should('not.have.attr', 'lang');

			cy.get('footer .footer-links a').each($link => {
				const href = $link[0].getAttribute('href') ?? '';
				if (href.startsWith('/arenaswap/')) {
					expect(href, 'footer link keeps the locale').to.match(new RegExp(`^/arenaswap/${locale}/`));
				}
			});
		});
	});

	it('declares its canonical and all twelve alternates on translated pages', () => {
		const pages: { path: string; canonical: string; article: boolean }[] = [
			{ path: '/de/docs/extension/getting-started/', canonical: 'https://hiteacheryouare.github.io/arenaswap/de/docs/extension/getting-started/', article: true },
			{ path: '/de/faq/', canonical: 'https://hiteacheryouare.github.io/arenaswap/de/faq/', article: false },
		];
		pages.forEach(({ path, canonical, article }) => {
			cy.request(path).its('body').then((html: string) => {
				const alternates = [...html.matchAll(/<link rel="alternate" hreflang="([a-zA-Z-]+)"/g)].map(match => match[1]);
				expect(alternates, `${path} alternates`).to.have.members([...locales, 'en', 'x-default']);
				expect(html, `${path} canonical`).to.contain(`<link rel="canonical" href="${canonical}"`);
				if (article) expect(html, `${path} language`).to.contain('"inLanguage":"de"');
			});
		});
	});
});

describe('the language switcher', () => {
	it('lists twelve languages and marks the current one', () => {
		cy.visit('/');
		cy.get('.lang-switch-trigger').click();
		cy.get('.lang-switch-menu').should('be.visible');
		cy.get('.lang-switch-menu .menu-item').should('have.length', 12);
		cy.get('.lang-switch-menu .menu-item.active').should('contain.text', 'English');
		cy.get('.lang-switch-menu').then($menu => {
			const rect = $menu[0].getBoundingClientRect();
			expect(rect.right, 'menu inside the viewport').to.be.lessThan(1281);
			expect(rect.bottom, 'menu inside the viewport').to.be.lessThan(901);
		});
	});

	it('keeps your place when you change language', () => {
		cy.visit('/legal/privacy/');
		cy.get('.lang-switch-trigger').click();
		cy.get('.lang-switch-menu .menu-item').eq(1).click();
		cy.location('pathname').should('eq', '/arenaswap/de/legal/privacy/');
		cy.get('html').should('have.attr', 'lang', 'de');

		cy.visit('/docs/extension/getting-started/');
		cy.get('html').should('have.attr', 'lang', 'en');
		cy.get('.untranslated-notice').should('not.exist');
		cy.get('.lang-switch-note').should('not.exist');
		cy.get('.lang-switch-trigger').click();
		cy.get('.lang-switch-menu .menu-item').eq(1).click();
		cy.location('pathname').should('eq', '/arenaswap/de/docs/extension/getting-started/');
	});

	it('sends the 404 to each locale home, and says why', () => {
		cy.visit('/404.html');
		cy.get('.lang-switch-trigger').click();
		cy.get('.lang-switch-menu .lang-switch-note').should('be.visible');
		cy.get('.lang-switch-menu .menu-item').eq(1).should('have.attr', 'href', '/arenaswap/de/');
	});

	it('is a plain list in the drawer, where a nested dropdown would open twice', () => {
		cy.viewport(390, 844);
		cy.visit('/');
		cy.get('.lang-switch').should('not.be.visible');
		cy.get('#nav-toggle').click();
		cy.get('.lang-switch-list a').should('have.length', 12);
		cy.get('.lang-switch-list').then($list => {
			expect($list[0].getBoundingClientRect().right, 'inside the viewport').to.be.lessThan(391);
		});
	});
});

describe('the translated documentation', () => {
	it('keeps the English anchors on translated headings', () => {
		locales.forEach(locale => {
			cy.request(`/${locale}/docs/powerscore/signals/`).its('body').then((html: string) => {
				expect(html, locale).to.contain('id="closeness"');
				expect(html, locale).to.contain('id="why-the-ceilings-add-up-to-more-than-the-total"');
			});
		});
	});

	it('translates the release notes', () => {
		cy.visit('/de/releases/2.2.0/');
		cy.get('.untranslated-notice').should('not.exist');
		cy.get('.release-title').should('not.have.attr', 'lang');
	});
});
