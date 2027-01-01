import { expectHealthyBackground, extensionUrl, openPage, openPopup, play, startExtension, world } from '../../support/liveExtension';
import type { liveWorld } from '../../support/liveExtension';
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
		cy.get('#dvrGuideNext').click();
		cy.contains('[data-step-title]', en.multiviewGuide.permissionTitle);
		cy.get('#dvrGuideAllow').click();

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

	const replaySeconds = 9_000;
	const startAtTheThird = (options: { multiview: boolean }) => {
		cy.intercept({ hostname: 'stream-two.test' }, { headers: { 'content-type': 'text/html' }, body: '<body></body>' });
		cy.intercept({ hostname: 'news.test' }, { headers: { 'content-type': 'text/html' }, body: '<body></body>' });
		startExtension({
			tabs,
			local: { onboardingCompleted: true, multiviewOnboardingDone: true },
			sync: storedPrefs({ enabledLeagues: ['nhl', 'wnba'], openRevealEnabled: false, keepFinalGames: true, hideFinalScores: true, multiviewEnabled: options.multiview, multiviewThreshold: 5, cooldownSeconds: 0 }),
			session: { tabRegistry: [{ tabId: nhlTab, gameId: nhlFinished.event.id }, ...(options.multiview ? [{ tabId: news, gameId: gameIds.wnba }] : [])] },
			events: { ...(options.multiview ? slate({ wnba: { home: 79, away: 79 } }) : {}), nhl: [finishedGame()] },
			permissionsGranted: true,
		});
		cy.intercept({ hostname: 'site.api.espn.com', pathname: /\/summary$/ }, { statusCode: 200, body: nhlFinished.summary });
		world().then(live => { live.videos.set(nhlTab, { time: 6_000, duration: replaySeconds, paused: false }); });
		openPopup();
		openFinishedGame();
		pickFrom(en.dvr.periodOnScreen, 'P3');
		cy.contains('button', en.dvr.play).click();
	};
	const onDvr = (live: liveWorld) => live.state!.games.find(({ id }) => id === nhlFinished.event.id)!;

	it('follows the video through a pause and a skip, with no buttons to press', () => {
		startAtTheThird({ multiview: false });
		cy.contains(en.dvr.followingExplainer).should('be.visible');
		cy.get(`button[aria-label="${en.dvr.pause}"]`).should('not.exist');

		world().then(live => { live.videos.get(nhlTab)!.paused = true; });
		play(5_000);
		world().should(live => expect(onDvr(live).dvrPaused).to.equal(true)).then(live => {
			const clock = onDvr(live).clockSeconds;
			play(10 * 60 * 1000);
			world().should(later => expect(onDvr(later).clockSeconds).to.equal(clock));
		});

		world().then(live => { live.videos.set(nhlTab, { time: 8_000, duration: replaySeconds, paused: false }); });
		play(5_000);
		world().should(live => {
			expect(onDvr(live).dvrPaused).to.equal(undefined);
			expect(onDvr(live).clockSeconds).to.be.lessThan(900);
		});
	});

	it('takes its place into a Multiview box, follows the box, and hands the place back to its tab', () => {
		startAtTheThird({ multiview: true });
		const multiviewTab = (live: liveWorld) => live.created.find(tab => tab.url === extensionUrl('/multiview.html'))?.id;
		play(30_000);
		world().should(live => expect(live.activeTabId()).to.equal(multiviewTab(live)));
		world().then(live => openPage('/multiview.html', multiviewTab(live)));
		cy.get(`iframe[name="${nhlFinished.event.id}"]`).should('exist');

		const report = (time: number, paused = false) => world().then(live => (
			live.frameReport(multiviewTab(live)!, 21, { name: nhlFinished.event.id, href: 'https://stream-two.test/nhl', playing: !paused, paused, time, duration: replaySeconds })
		));
		report(3).should(reply => expect((reply as { seekTo: number }).seekTo).to.be.within(5_960, 6_100)).then(reply => {
			const { seekTo } = reply as { seekTo: number };
			report(seekTo);
			report(seekTo + 1);
			cy.get(`[data-game-id="${nhlFinished.event.id}"]`).should('have.attr', 'data-on-air', 'true');
			report(8_000);
			world().should(live => expect(onDvr(live).clockSeconds).to.be.lessThan(900));
		});

		world().then(live => { live.userCloses(multiviewTab(live)!); });
		play(30_000);
		world().should(live => expect(live.videos.get(nhlTab)!.time).to.be.within(8_000, 8_100));
	});
});

