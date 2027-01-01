import { expectHealthyBackground, openPopup, play, startExtension, world } from '../../support/liveExtension';
import { gameIds, slate, storedPrefs } from '../../support/liveGames';
import nhlFinished from '../../../../../packages/sideline/tests/fixtures/rebuild/nhl.json';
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

describe('playing a finished game on DVR', () => {
	afterEach(expectHealthyBackground);

	const finishedGame = () => ({ ...nhlFinished.event, date: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString() });
	const openFinishedGame = () => cy.contains('.game-card', 'MTL').find('.game-card-details-button').click({ force: true });
	const pickFrom = (label: string, option: string) => {
		cy.contains('.gd-setup-row', label).find('button[data-bs-toggle]').click();
		cy.contains('[role="option"], .menu-item, .dropdown-item', option).click();
	};
	const expectScores = (check: (scores: number[]) => void) => cy.get('.game-detail-score-value').should($scores => check([...$scores].map(element => Number(element.textContent))));

	it('sets the clock once, switches to its tab, pauses with you, and shows the score when it is over', () => {
		startExtension({
			tabs,
			local: { onboardingCompleted: true },
			sync: storedPrefs({ enabledLeagues: ['nhl'], openRevealEnabled: false, keepFinalGames: true, hideFinalScores: true }),
			events: { nhl: [finishedGame()] },
		});
		cy.intercept({ hostname: 'site.api.espn.com', pathname: /\/summary$/ }, { statusCode: 200, body: nhlFinished.summary });
		openPopup();
		openFinishedGame();

		pickFrom(en.dvr.where, 'Hurricanes at Flyers');
		pickFrom(en.dvr.periodOnScreen, 'P3');
		cy.contains('label', en.dvr.clockOnScreen).parent().find('input').should('have.value', '20:00').clear();
		cy.contains('button', en.dvr.play).click();
		cy.contains('[role="alert"]', en.dvr.clockInvalid).should('be.visible');
		cy.contains('label', en.dvr.clockOnScreen).parent().find('input').type('5:00');
		cy.contains('button', en.dvr.play).click();

		cy.contains('button', en.dvr.setClock).should('be.visible');
		expectScores(([away = 0, home = 0]) => expect(away + home, 'goals with five minutes left').to.be.lessThan(8));
		play(10_000);
		watching(nhlTab);

		cy.get(`button[aria-label="${en.dvr.pause}"]`).click();
		cy.get(`button[aria-label="${en.dvr.resume}"]`).click();
		play(3 * 60 * 60 * 1000);
		cy.contains('button', en.dvr.setClock).should('not.exist');
		expectScores(scores => expect(scores).to.deep.equal([4, 3]));
	});
});

