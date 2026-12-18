import { PopupHeader } from '@arenaswap/ui/src/components/popupChrome';
import { loadFontsUsedIn } from '../../support/safetyNet/containment';
import { inEveryLocale } from '../../support/safetyNet/locales';
import { mountInPopup } from '../../support/safetyNet/mountInPopup';

const mountHeader = (props: { interactive?: boolean; onOpenGuide?: () => void } = {}) => {
	const { interactive = true, onOpenGuide = cy.stub().as('onOpenGuide') } = props;
	cy.viewport(320, 560);
	cy.mount(
		<div className='popup-container'>
			<PopupHeader enabled interactive={interactive} onToggleEnabled={cy.stub()} onOpenSettings={cy.stub()} onStartTour={cy.stub()} onOpenGuide={onOpenGuide} />
		</div>,
	);
};

describe('the guide button', () => {
	it('works in a live header: opens the guide, does not inherit the cog spin and stays clear of the enable switch', () => {
		mountHeader();
		cy.get('.bi-calendar-week').parent().click();
		cy.get('@onOpenGuide').should('have.been.calledOnce');

		cy.get('.bi-calendar-week').parent().focus();
		cy.get('.bi-calendar-week').should(([icon]: JQuery<HTMLElement>) => {
			expect(getComputedStyle(icon, '::before').transform).to.equal('none');
		});

		cy.get('.bi-calendar-week').parent().then(([guide]: JQuery<HTMLElement>) => {
			cy.get('.switch').then(([toggle]: JQuery<HTMLElement>) => {
				expect(guide.getBoundingClientRect().right).to.be.lessThan(toggle.getBoundingClientRect().left);
			});
		});
	});

	it('is absent when no handler is supplied and inert on a header that is only being shown', () => {
		cy.viewport(320, 560);
		cy.mount(
			<div className='popup-container'>
				<PopupHeader enabled onToggleEnabled={cy.stub()} onOpenSettings={cy.stub()} onStartTour={cy.stub()} />
			</div>,
		);
		cy.get('.bi-calendar-week').should('not.exist');
		cy.get('.bi-question-circle').should('exist');
		cy.get('.bi-gear-fill').should('exist');

		cy.then(() => mountHeader({ interactive: false }));
		cy.get('.bi-calendar-week').parent()
			.should('be.disabled')
			.and('have.attr', 'tabindex', '-1');
	});

	inEveryLocale('keeps the fullest header inside the 320px popup beside the wordmark', locale => {
		mountInPopup(
			<PopupHeader enabled onToggleEnabled={cy.stub()} onOpenSettings={cy.stub()} onStartTour={cy.stub()} onOpenGuide={cy.stub()} onBossButton={cy.stub()} bossShortcut='Alt+Shift+X' />,
			locale,
		);
		cy.get('.popup-header').then(([header]: JQuery<HTMLElement>) => loadFontsUsedIn(header!));
		cy.get('.popup-header').should(([header]: JQuery<HTMLElement>) => {
			const edge = header!.getBoundingClientRect().right + 0.5;
			expect(header!.scrollWidth, `${locale.folder} does not overflow the header`).to.be.at.most(header!.clientWidth);

			const controls = [...header!.querySelectorAll<HTMLElement>('button, .switch')]
				.map(control => control.getBoundingClientRect())
				.toSorted((first, second) => first.left - second.left);
			controls.forEach(box => expect(box.right, `${locale.folder} keeps every control inside the header`).to.be.at.most(edge));
			controls.slice(1).forEach((box, index) => {
				expect(controls[index]!.right, `${locale.folder} does not overlap two controls`).to.be.at.most(box.left + 0.5);
			});

			const logo = header!.querySelector('.arenaswap-logo')!.getBoundingClientRect();
			expect(logo.width, `${locale.folder} leaves the wordmark room`).to.be.greaterThan(0);
			expect(logo.right, `${locale.folder} does not cover the wordmark`).to.be.at.most(controls[0]!.left + 0.5);

			const guide = header!.querySelector('.bi-calendar-week')!.parentElement!.getBoundingClientRect();
			expect(guide.right, `${locale.folder} keeps the guide button before the switch`).to.be.lessThan(header!.querySelector('.switch')!.getBoundingClientRect().left);
		});
	});
});
