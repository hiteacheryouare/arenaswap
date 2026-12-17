import { contrastRatio } from '../../support/contrast';
import { liveState, onboardedPrefs, openTabs } from '../../support/fixtures';

const keyCodes = { Enter: 13, ArrowDown: 40 } as const;
const press = (key: keyof typeof keyCodes) => {
	const base = { key, code: key, windowsVirtualKeyCode: keyCodes[key], nativeVirtualKeyCode: keyCodes[key] };
	const text = key === 'Enter' ? { text: '\r' } : {};
	const dispatch = (params: object) => Cypress.automation('remote:debugger:protocol', { command: 'Input.dispatchKeyEvent', params });
	return cy.then(() => dispatch({ type: text.text ? 'keyDown' : 'rawKeyDown', ...base, ...text }).then(() => dispatch({ type: 'keyUp', ...base })));
};
const onboarded = (theme: 'system' | 'light' = 'system') => ({ state: liveState(), tabs: openTabs, local: { onboardingCompleted: true }, sync: { prefs: onboardedPrefs({ theme }) } });
const focusedElement = () => cy.focused().should('exist');

describe('keyboard focus follows the popup views', () => {
	beforeEach(() => {
		cy.openPopup(onboarded());
		cy.get('.game-card').should('exist');
	});

	it('moves focus into Settings and back onto the Settings button', () => {
		cy.get('button.popup-settings-button[aria-label="Settings"]').focus();
		press('Enter');
		cy.get('.settings-index-row').should('exist');
		focusedElement().should('have.class', 'setup-header');

		press('Enter');
		cy.get('.game-card').should('exist');
		focusedElement().should('have.attr', 'aria-label', 'Settings');
	});

	it('moves focus into a game detail and back onto that game card', () => {
		cy.get('.game-card-details-button').eq(1).then($button => {
			const gameId = $button.attr('data-game-id')!;
			cy.wrap($button).focus();
			press('Enter');
			cy.get('.game-detail-shell').should('exist');
			focusedElement().should('have.class', 'game-detail-back-button');
			press('Enter');
			cy.get('.game-detail-shell').should('not.exist');
			focusedElement().should('have.attr', 'data-game-id', gameId);
		});
	});

	it('keeps focus on a card picker after a tab is chosen for the game', () => {
		cy.get('.game-card-tab-assign .form-control-caret').first().focus();
		press('Enter');
		cy.get('.menu.show').should('exist');
		press('ArrowDown');
		press('ArrowDown');
		press('Enter');
		focusedElement().should('have.class', 'form-control-caret');
	});

	it('draws the themed focus ring on the settings back header and the signature heart', () => {
		cy.get('button.popup-settings-button[aria-label="Settings"]').focus();
		press('Enter');
		focusedElement().should('have.class', 'setup-header').and('have.css', 'outline-style', 'solid').and('have.css', 'outline-width', '2px');
		press('Enter');
		cy.get('.popup-signature-heart').focus().should('have.css', 'outline-style', 'solid');
	});
});

describe('screen reader names and values', () => {
	beforeEach(() => cy.openPopup(onboarded()));

	it('names each card picker after its game once', () => {
		cy.get('.game-card').should('exist');
		cy.get('.game-card').each($card => {
			const matchup = $card.attr('aria-label')!;
			const picker = $card.find('.game-card-tab-assign .form-control-caret')[0]!;
			const name = picker.getAttribute('aria-labelledby')!.split(' ').map(id => picker.ownerDocument.getElementById(id)!.textContent).join(' ');
			expect(name).to.equal(`${matchup} Assign a tab`);
		});
	});

	it('speaks the sensitivity level, not just its position', () => {
		cy.get('button.popup-settings-button[aria-label="Settings"]').click();
		cy.get('#settingsGroup-switching').click();
		cy.get('#sensitivity-range').should('have.attr', 'aria-valuetext').and('match', /Balanced/);
	});
});

describe('Skip tour in the light theme', () => {
	it('stays readable over the dark PowerScore film', () => {
		cy.openPopup(onboarded('light'));
		cy.get('.game-card').should('exist');
		cy.get('button[aria-label="Tour"]').click();
		cy.contains('button', 'Next').click();
		cy.contains('Step 2 of 9').should('exist');
		cy.get('.walkthrough-skip').should($skip => {
			const film = $skip[0]!.ownerDocument.querySelector('.walkthrough-film')!;
			expect(contrastRatio(getComputedStyle($skip[0]!).color, getComputedStyle(film).backgroundColor)).to.be.at.least(4.5);
		});
	});
});
