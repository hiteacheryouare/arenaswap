import WalkthroughStepAutoSwitch, { switchPlayMs } from '../../../entrypoints/popup/components/walkthrough/walkthroughStepAutoSwitch';
import en from '../../../locales/en.json';

const emulateReducedMotion = (on: boolean) => cy.wrap(Cypress.automation('remote:debugger:protocol', {
	command: 'Emulation.setEmulatedMedia',
	params: { features: on ? [{ name: 'prefers-reduced-motion', value: 'reduce' }] : [] },
}), { log: false });

const mountStep = () => {
	cy.mount(
		<div className='popup-root'>
			<WalkthroughStepAutoSwitch step={5} total={9} onNext={cy.stub().as('next')} onBack={cy.stub().as('back')} />
		</div>,
	);
};

const watchedCard = () => cy.get('.walkthrough-switch-cards > [data-watched="true"] .game-card');
const shownCaption = () => cy.get('.walkthrough-caption.is-shown');

const outlineHugs = (index: number) => cy.get('.walkthrough-switch-cards').should($cards => {
	const outline = $cards.find('.walkthrough-switch-watch')[0]!.getBoundingClientRect();
	const card = $cards.children().eq(index)[0]!.getBoundingClientRect();
	expect(Math.abs(outline.top + 3 - card.top), 'outline top').to.be.lessThan(1);
	expect(Math.abs(outline.bottom - 3 - card.bottom), 'outline bottom').to.be.lessThan(1);
});

describe('walkthroughStepAutoSwitch', () => {
	afterEach(() => emulateReducedMotion(false));

	it('switches the watched card from Knicks to Spurs as the replay plays, and the scores move', () => {
		cy.clock(Date.now(), ['requestAnimationFrame', 'cancelAnimationFrame', 'performance']);
		mountStep();
		watchedCard().should('contain.text', 'NY').and('contain.text', 'ATL');
		shownCaption().should('have.text', en.stepAutoSwitch.watching);
		outlineHugs(0);
		cy.contains('button', en.stepAutoSwitch.next).click();
		cy.get('@next').should('have.been.calledOnce');
		cy.contains('button', en.stepAutoSwitch.back).click();
		cy.get('@back').should('have.been.calledOnce');

		cy.get('.walkthrough-switch-cards > :nth-child(2)').invoke('text').then(start => {
			cy.tick(switchPlayMs + 100);
			watchedCard().should('contain.text', 'SA').and('contain.text', 'DEN');
			shownCaption().should('have.text', en.stepAutoSwitch.switched);
			outlineHugs(1);
			cy.get('.walkthrough-switch-cards > :nth-child(2)').should('not.have.text', start);
		});
	});

	it('lands on the switched state as a still under reduced motion', () => {
		emulateReducedMotion(true);
		mountStep();
		watchedCard().should('contain.text', 'DEN');
		shownCaption().should('have.text', en.stepAutoSwitch.switched);
	});
});
