import { liveState, onboardedPrefs, openTabs } from '../../support/fixtures';

const after = (local: Record<string, unknown>) => ({ state: liveState(), tabs: openTabs, local: { onboardingCompleted: true, ...local }, sync: { prefs: onboardedPrefs() } });
const banner = '[data-testid="release-notes-banner"]';
const seenVersion = () => cy.background().its('storage.local').invoke('get', 'releaseNotesSeenVersion');

describe('the release notes pointer', () => {
	it('points an updated fan at the new version, then retires once they read it', () => {
		cy.openPopup(after({ releaseNotesSeenVersion: '1.4.2' }));
		cy.contains(banner, 'Updated to ArenaSwap 2.0').should('be.visible');

		cy.contains('button', 'Read the release notes').click();
		cy.background().its('openedUrls').should('deep.equal', ['https://hiteacheryouare.github.io/arenaswap/releases/2.0.0/']);
		cy.get(banner).should('not.exist');
		seenVersion().should('equal', '2.0.0');
	});

	it('retires when closed', () => {
		cy.openPopup(after({ releaseNotesSeenVersion: '1.4.2' }));
		cy.get(`${banner} button[aria-label="Dismiss update notice"]`).click();
		cy.get(banner).should('not.exist');
		seenVersion().should('equal', '2.0.0');
	});

	it('reaches fans who updated from before versions were recorded', () => {
		cy.openPopup(after({ releaseNotesSeenVersion: undefined }));
		cy.get(banner).should('be.visible');
	});

	it('stays quiet on a fresh install and records the version', () => {
		cy.openPopup({ local: { releaseNotesSeenVersion: undefined } });
		cy.contains('Welcome to ArenaSwap').should('be.visible');
		seenVersion().should('equal', '2.0.0');
	});
});
