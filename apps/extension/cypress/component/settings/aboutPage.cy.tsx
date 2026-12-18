import { copyrightHolder, copyrightYear } from '@arenaswap/core/constants';
import SettingsAboutPage from '../../../entrypoints/popup/components/settings/settingsAboutPage';
import SetupView from '../../../entrypoints/popup/components/setupView';
import en from '../../../locales/en.json';
import { settingsProps, withAboutBrowser } from '../../support/safetyNet/settingsFixture';

const site = 'https://hiteacheryouare.github.io/arenaswap/';

describe('settingsAboutPage', () => {
	afterEach(() => {
		delete document.documentElement.dataset.bsTheme;
	});

	it('is the last row in settings, and opens on the About page', () => {
		withAboutBrowser();
		cy.mount(<SetupView {...settingsProps} />);
		cy.get('.settings-index-row').last().should('have.id', 'settingsGroup-about').and('contain.text', en.setup.groupAbout).click();
		cy.get('.setup-header').should('contain.text', en.setup.groupAbout);
		cy.get('.about-logo').should('be.visible');
	});

	it('turns up in search for its version and its licenses', () => {
		withAboutBrowser();
		cy.mount(<SetupView {...settingsProps} />);
		for (const query of ['version', 'licenses']) {
			cy.get('#settingsSearch').clear().type(query);
			cy.get('.settings-index-row').should('contain.text', en.setup.groupAbout);
		}
	});

	it('shows the white logo on dark, the black one on light, and the version the manifest names', () => {
		withAboutBrowser('en-US', '4.2.1');
		document.documentElement.dataset.bsTheme = 'dark';
		cy.mount(<SettingsAboutPage onLeaveReview={() => {}} />);
		cy.get('.about-logo').should('have.attr', 'src', '/images/full_logo_white_on_transparent.svg');
		cy.get('.about-version').should('have.text', 'Version 4.2.1');
		cy.then(() => { document.documentElement.dataset.bsTheme = 'light'; });
		cy.get('.about-logo').should('have.attr', 'src', '/images/full_logo_black.svg');
	});

	it('carries the copyright from the one constant, and the credit and disclaimer', () => {
		withAboutBrowser();
		cy.mount(<SettingsAboutPage onLeaveReview={() => {}} />);
		cy.get('.about-copyright').should('have.text', `© ${copyrightYear} ${copyrightHolder}`);
		cy.get('.about-credit').should('contain.text', en.footer.builtWith).and('contain.text', en.footer.credit);
		cy.get('.about-fine-print').should('contain.text', en.about.disclaimer);
		cy.get('.about-lattice').should('have.attr', 'href', 'https://latticeandcompany.github.io').and('contain.text', 'Lattice & Company');
	});

	it('opens every site page in the language the popup is showing, in a new tab', () => {
		withAboutBrowser('de-AT');
		cy.mount(<SettingsAboutPage onLeaveReview={() => {}} />);
		const expected = {
			website: `${site}de/`,
			releaseNotes: `${site}de/releases/`,
			privacy: `${site}de/legal/privacy/`,
			licenses: `${site}de/legal/licenses/`,
			credits: `${site}de/legal/credits/`,
			github: 'https://github.com/hiteacheryouare/arenaswap',
		};
		for (const [id, href] of Object.entries(expected)) {
			cy.get(`#aboutLink-${id}`).should('have.attr', 'href', href).and('have.attr', 'target', '_blank');
		}
	});

	it('hands Rate ArenaSwap to the review handler, so the review banner stands down too', () => {
		withAboutBrowser();
		cy.mount(<SettingsAboutPage onLeaveReview={cy.stub().as('leaveReview')} />);
		cy.get('#aboutLink-rate').should('contain.text', en.about.rate).click();
		cy.get('@leaveReview').should('have.been.calledOnce');
	});

	it('rains sports balls down the popup from the heart', () => {
		withAboutBrowser();
		cy.mount(<SettingsAboutPage onLeaveReview={() => {}} />);
		cy.get('body > canvas').should('not.exist');
		cy.get('.about-heart').should('have.attr', 'aria-label', en.about.confetti).click();
		cy.get('body > canvas').should('exist');
	});
});
