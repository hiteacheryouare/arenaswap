import SetupView from '../../../entrypoints/popup/components/setupView';
import { settingsGroups } from '../../../entrypoints/popup/components/settingsCatalog';
import { inEveryLocale } from '../../support/safetyNet/locales';
import { mountPopupView, popupSurface } from '../../support/safetyNet/mountInPopup';
import { settingsProps, withAboutBrowser, withClassicScrollbar } from '../../support/safetyNet/settingsFixture';

const assertContainedWithEitherScrollbar = () => {
	cy.get(popupSurface).assertContained();
	withClassicScrollbar().then(style => {
		cy.get(popupSurface).assertContained();
		cy.then(() => style.remove());
	});
};

describe('settings pages containment', () => {
	inEveryLocale('keeps the settings index inside the popup with either scrollbar', locale => {
		mountPopupView(<SetupView {...settingsProps} />, locale);
		cy.get('.settings-index-row').should('have.length.at.least', 7);
		assertContainedWithEitherScrollbar();
	});

	for (const group of settingsGroups) {
		inEveryLocale(`keeps the ${group.id} page inside the popup with either scrollbar`, locale => {
			withAboutBrowser(locale.tag);
			mountPopupView(<SetupView {...settingsProps} />, locale);
			cy.get(`#settingsGroup-${group.id}`).click();
			cy.get('.setup-header').should('exist');
			assertContainedWithEitherScrollbar();
		});
	}
});
