import { liveState, sixersThunder } from '../../support/fixtures';
import en from '../../../locales/en.json';

const teamsLoaded = 15_000;

describe('onboarding', () => {
	beforeEach(() => cy.openPopup({ state: liveState() }));

	it('walks all three steps, lands on the games list, and persists the leagues and favorites', () => {
		cy.contains('Step 1 of 3').should('be.visible');
		cy.contains('Welcome to ArenaSwap').should('be.visible');
		cy.contains('Automatic Tab Switching').should('be.visible');
		cy.contains('button', 'Got it').click();

		cy.contains('Step 2 of 3').should('be.visible');
		cy.contains('Which sports do you watch?').should('be.visible');
		cy.get('#onb-league-nba').should('be.checked');
		cy.get('#onb-league-nfl').uncheck({ force: true });
		cy.get('#onb-league-nhl').uncheck({ force: true });
		cy.get('#onb-league-mlb').uncheck({ force: true });
		cy.contains('button', 'Next').click();

		cy.wait('@espnTeams');
		cy.contains('Step 3 of 3').should('be.visible');
		cy.contains('Pick Your Teams').should('be.visible');
		cy.get('[aria-label="Add Philadelphia 76ers to favorites"]', { timeout: teamsLoaded }).click();
		cy.contains('button', 'Done').click();

		cy.contains(/You.re all set!/).should('be.visible');
		cy.contains('button', 'Jump right in').click();

		cy.contains('.popup-section-title', 'Live Games').should('be.visible');
		cy.get('.game-card').should('have.length.at.least', 1);

		cy.background().should(background => {
			expect(background.prefs?.enabledLeagues).to.deep.equal(['nba']);
			expect(background.prefs?.favoriteTeamIds).to.deep.equal(['nba:20']);
			expect(background.storage.local.get('onboardingCompleted')).to.equal(true);
		});
	});

	it('saves the picks and completes setup once the all set screen is up, so closing there skips only the tour', () => {
		cy.contains('button', 'Got it').click();
		cy.get('#onb-league-nfl').uncheck({ force: true });
		cy.get('#onb-league-nhl').uncheck({ force: true });
		cy.get('#onb-league-mlb').uncheck({ force: true });
		cy.contains('button', 'Next').click();
		cy.wait('@espnTeams');
		cy.get('[aria-label="Add Philadelphia 76ers to favorites"]', { timeout: teamsLoaded }).click();
		cy.contains('button', 'Done').click();
		cy.contains(/You.re all set!/).should('be.visible');

		cy.background().should(background => {
			expect(background.prefs?.enabledLeagues).to.deep.equal(['nba']);
			expect(background.prefs?.favoriteTeamIds).to.deep.equal(['nba:20']);
			expect(background.storage.local.get('onboardingCompleted')).to.equal(true);
		});
	});

	it('keeps the teams that loaded and offers Retry when one league fails', () => {
		cy.intercept({ hostname: 'site.api.espn.com', pathname: /\/football\/nfl\/teams$/ }, { statusCode: 503, body: {} }).as('nflDown');
		cy.contains('button', 'Got it').click();
		cy.get('#onb-league-nhl').uncheck({ force: true });
		cy.get('#onb-league-mlb').uncheck({ force: true });
		cy.contains('button', 'Next').click();
		cy.wait('@nflDown');
		cy.contains('Chicago Bulls', { timeout: teamsLoaded }).should('be.visible');
		cy.contains('Philadelphia Eagles').should('not.exist');
		cy.contains(en.teamPicker.loadError).should('be.visible');
		cy.contains('button', en.teamPicker.retry).should('be.visible');
	});

	it('searches teams by every word typed, in any order', () => {
		cy.contains('button', 'Got it').click();
		cy.get('#onb-league-nfl').uncheck({ force: true });
		cy.get('#onb-league-mlb').uncheck({ force: true });
		cy.contains('button', 'Next').click();
		cy.wait('@espnTeams');
		cy.contains('Philadelphia Flyers', { timeout: teamsLoaded }).should('be.visible');
		cy.get('input[type=search]').type('phi flyers');
		cy.contains('Philadelphia Flyers').should('be.visible');
		cy.get('input[type=search]').clear().type('flyers philadelphia');
		cy.contains('Philadelphia Flyers').should('be.visible');
	});

	it('blocks the league step until at least one league is picked', () => {
		cy.contains('button', 'Got it').click();
		for (const league of ['nba', 'nfl', 'nhl', 'mlb']) {
			cy.get(`#onb-league-${league}`).uncheck({ force: true });
		}
		cy.contains('button', 'Next').should('be.disabled');

		cy.get('#onb-league-nba').check({ force: true });
		cy.contains('button', 'Next').should('be.enabled');
	});

	it('lets somebody with a backup skip setup for the import tab', () => {
		cy.get('#onboardingImport').click();
		cy.background().its('openedUrls').should('deep.equal', ['chrome-extension://arenaswap-e2e/settingsBackup.html#import']);
	});

	it('goes straight to the games when a profile is stored, whatever the file said about onboarding', () => {
		cy.openPopup({
			state: liveState(),
			local: { onboardingCompleted: true },
			sync: { prefs: { enabledLeagues: ['nba'] } },
		});

		cy.contains('Step 1 of 3').should('not.exist');
		cy.contains('.game-card', sixersThunder.homeTeam.abbreviation).should('be.visible');

		cy.openPopup({
			state: liveState(),
			local: { onboardingCompleted: false },
			sync: { prefs: { enabledLeagues: ['nba'] } },
		});

		cy.contains('Step 1 of 3').should('not.exist');
		cy.contains('.game-card', sixersThunder.homeTeam.abbreviation).should('be.visible');
	});
});
