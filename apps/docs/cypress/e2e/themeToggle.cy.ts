import { contrast, luminance } from '../colour';

const emulateScheme = (scheme: 'light' | 'dark') => {
	cy.then(() => Cypress.automation('remote:debugger:protocol', {
		command: 'Emulation.setEmulatedMedia',
		params: { features: [{ name: 'prefers-color-scheme', value: scheme }] },
	}));
};

const white = 'rgb(255, 255, 255)';
const darkPage = 'rgb(0, 0, 0)';
const darkCard = 'rgb(13, 13, 13)';

const expectTheme = (theme: 'light' | 'dark') => {
	cy.get('html').should('have.attr', 'data-bs-theme', theme);
	cy.get('body').should('have.css', 'background-color', theme === 'light' ? white : darkPage);
};

describe('the site theme', () => {
	afterEach(() => emulateScheme('dark'));

	it('follows the OS when nothing is stored', () => {
		emulateScheme('light');
		cy.visit('/');
		expectTheme('light');
		cy.get('meta[name="theme-color"]').should('have.attr', 'content', '#ffffff');

		emulateScheme('dark');
		cy.visit('/');
		expectTheme('dark');
	});

	it('steps to the opposite of the OS first, and back to the OS last', () => {
		emulateScheme('dark');
		cy.visit('/');
		cy.get('[data-theme-toggle]').should('have.attr', 'aria-label', 'Theme: Match my system');

		cy.get('[data-theme-toggle]').click();
		expectTheme('light');
		cy.get('[data-theme-toggle]').should('have.attr', 'aria-label', 'Theme: Light');

		cy.get('[data-theme-toggle]').click();
		expectTheme('dark');
		cy.get('[data-theme-toggle]').should('have.attr', 'aria-label', 'Theme: Dark');

		cy.get('[data-theme-toggle]').click();
		expectTheme('dark');
		cy.get('[data-theme-toggle]').should('have.attr', 'aria-label', 'Theme: Match my system');
	});

	it('keeps a stored choice over the OS across a reload, from the first paint', () => {
		emulateScheme('dark');
		cy.visit('/');
		cy.get('[data-theme-toggle]').click();
		expectTheme('light');

		cy.visit('/faq/', {
			onBeforeLoad: win => {
				win.document.addEventListener('readystatechange', () => {
					if (win.document.readyState === 'interactive') win.document.documentElement.dataset.themeAtParse = win.document.documentElement.dataset.bsTheme;
				});
			},
		});
		cy.get('html').should('have.attr', 'data-theme-at-parse', 'light');
		expectTheme('light');
	});

	it('swaps the footer to the black marks and keeps the popup demos dark', () => {
		emulateScheme('light');
		cy.visit('/');
		cy.get('.footer-arenaswap-mark:visible').should('have.length', 1).and('have.attr', 'src').and('include', 'full_logo_black');
		cy.get('.latticeco-mark:visible').should('have.length', 1).and('have.attr', 'src').and('include', 'lattice-rosette-black');

		cy.get('.settings-panel-demo').should('have.css', 'background-color', darkCard);
		cy.get('.browser-popup .popup-section-title').should($title => {
			const [red] = getComputedStyle($title[0]).color.match(/\d+/g)!.map(Number);
			expect(red, 'popup ink stays light').to.be.greaterThan(180);
		});
	});

	it('makes the language menu follow the theme in both directions', () => {
		const menuBackgrounds: Record<string, string> = {};
		(['light', 'dark'] as const).forEach(scheme => {
			emulateScheme(scheme);
			cy.visit('/de/docs/extension/getting-started/');
			expectTheme(scheme);

			cy.get('.lang-switch-trigger').click();
			cy.get('.lang-switch-menu').should('be.visible').then($menu => {
				const menu = getComputedStyle($menu[0]);
				menuBackgrounds[scheme] = menu.backgroundColor;
				expect(contrast(menu.backgroundColor, getComputedStyle($menu[0].ownerDocument.body).color), `${scheme} menu against its ink`).to.be.at.least(4.5);
			});
			cy.get('.lang-switch-menu .menu-item:not(.active)').first().should($item => {
				const menu = getComputedStyle($item.closest('.lang-switch-menu')[0]);
				expect(contrast(menu.backgroundColor, getComputedStyle($item[0]).color), `${scheme} menu item against the menu`).to.be.at.least(4.5);
			});
			cy.get('.lang-switch-menu .menu-item.active').should($item => {
				const style = getComputedStyle($item[0]);
				expect(contrast(style.backgroundColor, style.color), `${scheme} active item against its own fill`).to.be.at.least(4.5);
			});
		});
		cy.then(() => {
			expect(luminance(menuBackgrounds.dark!), 'the dark menu is darker than the light menu').to.be.lessThan(luminance(menuBackgrounds.light!));
		});
	});
});
