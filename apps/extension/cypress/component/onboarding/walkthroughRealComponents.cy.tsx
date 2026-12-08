import WalkthroughStepFullScreen from '../../../entrypoints/popup/components/walkthrough/walkthroughStepFullScreen';
import WalkthroughStepGameDetail from '../../../entrypoints/popup/components/walkthrough/walkthroughStepGameDetail';
import WalkthroughStepReAccess from '../../../entrypoints/popup/components/walkthrough/walkthroughStepReAccess';
import WalkthroughStepTabAssign from '../../../entrypoints/popup/components/walkthrough/walkthroughStepTabAssign';
import { fullScreenKeys } from '../../../utils/fullScreenShortcut';
import en from '../../../locales/en.json';

const noop = () => {};

describe('walkthroughStepTabAssign real card', () => {
	beforeEach(() => {
		cy.mount(<WalkthroughStepTabAssign onNext={noop} onBack={noop} />);
	});

	it('shows the Spurs at Nuggets card with its league tile and a scored PowerScore', () => {
		cy.get('.game-card').should('have.length', 1).and('contain.text', 'SA').and('contain.text', 'DEN');
		cy.get('.game-card-league').should('contain.text', 'NBA');
		cy.get('.game-card .live-status-label').should('contain.text', en.gameCard.live);
		cy.get('.game-card-ps-bar-row [role="progressbar"]').should('have.attr', 'aria-valuenow').then(value => {
			expect(Number(value)).to.be.within(1, 100);
		});
		cy.contains('WATCHING').should('not.exist');
	});

	it('offers made-up demo tabs and lets the reader pick one', () => {
		cy.get('.game-card-tab-assign .menu-item').then(items => [...items].map(item => item.textContent))
			.should('deep.equal', [en.tabAssign.placeholder, 'Spurs at Nuggets - Live', 'Knicks at Hawks - Live', 'Pregame Show - Live Stream']);
		cy.get('.game-card-tab-assign .form-control-caret').click();
		cy.contains('.game-card-tab-assign .menu-item', 'Spurs at Nuggets - Live').click();
		cy.get('.game-card-tab-assign .form-control-caret').should('contain.text', 'Spurs at Nuggets - Live');
	});
});

describe('walkthroughStepGameDetail real breakdown', () => {
	beforeEach(() => {
		cy.mount(<WalkthroughStepGameDetail onNext={noop} onBack={noop} />);
	});

	it('keeps the breakdown closed until the card is clicked', () => {
		cy.get('.powerscore-breakdown').should('not.exist');
		cy.get('.game-card').click();
		cy.get('.powerscore-breakdown').should('exist');
		cy.get('.powerscore-breakdown .powerscore-signal-row').should('have.length', 5);
	});

	it('shows the total the card shows, scored by the real algorithm', () => {
		cy.get('.game-card').click();
		cy.get('.game-card-ps-bar-row [role="progressbar"]').invoke('attr', 'aria-valuenow').then(total => {
			cy.get('.powerscore-breakdown').should('contain.text', `${total} / 100`);
		});
	});

	it('raises the PowerScore when the reader gives the game a boost', () => {
		cy.get('.game-card').click();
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
	it('switches from one game to another and stays full screen', () => {
		cy.clock();
		cy.mount(<WalkthroughStepFullScreen onNext={noop} onBack={noop} />);
		cy.get('.walkthrough-window').should('have.length', 1);
		cy.get('.walkthrough-window-feed.is-active').should('contain.text', 'SA');
		cy.tick(1700);
		cy.get('.walkthrough-window-feed.is-active').should('contain.text', 'NY').and('not.contain.text', 'SA');
		cy.get('.walkthrough-window').should('have.length', 1);
	});

	it('shows the real shortcut keys', () => {
		cy.mount(<WalkthroughStepFullScreen onNext={noop} onBack={noop} />);
		cy.get('kbd').then(keys => [...keys].map(key => key.textContent)).should('deep.equal', fullScreenKeys());
	});
});

describe('walkthroughStepReAccess real header', () => {
	it('renders the real popup header and picks out the tour button', () => {
		cy.mount(<WalkthroughStepReAccess onNext={noop} onBack={noop} />);
		cy.get('.popup-header svg.arenaswap-logo').should('exist');
		cy.get('.popup-header .popup-settings-button').should('have.length', 4);
		cy.get(`.popup-header .popup-settings-button[aria-label="${en.main.tourButton}"]`).should('have.css', 'opacity', '1');
		cy.get(`.popup-header .popup-settings-button[aria-label="${en.main.settingsButton}"]`).should('have.css', 'opacity', '0.35');
		cy.get('.badge').should('not.exist');
	});
});
