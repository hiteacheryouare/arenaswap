import { pressEscape } from '../keyboard';

// Quirk: Bootstrap ignores a close while the drawer is still opening, as a person never could, so the
// tests that close it wait for the open to finish first.
const openFully = () => {
	cy.get('#nav-drawer').then(([drawer]) => {
		drawer.removeAttribute('data-test-shown');
		drawer.addEventListener('shown.bs.drawer', () => drawer.setAttribute('data-test-shown', ''), { once: true });
	});
	cy.get('#nav-toggle').click();
	cy.get('#nav-drawer').should('have.attr', 'data-test-shown');
};

describe('the phone menu', () => {
	beforeEach(() => {
		cy.viewport(390, 844);
		cy.visit('/');
	});

	it('opens under the bar, closes from the X in the bar, and hands focus back on Escape', () => {
		cy.get('#nav-toggle').click();
		cy.get('#nav-toggle').should('have.attr', 'aria-expanded', 'true');
		cy.get('#nav-drawer').should('have.attr', 'open');
		cy.get('#site-header').then(([header]) => {
			const barBottom = header.getBoundingClientRect().bottom;
			cy.get('#nav-drawer').should(([drawer]) => {
				expect(drawer.matches(':modal')).to.equal(true);
				expect(drawer.getBoundingClientRect().top, 'drawer hangs from the bottom of the bar').to.equal(barBottom);
			});
		});
		cy.get('#nav-drawer a').first().should('be.visible');

		cy.get('#nav-toggle').then(([toggle]) => {
			const box = toggle.getBoundingClientRect();
			cy.get('body').click(box.left + box.width / 2, box.top + box.height / 2);
		});
		cy.get('#nav-drawer').should('not.have.attr', 'open');
		cy.get('#nav-toggle').should('have.attr', 'aria-expanded', 'false');

		openFully();
		// Quirk: Chrome sends the key to whichever frame has focus, and that starts out as Cypress's own.
		cy.window().then(win => win.focus());
		cy.get('#nav-drawer a').first().focus();
		pressEscape();
		cy.get('#nav-drawer').should('not.have.attr', 'open');
		cy.get('#nav-toggle').should('have.attr', 'aria-expanded', 'false').and('have.focus');
	});
});
