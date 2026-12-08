import WalkthroughStepSettings from '../../../entrypoints/popup/components/walkthrough/walkthroughStepSettings';
import WalkthroughView from '../../../entrypoints/popup/components/walkthrough/walkthroughView';
import en from '../../../locales/en.json';

const sensitivity = 'input#sensitivity-range';
const cooldown = 'input#cooldown-range';

describe('walkthroughStepSettings practice controls', () => {
	beforeEach(() => {
		cy.mount(<WalkthroughStepSettings onNext={() => {}} onBack={() => {}} leagues={['nba', 'nfl', 'epl']} />);
	});

	it('uses the real sensitivity slider and announces nothing it does not show', () => {
		cy.get(sensitivity).should('have.value', '4');
		cy.contains('.setting-value-label', en.sensitivity.level.l4).should('exist');
		cy.get(sensitivity).setInputValue(5);
		cy.contains('.setting-value-label', en.sensitivity.level.l5).should('exist');
	});

	it('uses the real cooldown slider and moves its label with the thumb', () => {
		cy.get(cooldown).invoke('attr', 'aria-valuetext').then(before => {
			cy.get(cooldown).setInputValue(6);
			cy.get(cooldown).invoke('attr', 'aria-valuetext').should('not.equal', before);
		});
	});

	it('shows the real league rows with logos, switched on', () => {
		cy.get('.league-toggle-row').should('have.length', 3);
		cy.get('.league-toggle-row .league-toggle-logo').should('have.length', 3);
		cy.get('.league-toggle-row input[type="checkbox"]').each($box => expect($box).to.have.prop('checked', true));
	});

	it('flips a league off and back on', () => {
		cy.get('#wt-league-nba').uncheck({ force: true }).should('not.be.checked');
		cy.get('#wt-league-nfl').should('be.checked');
		cy.get('#wt-league-nba').check({ force: true }).should('be.checked');
	});

	it('stars a team through the real favorite row', () => {
		cy.get('.team-pick-row').should('have.length', 2);
		cy.get('.team-pick-star').first().should('have.attr', 'data-selected', 'false');
		cy.get('.team-pick-row').first().click();
		cy.get('.team-pick-star').first().should('have.attr', 'data-selected', 'true');
		cy.get('.team-pick-row').first().click();
		cy.get('.team-pick-star').first().should('have.attr', 'data-selected', 'false');
	});
});

describe('walkthroughStepSettings toys', () => {
	it('forgets every change when the reader leaves the step and comes back', () => {
		cy.mount(<WalkthroughView onComplete={() => {}} />);
		const primary = 'button.btn-solid.theme-primary';
		const advance = (clicks = 0): void => {
			cy.get('body').then($body => {
				if ($body.find('[data-step-title]').text() === en.stepSettings.title) return;
				expect(clicks).to.be.lessThan(40);
				cy.get(primary).last().click({ force: true });
				advance(clicks + 1);
			});
		};
		advance();
		cy.get(sensitivity).setInputValue(6);
		cy.get('#wt-league-nfl').uncheck({ force: true });
		cy.get('.team-pick-row').first().click();
		cy.contains('button', 'Back').click();
		cy.get(primary).last().click({ force: true });
		cy.get(sensitivity).should('have.value', '4');
		cy.get('#wt-league-nfl').should('be.checked');
		cy.get('.team-pick-star').first().should('have.attr', 'data-selected', 'false');
	});
});
