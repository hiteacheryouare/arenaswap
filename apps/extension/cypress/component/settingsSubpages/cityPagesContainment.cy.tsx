import { teamMarkets } from '@arenaswap/core/constants';
import SetupView from '../../../entrypoints/popup/components/setupView';
import { inEveryLocale, type shippedLocale } from '../../support/safetyNet/locales';
import { mountPopupView, popupSurface } from '../../support/safetyNet/mountInPopup';
import { settingsProps } from '../../support/safetyNet/settingsFixture';
import { worstTeams } from '../../support/safetyNet/worstCase';

const longTeamNames = [
	worstTeams.longIsland.name,
	worstTeams.americanInternational.name,
	worstTeams.gladbach.name,
	worstTeams.stonehill.name,
	worstTeams.centralConnecticut.name,
];

const crowdedCity = teamMarkets.toSorted((a, b) => b.teams.length - a.teams.length)[0]!;

const stubCityTeamsFetch = () => cy.window().then(win => {
	const teams = crowdedCity.teams.map((key, index) => {
		const displayName = longTeamNames[index % longTeamNames.length]!;
		return { team: { id: key.slice(key.indexOf(':') + 1), displayName, abbreviation: displayName.slice(0, 9).toUpperCase() } };
	});
	(win.fetch as unknown as sinon.SinonStub).restore?.();
	cy.stub(win, 'fetch').callsFake(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ sports: [{ leagues: [{ teams }] }] }) } as unknown as Response));
});

const open = (locale: shippedLocale) => {
	stubCityTeamsFetch();
	mountPopupView(<SetupView {...settingsProps} prefs={{ ...settingsProps.prefs, enabledLeagues: ['nba'], favoriteTeamIds: [] }} favoriteTeamIds={new Set()} />, locale);
	cy.get('#settingsGroup-favorites').click();
	cy.get('[data-browse=cities]').click();
};

describe('city pages containment', () => {
	inEveryLocale('keeps the cities page inside the popup', locale => {
		open(locale);
		cy.get('.city-row').should('have.length', teamMarkets.length);
		cy.get(popupSurface).assertContained();
	});

	inEveryLocale('keeps the most crowded city page inside the popup with long team names', locale => {
		open(locale);
		cy.get(`.city-row[data-market=${crowdedCity.id}]`).click();
		cy.get('.popup-section-label').should('exist');
		cy.get(popupSurface).assertContained();
	});
});
