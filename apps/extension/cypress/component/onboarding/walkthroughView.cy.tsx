import WalkthroughView from '../../../entrypoints/popup/components/walkthrough/walkthroughView';
import de from '../../../locales/de.json';
import en from '../../../locales/en.json';
import es from '../../../locales/es.json';
import fil from '../../../locales/fil.json';
import fr from '../../../locales/fr.json';
import itLocale from '../../../locales/it.json';
import ja from '../../../locales/ja.json';
import ko from '../../../locales/ko.json';
import ptBR from '../../../locales/pt_BR.json';
import ptPT from '../../../locales/pt_PT.json';
import zhCN from '../../../locales/zh_CN.json';
import zhTW from '../../../locales/zh_TW.json';

const locales = { de, en, es, fil, fr, it: itLocale, ja, ko, pt_BR: ptBR, pt_PT: ptPT, zh_CN: zhCN, zh_TW: zhTW };

const primary = 'button.btn-solid.theme-primary';
const maxClicks = 40;

const nextUntil = (title: string, clicks = 0): void => {
	cy.get('body').then($body => {
		if ($body.find('[data-step-title]').text() === title) return;
		expect(clicks, `clicks before reaching "${title}"`).to.be.lessThan(maxClicks);
		cy.get(primary).last().click({ force: true });
		nextUntil(title, clicks + 1);
	});
};

const walkTo = (title: string) => {
	cy.mount(<WalkthroughView onComplete={() => {}} />);
	nextUntil(title);
};

const stepTitles = [
	en.stepToggle.title,
	en.stepTabAssign.title,
	en.stepAutoSwitch.title,
	en.stepGameDetail.title,
	en.stepSettings.title,
	en.stepFullScreen.title,
	en.stepReAccess.title,
];

describe('walkthroughView step navigation', () => {
	it('opens on step 1 with the real popup header', () => {
		cy.mount(<WalkthroughView onComplete={() => {}} />);
		cy.contains('Step 1 of 9').should('exist');
		cy.contains(en.stepToggle.title).should('exist');
		cy.get('.popup-header svg.arenaswap-logo').should('exist');
		cy.get('.popup-header .popup-settings-button').should('have.length', 4).and('be.disabled');
		cy.get('.popup-header .popup-settings-button[aria-label="' + en.main.tourButton + '"]').should('exist');
	});

	it('advances to step 2 when Next is clicked', () => {
		cy.mount(<WalkthroughView onComplete={() => {}} />);
		cy.contains('button', 'Next').click();
		cy.contains('Step 2 of 9').should('exist');
		cy.contains('Meet PowerScore').should('exist');
	});

	it('goes back to step 1 from step 2', () => {
		cy.mount(<WalkthroughView onComplete={() => {}} />);
		cy.contains('button', 'Next').click();
		cy.contains('button', 'Back').click();
		cy.contains('Step 1 of 9').should('exist');
	});

	it('walks every step in order, one stepper position at a time', () => {
		cy.mount(<WalkthroughView onComplete={() => {}} />);
		const positions: number[] = [];
		const record = () => cy.get('.flow-stepper .stepper-item.is-current').then($current => {
			positions.push($current.index() + 1);
		});
		record();
		stepTitles.slice(1).forEach(title => {
			nextUntil(title);
			record();
		});
		cy.then(() => {
			expect(positions.at(0)).to.equal(1);
			expect(positions.at(-1)).to.equal(9);
			expect(new Set(positions).size).to.equal(stepTitles.length);
			expect(positions).to.deep.equal(positions.toSorted((a, b) => a - b));
		});
	});

	it('reaches step 3 from step 2 and returns to its last sub-step', () => {
		walkTo(en.stepTabAssign.title);
		cy.contains('Step 4 of 9').should('exist');
		cy.contains('button', 'Back').click();
		cy.contains('Step 3 of 9').should('exist');
		cy.get(primary).last().click({ force: true });
		cy.contains('Step 4 of 9').should('exist');
	});

	it('goes back from step 3 onto the last PowerScore sub-step', () => {
		cy.mount(<WalkthroughView onComplete={() => {}} />);
		cy.contains('button', 'Next').click();
		const atStepThree = (clicks = 0): void => {
			cy.get('body').then($body => {
				if ($body.text().includes('Step 3 of 9')) return;
				expect(clicks).to.be.lessThan(maxClicks);
				cy.get(primary).last().click({ force: true });
				atStepThree(clicks + 1);
			});
		};
		atStepThree();
		cy.contains('button', 'Back').click();
		cy.contains('Step 2 of 9').should('exist');
		cy.get(primary).last().click({ force: true });
		cy.contains('Step 3 of 9').should('exist');
	});

	it('puts Watch It Work after linking tabs and drops Leagues & Favorites', () => {
		cy.mount(<WalkthroughView onComplete={() => {}} />);
		const seen: string[] = [];
		stepTitles.slice(1).forEach(title => {
			nextUntil(title);
			cy.get('[data-step-title]').then($title => { seen.push($title.text()); });
		});
		cy.then(() => {
			expect(seen).to.not.include('Leagues & Favorites');
			expect(seen).to.deep.equal(stepTitles.slice(1));
		});
	});

	it('finishes the tour from step 9 without a second finish screen', () => {
		const spy = cy.spy().as('onComplete');
		cy.mount(<WalkthroughView onComplete={spy} />);
		nextUntil(en.stepReAccess.title);
		cy.contains('Step 9 of 9').should('exist');
		cy.contains('button', 'Done').click();
		cy.get('@onComplete').should('have.been.calledOnce');
	});
});

describe('walkthroughView settings preview', () => {
	it('previews the leagues picked in onboarding', () => {
		cy.mount(<WalkthroughView onComplete={() => {}} leagues={['epl', 'mls']} />);
		nextUntil(en.stepSettings.title);
		cy.get('.league-toggle-row input[type="checkbox"]').then(boxes => [...boxes].map(box => box.id))
			.should('deep.equal', ['wt-league-epl', 'wt-league-mls']);
	});
});

describe('walkthroughView skip', () => {
	it('hands focus to each new step\'s title', () => {
		cy.mount(<WalkthroughView onComplete={() => {}} />);
		cy.contains('button', 'Next').click();
		cy.focused().should('have.attr', 'role', 'heading');
		cy.focused().should('have.text', 'Meet PowerScore');
	});

	it('leaves the tour from any step', () => {
		const spy = cy.spy().as('onComplete');
		cy.mount(<WalkthroughView onComplete={spy} />);
		cy.contains('button', 'Next').click();
		cy.contains('Step 2 of 9').should('exist');
		cy.contains('button', 'Skip tour').click();
		cy.get('@onComplete').should('have.been.calledOnce');
	});

	it('keeps clear of the stepper in every locale', () => {
		cy.viewport(320, 560);
		cy.mount(<WalkthroughView onComplete={() => {}} />);
		cy.document().its('fonts.ready');
		Object.entries(locales).forEach(([name, locale]) => {
			cy.get('.walkthrough-skip').then(([skip]: JQuery<HTMLElement>) => {
				const stepper = document.querySelector<HTMLElement>('.flow-stepper .stepper')!;
				skip.textContent = locale.walkthrough.skipTour;
				const frame = stepper.closest('.popup-container')!.getBoundingClientRect();
				const link = skip.getBoundingClientRect();
				const markers = stepper.getBoundingClientRect();
				expect(link.left, `skip clears the stepper in ${name}`).to.be.greaterThan(markers.right + 8);
				expect(link.right, `skip stays inside the popup in ${name}`).to.be.at.most(frame.right);
				expect(Math.abs((link.top + link.bottom) / 2 - (markers.top + markers.bottom) / 2), `skip sits on the stepper's line in ${name}`).to.be.lessThan(1);
			});
		});
	});

	it('moves the stepper along with the tour', () => {
		cy.mount(<WalkthroughView onComplete={() => {}} />);
		cy.get('.flow-stepper .stepper-item').should('have.length', 9);
		cy.get('.flow-stepper .stepper').should('have.attr', 'aria-hidden', 'true');
		cy.get('.flow-stepper .stepper-item').eq(0).should('have.class', 'is-current');
		cy.contains('button', 'Next').click();
		cy.get('.flow-stepper .stepper-item.active').should('have.length', 2);
		cy.get('.flow-stepper .stepper-item').eq(1).should('have.class', 'is-current');
		cy.get('.flow-stepper .stepper-item.is-current').should('have.length', 1);
	});
});

describe('walkthroughView step 1 interactive demo', () => {
	it('keeps the header buttons inert and the switch live', () => {
		cy.mount(<WalkthroughView onComplete={() => {}} />);
		cy.get('#wt-toggle-demo').should('not.be.disabled').and('be.checked');
		cy.get('.popup-header .popup-settings-button').each($button => expect($button).to.have.prop('disabled', true));
	});

	it('shows active status by default', () => {
		cy.mount(<WalkthroughView onComplete={() => {}} />);
		cy.contains(en.stepToggle.statusActive).should('exist');
	});

	it('toggles to paused when the demo checkbox is unchecked', () => {
		cy.mount(<WalkthroughView onComplete={() => {}} />);
		cy.get('#wt-toggle-demo').uncheck();
		cy.contains(en.stepToggle.statusPaused).should('exist');
	});

	it('toggles back to active when re-checked', () => {
		cy.mount(<WalkthroughView onComplete={() => {}} />);
		cy.get('#wt-toggle-demo').uncheck();
		cy.get('#wt-toggle-demo').check();
		cy.contains(en.stepToggle.statusActive).should('exist');
	});
});
