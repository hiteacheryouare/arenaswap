import { expectHealthyBackground, openPopup, play, startExtension, world } from '../../support/liveExtension';
import { gameIds, slate, storedPrefs } from '../../support/liveGames';
import en from '../../../locales/en.json';

const news = 1;
const nhlTab = 3;

const tabs = [
	{ id: news, url: 'https://news.test/', title: 'News' },
	{ id: nhlTab, url: 'https://stream-two.test/nhl', title: 'Hurricanes at Flyers' },
];

const boot = () => startExtension({
	tabs,
	local: { onboardingCompleted: true },
	sync: storedPrefs({ enabledLeagues: ['nhl'], openRevealEnabled: false }),
	session: { tabRegistry: [{ tabId: nhlTab, gameId: gameIds.nhl }] },
	events: slate({ nhl: {} }),
});

const openNhlGame = () => cy.contains('.game-card', 'PHI').find('.game-card-details-button').click({ force: true });
const watching = (tabId: number) => world().should(live => expect(live.activeTabId(), 'tab in front').to.equal(tabId));

describe('starting DVR on a live game', () => {
	afterEach(expectHealthyBackground);

	it('explains DVR once, hides the score, stops switching to the game, and gives both back when canceled', () => {
		boot();
		openPopup();
		openNhlGame();
		cy.contains('button', en.dvr.start).click();
		cy.contains('[data-step-title]', en.setup.groupDvr);
		cy.get('#dvrGuideStart').click();

		cy.contains('button', en.dvr.cancel).should('be.visible');
		cy.get('.game-detail-score-value, .gd-bar-score').should('not.exist');
		cy.contains('button', en.detail.back).click();
		cy.contains('.game-card', 'PHI').should('contain.text', en.gameCard.dvr).find('.game-score-value').should('not.exist');
		play(30_000);
		watching(news);
		world().then(live => live.notifications).should('deep.equal', []);

		openNhlGame();
		cy.contains('button', en.dvr.cancel).click();
		cy.contains('button', en.dvr.start).should('exist');
		cy.get('.game-detail-score-value').should('exist');
		play(30_000);
		watching(nhlTab);
	});
});
