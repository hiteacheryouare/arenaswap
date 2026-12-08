import WalkthroughStepBoosts, { lastBoostsSubStep } from '../../../entrypoints/popup/components/walkthrough/walkthroughStepBoosts';
import { boostDemoIds, buildBoostDemos } from '../../../entrypoints/popup/components/walkthrough/walkthroughBoostDemos';
import en from '../../../locales/en.json';

const stubCrest = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#888"/></svg>';

const emulateReducedMotion = (on: boolean) => Cypress.automation('remote:debugger:protocol', {
	command: 'Emulation.setEmulatedMedia',
	params: { features: on ? [{ name: 'prefers-reduced-motion', value: 'reduce' }] : [] },
});

const demos = buildBoostDemos();

const mountStep = (initialSubStep?: number) => {
	cy.mount(
		<div className='popup-root'>
			<WalkthroughStepBoosts onNext={cy.stub().as('next')} onBack={cy.stub().as('back')} initialSubStep={initialSubStep} />
		</div>,
	);
};

const nextButton = () => cy.get('button.theme-primary');
const backButton = () => cy.get('button.theme-accent');
const scoreTexts = () => cy.get('.walkthrough-boost-cards .game-card-ps-score');

beforeEach(() => {
	cy.intercept('GET', 'https://a.espncdn.com/i/teamlogos/**', { statusCode: 200, headers: { 'content-type': 'image/svg+xml' }, body: stubCrest });
	cy.document().then(doc => doc.fonts.load('600 12px "DM Sans"'));
});

describe('walkthrough step 3: boosts and penalties', () => {
	it('shows a demo for each of the six, then the summary', () => {
		expect(demos.map(demo => demo.id)).to.deep.equal([...boostDemoIds]);
		expect(lastBoostsSubStep).to.equal(boostDemoIds.length);
		mountStep();
		cy.contains('Step 3 of 9').should('exist');
		demos.forEach(demo => {
			cy.get(`.walkthrough-boost-demo[data-demo="${demo.id}"]`).should('exist');
			nextButton().click();
		});
		cy.get('.walkthrough-boost-summary li').should('have.length', 6);
		cy.contains(en.stepBoosts.summaryTitle).should('exist');
		nextButton().click();
		cy.get('@next').should('have.been.calledOnce');
	});

	it('moves every real card from its score without the factor to its score with it', () => {
		demos.forEach(demo => demo.cards.forEach(card => expect(card.after.total, demo.id).not.to.equal(card.before.total)));
		mountStep();
		demos.forEach((demo, index) => {
			if (index > 0) nextButton().click();
			cy.get(`.walkthrough-boost-demo[data-demo="${demo.id}"]`).should('have.attr', 'data-applied', 'true');
			scoreTexts().should(scores => {
				expect(scores.toArray().map(score => Number.parseInt(score.textContent ?? '', 10))).to.deep.equal(demo.cards.map(card => card.after.total));
			});
			if (demo.cards.length === 1) {
				const delta = demo.cards[0]!.after.total - demo.cards[0]!.before.total;
				cy.get('.walkthrough-boost-delta').should('have.text', delta > 0 ? `+${delta}` : `−${-delta}`);
			}
		});
	});

	it('starts each demo from the score without the factor', () => {
		cy.clock();
		mountStep();
		scoreTexts().should('have.text', `${demos[0]!.cards[0]!.before.total} / 100`);
		cy.get('.walkthrough-boost-delta').should('not.have.class', 'is-shown');
		cy.tick(1000);
		cy.get('.walkthrough-boost-delta').should('have.class', 'is-shown');
	});

	it('shows the factor on the card itself where the card has a place for it', () => {
		mountStep(boostDemoIds.indexOf('favoriteBoost'));
		cy.get('.walkthrough-boost-demo[data-applied="true"] .team-column.is-home [data-team-star="true"]').should('have.attr', 'data-favorited', 'true');
		nextButton().click();
		nextButton().click();
		cy.get('.walkthrough-boost-demo[data-demo="scoringOpportunity"][data-applied="true"] .base-marker.occupied').should('have.length', 3);
		nextButton().click();
		cy.get('.walkthrough-boost-demo[data-demo="postseasonBoost"][data-applied="true"] .game-postseason-label').should('exist');
	});

	it('goes back through the demos, then leaves the step', () => {
		mountStep(1);
		backButton().click();
		cy.get('.walkthrough-boost-demo[data-demo="commercialBreak"]').should('exist');
		backButton().click();
		cy.get('@back').should('have.been.calledOnce');
	});

	it('comes back on the summary', () => {
		mountStep(lastBoostsSubStep);
		cy.get('.walkthrough-boost-summary').should('exist');
	});

	it('fits the popup on every screen, in both themes', () => {
		['dark', 'light'].forEach(theme => {
			cy.document().then(doc => doc.documentElement.setAttribute('data-bs-theme', theme));
			mountStep();
			for (let index = 0; index <= lastBoostsSubStep; index++) {
				if (index > 0) nextButton().click();
				cy.get('.popup-container').should(([container]) => {
					expect(container!.scrollHeight, `screen ${index} in ${theme}`).to.be.at.most(container!.clientHeight);
					expect(container!.scrollWidth).to.equal(container!.clientWidth);
				});
			}
		});
		cy.document().then(doc => doc.documentElement.setAttribute('data-bs-theme', 'dark'));
	});

	describe('under reduced motion', () => {
		beforeEach(() => {
			cy.wrap(emulateReducedMotion(true));
		});

		afterEach(() => {
			cy.wrap(emulateReducedMotion(false));
		});

		it('shows each demo with the factor already applied', () => {
			mountStep();
			cy.get('.walkthrough-boost-demo').should('have.attr', 'data-applied', 'true');
			scoreTexts().should('have.text', `${demos[0]!.cards[0]!.after.total} / 100`);
		});
	});
});
