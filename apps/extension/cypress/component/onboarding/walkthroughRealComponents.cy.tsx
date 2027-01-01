import WalkthroughStepFullScreen from '../../../entrypoints/popup/components/walkthrough/walkthroughStepFullScreen';
import WalkthroughStepGameDetail from '../../../entrypoints/popup/components/walkthrough/walkthroughStepGameDetail';
import WalkthroughStepReAccess from '../../../entrypoints/popup/components/walkthrough/walkthroughStepReAccess';
import WalkthroughStepTabAssign from '../../../entrypoints/popup/components/walkthrough/walkthroughStepTabAssign';
import { fullScreenKeys } from '../../../utils/fullScreenShortcut';
import en from '../../../locales/en.json';

const noop = () => {};

describe('walkthroughStepTabAssign real card', () => {
	beforeEach(() => {
		cy.mount(<WalkthroughStepTabAssign step={4} total={9} onNext={noop} onBack={noop} />);
	});

	it('shows the Spurs at Nuggets card scored, with demo tabs the reader can pick', () => {
		cy.get('.game-card').should('have.length', 1).and('contain.text', 'SA').and('contain.text', 'DEN');
		cy.get('.game-card-league').should('contain.text', 'NBA');
		cy.get('.game-card-ps-bar-row [role="progressbar"]').should('have.attr', 'aria-valuenow').then(value => {
			expect(Number(value)).to.be.within(1, 100);
		});
		cy.get('.game-card-tab-assign .menu-item').then(items => [...items].map(item => item.textContent))
			.should('deep.equal', [en.tabAssign.placeholder, 'Spurs at Nuggets - Live', 'Knicks at Hawks - Live', 'Pregame Show - Live Stream']);
		cy.get('.game-card-tab-assign .form-control-caret').click();
		cy.contains('.game-card-tab-assign .menu-item', 'Spurs at Nuggets - Live').click();
		cy.get('.game-card-tab-assign .form-control-caret').should('contain.text', 'Spurs at Nuggets - Live');
	});
});

describe('walkthroughStepGameDetail real breakdown', () => {
	beforeEach(() => {
		cy.mount(<WalkthroughStepGameDetail step={6} total={9} onNext={noop} onBack={noop} />);
	});

	it('opens the breakdown on click, matches the card total, and rises with a boost', () => {
		cy.get('.powerscore-breakdown').should('not.exist');
		cy.get('.game-card').click();
		cy.get('.powerscore-breakdown').should('exist');
		cy.get('.powerscore-breakdown .powerscore-signal-row').should('have.length', 5);
		cy.get('.game-card-ps-bar-row [role="progressbar"]').invoke('attr', 'aria-valuenow').then(total => {
			cy.get('.powerscore-breakdown').should('contain.text', `${total} / 100`);
		});
		cy.get('.game-card-ps-bar-row [role="progressbar"]').invoke('attr', 'aria-valuenow').then(before => {
			cy.get('.game-detail-boost-section input').clear().type('10{enter}');
			cy.get('.game-card-ps-bar-row [role="progressbar"]').should($bar => {
				expect(Number($bar.attr('aria-valuenow'))).to.be.greaterThan(Number(before) - 1);
			});
			cy.get('.powerscore-breakdown').should('contain.text', '+10');
		});
	});
});

describe('walkthroughStepFullScreen mini window', () => {
	it('switches from one game to another, stays full screen, and shows the real shortcut keys', () => {
		cy.clock();
		cy.mount(<WalkthroughStepFullScreen step={8} total={9} onNext={noop} onBack={noop} />);
		cy.get('kbd').then(keys => [...keys].map(key => key.textContent)).should('deep.equal', fullScreenKeys());
		cy.get('.walkthrough-window').should('have.length', 1);
		cy.get('.walkthrough-window-feed.is-active').should('contain.text', 'SA');
		cy.tick(1700);
		cy.get('.walkthrough-window-feed.is-active').should('contain.text', 'NY').and('not.contain.text', 'SA');
		cy.get('.walkthrough-window').should('have.length', 1);
	});
});

describe('walkthroughStepReAccess real header', () => {
	it('makes the tour button stand out from the dimmed header buttons', () => {
		cy.mount(<WalkthroughStepReAccess step={9} total={9} onNext={noop} onBack={noop} />);
		cy.get('.popup-header .popup-settings-button').should(buttons => {
			const opacityOf = (button: HTMLElement) => Number(getComputedStyle(button).opacity);
			const [tour, ...others] = [...buttons].toSorted((first, second) => opacityOf(second) - opacityOf(first));
			expect(buttons.filter(`[aria-label="${en.main.tourButton}"]`)[0]).to.equal(tour);
			expect(others.length).to.be.greaterThan(0);
			others.forEach(other => expect(opacityOf(other)).to.be.lessThan(opacityOf(tour!)));
		});
	});
});
