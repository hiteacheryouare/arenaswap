import WalkthroughStepAutoSwitch, { switchPlayMs } from '../../../entrypoints/popup/components/walkthrough/walkthroughStepAutoSwitch';
import en from '../../../locales/en.json';

const emulateReducedMotion = (on: boolean) => cy.wrap(Cypress.automation('remote:debugger:protocol', {
	command: 'Emulation.setEmulatedMedia',
	params: { features: on ? [{ name: 'prefers-reduced-motion', value: 'reduce' }] : [] },
}), { log: false });

const mountStep = () => {
	cy.mount(
		<div className='popup-root'>
			<WalkthroughStepAutoSwitch onNext={cy.stub().as('next')} onBack={cy.stub().as('back')} />
		</div>,
	);
};

const watchedCard = (options?: Partial<Cypress.Timeoutable>) => cy.get('.walkthrough-switch-cards > [data-watched="true"] .game-card', options);
const shownCaption = () => cy.get('.walkthrough-caption.is-shown');

const outlineHugs = (index: number) => cy.get('.walkthrough-switch-cards').should($cards => {
	const outline = $cards.find('.walkthrough-switch-watch')[0]!.getBoundingClientRect();
	const card = $cards.children().eq(index)[0]!.getBoundingClientRect();
	expect(Math.abs(outline.top + 3 - card.top), 'outline top').to.be.lessThan(1);
	expect(Math.abs(outline.bottom - 3 - card.bottom), 'outline bottom').to.be.lessThan(1);
});

describe('walkthroughStepAutoSwitch', () => {
	afterEach(() => emulateReducedMotion(false));

	it('starts on Knicks at Hawks while Spurs at Nuggets heats up', () => {
		mountStep();
		watchedCard().should('contain.text', 'NY').and('contain.text', 'ATL');
		shownCaption().should('have.text', en.stepAutoSwitch.watching);
		outlineHugs(0);
	});

	it('moves the tab to Spurs at Nuggets once the replay reaches the switch', () => {
		mountStep();
		watchedCard({ timeout: switchPlayMs + 3000 }).should('contain.text', 'SA').and('contain.text', 'DEN');
		shownCaption().should('have.text', en.stepAutoSwitch.switched);
		outlineHugs(1);
	});

	it('plays the real replay, so the scores move', () => {
		mountStep();
		cy.get('.walkthrough-switch-cards > :nth-child(2)').invoke('text').then(start => {
			cy.get('.walkthrough-switch-cards > :nth-child(2)', { timeout: switchPlayMs }).should('not.have.text', start);
		});
	});

	it('lands on the switched state as a still under reduced motion', () => {
		emulateReducedMotion(true);
		mountStep();
		watchedCard().should('contain.text', 'DEN');
		shownCaption().should('have.text', en.stepAutoSwitch.switched);
	});

	it('moves on mid-replay without making anyone wait', () => {
		mountStep();
		cy.contains('button', en.stepAutoSwitch.next).click();
		cy.get('@next').should('have.been.calledOnce');
		cy.contains('button', en.stepAutoSwitch.back).click();
		cy.get('@back').should('have.been.calledOnce');
	});
});
