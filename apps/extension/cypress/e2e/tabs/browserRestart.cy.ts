import { expectHealthyBackground, openPopup, startExtension, world } from '../../support/liveExtension';
import { gameIds, slate, storedPrefs } from '../../support/liveGames';

const wnbaUrl = 'https://stream-one.test/wnba';
const nhlUrl = 'https://stream-two.test/nhl';
const channelUrl = 'https://channel.test/live';

const rememberedBeforeTheQuit = () => ({
	seenAt: Date.now() - 5 * 60_000,
	games: [{ tabId: 2, url: wnbaUrl, gameId: gameIds.wnba }, { tabId: 3, url: nhlUrl, gameId: gameIds.nhl }],
	standby: { tabId: 4, url: channelUrl },
	multiview: null,
	muted: [],
});

const reopenBrowser = (tabs: { id: number; url: string; title: string }[]) => startExtension({
	tabs: [{ id: 21, url: 'https://news.test/', title: 'News' }, ...tabs],
	local: { onboardingCompleted: true, standbyOnboardingDone: true, tabMemory: rememberedBeforeTheQuit() },
	sync: storedPrefs({ standbyStreamEnabled: true }),
	events: slate({ wnba: { home: 70, away: 68, clockSeconds: 300 }, nhl: { home: 2, away: 2 } }),
});

const session = (key: string) => world().its('storage.session').invoke('get', key);

describe('reopening the browser', () => {
	afterEach(expectHealthyBackground);

	it('hands the restored tabs their games and the Standby Stream back, and says so once', () => {
		reopenBrowser([
			{ id: 22, url: wnbaUrl, title: 'Liberty at Dream' },
			{ id: 23, url: nhlUrl, title: 'Hurricanes at Flyers' },
			{ id: 24, url: channelUrl, title: 'Sports Channel' },
		]);
		session('tabRegistry').should('deep.equal', [{ tabId: 22, gameId: gameIds.wnba }, { tabId: 23, gameId: gameIds.nhl }]);
		session('standbyStreamTabId').should('equal', 24);

		openPopup();
		cy.contains('.toast', 'Picked up 3 tabs where you left off.').should('be.visible');
		cy.get('[data-testid="missing-tabs-banner"]').should('not.exist');
		session('restoredTabsNotice').should('equal', undefined);
	});

	it('offers to reopen the Standby Stream when its tab did not come back, and reopens it out of sight', () => {
		reopenBrowser([
			{ id: 22, url: wnbaUrl, title: 'Liberty at Dream' },
			{ id: 23, url: nhlUrl, title: 'Hurricanes at Flyers' },
		]);
		openPopup();
		cy.get('[data-testid="missing-tabs-banner"]')
			.should('contain.text', 'One Tab Didn\'t Come Back')
			.and('contain.text', 'Your Standby Stream is still closed.')
			.contains('button', 'Open it again')
			.click();

		cy.get('[data-testid="missing-tabs-banner"]').should('not.exist');
		world().its('created').should('have.length', 1).its(0).then(reopened => {
			expect(reopened.url).to.equal(channelUrl);
			session('standbyStreamTabId').should('equal', reopened.id);
			world().then(live => live.activeTabId()).should('not.equal', reopened.id);
		});
	});
});
