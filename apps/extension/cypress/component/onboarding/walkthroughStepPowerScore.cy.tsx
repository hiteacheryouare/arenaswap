import { useState } from 'react';
import { signalPresentation } from '@arenaswap/ui/src/components/scoringModeMeta';
import WalkthroughStepPowerScore, { lastPowerScoreSubStep } from '../../../entrypoints/popup/components/walkthrough/walkthroughStepPowerScore';
import { filmSignals, filmTiming } from '../../../entrypoints/popup/components/walkthrough/walkthroughFilm';
import en from '../../../locales/en.json';
import { shippedLocales, withLocale } from '../../support/safetyNet/locales';

const emulateReducedMotion = (on: boolean) => cy.wrap(Cypress.automation('remote:debugger:protocol', {
	command: 'Emulation.setEmulatedMedia',
	params: { features: on ? [{ name: 'prefers-reduced-motion', value: 'reduce' }] : [] },
}), { log: false });

const signalLabel = (signal: keyof typeof signalPresentation) => {
	const [group, key] = signalPresentation[signal].labelKey.split('.') as [keyof typeof en, string];
	return (en[group] as Record<string, string>)[key];
};

const rgbOf = (hex: string) => [1, 3, 5].map(at => Number.parseInt(hex.slice(at, at + 2), 16));

const mountStep = (props: Partial<Parameters<typeof WalkthroughStepPowerScore>[0]> = {}) => {
	const onNext = cy.stub().as('next');
	const onBack = cy.stub().as('back');
	cy.mount(
		<div className='popup-root'>
			<div className='popup-view-shell'>
				<WalkthroughStepPowerScore onNext={onNext} onBack={onBack} {...props} />
			</div>
		</div>,
	);
};

const nextButton = () => cy.get('button.theme-primary');
const backButton = () => cy.get('button.theme-accent');
const shell = () => cy.get('.popup-view-shell');
const card = (signal: string) => cy.get(`.walkthrough-film-card[data-signal="${signal}"]`);
const narrationLine = (index: number, options?: Partial<Cypress.Timeoutable>) => cy.get('.walkthrough-film-line', options).eq(index, options);

const settledOn = (signal: string) => {
	card(signal).should('be.visible').and($card => expect(Number($card.css('opacity'))).to.be.greaterThan(0.99));
	shell().should('have.attr', 'data-buttons-on', signal).and('have.attr', 'data-stepper-on', signal);
};

const centerShows = (hex: string) => cy.get('canvas.walkthrough-film-canvas').should($canvas => {
	const canvas = $canvas[0] as HTMLCanvasElement;
	expect(Array.from(canvas.getContext('2d')!.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data.slice(0, 3))).to.deep.equal(rgbOf(hex));
});

const LeavingHarness = () => {
	const [shown, setShown] = useState(true);
	return (
		<div className='popup-root'>
			<button type='button' className='leave' onClick={() => setShown(false)}>leave</button>
			<div className='popup-view-shell'>
				{shown && <WalkthroughStepPowerScore onNext={() => {}} onBack={() => {}} initialSubStep={1} />}
			</div>
		</div>
	);
};

describe('walkthroughStepPowerScore', () => {
	afterEach(() => emulateReducedMotion(false));

	it('narrates the braid before anything is split out', () => {
		mountStep();
		cy.contains('[data-step-title]', en.stepPowerScore.title).should('be.visible');
		narrationLine(0).should('contain.text', en.stepPowerScore.filmGather).and($line => expect(Number($line.css('opacity'))).to.be.greaterThan(0.9));
		narrationLine(1, { timeout: filmTiming.blend + 3000 }).should('contain.text', en.stepPowerScore.filmMerge).and($line => expect(Number($line.css('opacity'))).to.be.greaterThan(0.9));
		shell().should('not.have.attr', 'data-buttons-on');
	});

	it('dives into each ray in turn, filling the screen with its color', () => {
		mountStep();
		filmSignals.forEach(signal => {
			nextButton().click();
			settledOn(signal.id);
			card(signal.id).find('h2').should('have.text', signalLabel(signal.id));
			card(signal.id).should('have.css', 'color', `rgb(${rgbOf(signal.ink).join(', ')})`);
			centerShows(signal.color);
			nextButton().should('have.css', 'background-color', `rgb(${rgbOf(signal.ink).join(', ')})`).and('have.css', 'color', `rgb(${rgbOf(signal.color).join(', ')})`);
		});
		nextButton().click();
		cy.get('@next').should('have.been.calledOnce');
	});

	it('pans through black between two rays instead of pulling out', () => {
		mountStep();
		nextButton().click();
		settledOn('lateGame');
		const seen = new Set<string>();
		nextButton().click();
		const watch = (remaining: number): void => {
			shell().then($shell => {
				seen.add($shell.attr('data-buttons-on') ?? 'black');
				if (remaining > 0 && $shell.attr('data-buttons-on') !== 'leadChanges') {
					cy.wait(16, { log: false });
					watch(remaining - 1);
				}
			});
		};
		watch(200);
		settledOn('leadChanges');
		cy.wrap(seen).should(passed => expect([...passed]).to.include.members(['lateGame', 'black', 'leadChanges']));
		cy.get('.walkthrough-film-card[data-signal="closeness"]').should('not.be.visible');
	});

	it('pulls back out to the split when going back from the first ray', () => {
		mountStep();
		nextButton().click();
		settledOn('lateGame');
		backButton().click();
		shell().should('not.have.attr', 'data-buttons-on');
		card('lateGame').should('not.be.visible');
		narrationLine(1).should('contain.text', en.stepPowerScore.filmMerge).and($line => expect(Number($line.css('opacity'))).to.be.greaterThan(0.9));
		backButton().click();
		cy.get('@back').should('have.been.calledOnce');
	});

	it('comes back onto the last ray from the step after it', () => {
		mountStep({ initialSubStep: lastPowerScoreSubStep });
		settledOn('comeback');
		centerShows(filmSignals.at(-1)!.color);
	});

	it('notes the mode when the reader scores with a different one', () => {
		mountStep({ modeId: 'blowouts' });
		narrationLine(1).find('.walkthrough-film-note').should('contain.text', 'Blowouts');
	});

	it('lets go of the button colors when it leaves', () => {
		cy.mount(<LeavingHarness />);
		settledOn('lateGame');
		cy.get('button.leave').click();
		cy.get('.walkthrough-film').should('not.exist');
		shell().should('not.have.attr', 'data-buttons-on');
		shell().should('not.have.attr', 'data-stepper-on');
	});

	it('shows stills under reduced motion', () => {
		emulateReducedMotion(true);
		mountStep();
		narrationLine(1).should('have.css', 'opacity', '1');
		nextButton().click();
		card('lateGame').should('have.css', 'opacity', '1');
		shell().should('have.attr', 'data-buttons-on', 'lateGame');
		centerShows(filmSignals[0]!.color);
	});
	for (const locale of shippedLocales) it(`fits every ray's copy above the buttons (${locale.folder})`, () => {
		cy.viewport(320, 560);
		cy.document().its('fonts').invoke('load', '750 30px "DM Sans"');
		filmSignals.forEach((signal, k) => {
			cy.mount(withLocale(locale, <div className='popup-root'><div className='popup-view-shell'><WalkthroughStepPowerScore onNext={() => {}} onBack={() => {}} initialSubStep={k + 1} /></div></div>));
			card(signal.id).should('be.visible').then($card => {
				const text = $card[0]!.getBoundingClientRect();
				const name = $card.find('h2')[0]!;
				const buttons = document.querySelector('.walkthrough-step-actions')!.getBoundingClientRect();
				expect(text.bottom, `${signal.id} clears the fade above the buttons`).to.be.at.most(buttons.top - 32);
				expect(name.scrollWidth, `${signal.id} name fits on its lines`).to.be.at.most(name.clientWidth + 1);
			});
		});
	});
});
