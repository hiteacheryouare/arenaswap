import DvrGuide from '../../../entrypoints/popup/components/dvrGuide';
import DvrControls from '../../../entrypoints/popup/components/dvrControls';
import PlayDvrPanel from '../../../entrypoints/popup/components/playDvrPanel';
import StartDvrPanel from '../../../entrypoints/popup/components/startDvrPanel';
import { makeGame } from '../../support/fixtures';
import { inEveryLocale } from '../../support/safetyNet/locales';
import { mountInPopup } from '../../support/safetyNet/mountInPopup';

const game = makeGame('g1', { status: 'pre' });

const expectNothingCutOff = (selector: string) => cy.get(selector).each($element => {
	const element = $element[0]!;
	expect(element.scrollWidth, `${element.textContent} fits`).to.be.at.most(element.clientWidth + 1);
});

describe('Start DVR in every language', () => {
	inEveryLocale('fits its buttons on one line beside the explanation', locale => {
		for (const shown of [game, { ...game, dvr: 'saved' as const }, { ...game, status: 'in' as const, dvr: 'saved' as const }]) {
			mountInPopup(<StartDvrPanel game={shown} />, locale);
			expectNothingCutOff('.gd-setup, .gd-setup-button');
			cy.get('.gd-setup-button').invoke('outerHeight').should('be.lessThan', 36);
			cy.get('.gd-setup-explainer').invoke('outerWidth').should('be.greaterThan', 110);
		}
	});

	inEveryLocale('explains itself without running off the screen', locale => {
		mountInPopup(<DvrGuide needsAccess={false} onStart={() => {}} onAllow={() => {}} />, locale);
		expectNothingCutOff('.standby-guide-content, .game-card, #dvrGuideStart');

		mountInPopup(<DvrGuide needsAccess onStart={() => {}} onAllow={() => {}} />, locale);
		cy.get('#dvrGuideNext').click();
		expectNothingCutOff('.standby-guide-content, #dvrGuideNotNow, #dvrGuideAllow');
	});
});

describe('playing a game on DVR in every language', () => {
	const finished = makeGame('g1', { status: 'post', scoreHidden: true, dvr: 'saved', dvrFrom: { period: 3, clockSeconds: 312 } });
	const answerDvrCheck = (playable: boolean) => cy.window().then(() => {
		(globalThis as { browser?: unknown }).browser = { runtime: { sendMessage: () => Promise.resolve(playable) } };
	});
	const tabs = { openTabs: [], registry: [], standbyStreamTabId: null, onRegistryChange: () => {}, formatTabLabel: () => '' };
	const expectReadableRows = () => cy.get('.gd-setup-explainer').each($explainer => {
		expect($explainer.outerWidth(), `${$explainer.text()} has room`).to.be.greaterThan(70);
	});

	inEveryLocale('fits the clock, the tab and the button', locale => {
		answerDvrCheck(true);
		mountInPopup(<PlayDvrPanel game={finished} tabs={tabs} />, locale);
		expectNothingCutOff('.gd-setup, .gd-clock-submit, .gd-show-score');
		expectReadableRows();
		cy.get('input').clear();
		cy.get('.gd-clock-submit').click();
		expectNothingCutOff('.gd-setup-problem');
	});

	it('offers only the score when the game cannot be put back together', () => {
		answerDvrCheck(false);
		mountInPopup(<PlayDvrPanel game={finished} tabs={tabs} />);
		cy.get('.gd-show-score').should('be.visible');
		cy.get('.gd-clock-submit').should('not.exist');

		mountInPopup(<PlayDvrPanel game={makeGame('g2', { status: 'post', league: 'nba' })} tabs={tabs} />);
		cy.get('.gd-setup').should('not.exist');
	});

	inEveryLocale('fits the playback buttons beside their explanation', locale => {
		mountInPopup(<DvrControls game={makeGame('g1', { dvr: 'playing', period: 2, clockSeconds: 300 })} />, locale);
		expectNothingCutOff('.gd-setup, .gd-setup-button');
		expectReadableRows();
		cy.get('.gd-setup-button').each($button => { expect($button.outerHeight()).to.be.lessThan(36); });

		mountInPopup(<DvrControls game={makeGame('g1', { dvr: 'playing', dvrFollowing: true, period: 2, clockSeconds: 300 })} />, locale);
		expectNothingCutOff('.gd-setup, .gd-setup-button, .gd-setup-explainer');
		cy.get('.gd-setup-button').should('have.length', 1);
	});
});

