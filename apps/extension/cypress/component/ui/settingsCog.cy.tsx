import { PopupHeader } from '@arenaswap/ui/src/components/popupChrome';

const mountHeader = (interactive = true) => {
	cy.viewport(320, 560);
	cy.mount(
		<div className='popup-container'>
			<PopupHeader enabled interactive={interactive} onToggleEnabled={cy.stub()} onOpenSettings={cy.stub()} onStartTour={cy.stub()} />
		</div>,
	);
};

const glyphTransform = (selector: string) =>
	cy.get(selector).then(([icon]: JQuery<HTMLElement>) => getComputedStyle(icon, '::before').transform);

const quarterTurn = 'matrix(0, 1, -1, 0, 0, 0)';

describe('the settings cog', () => {
	it('turns a quarter when the button takes focus and nothing else moves', () => {
		mountHeader();
		glyphTransform('.bi-gear-fill').should('equal', 'none');
		cy.get('.bi-gear-fill').parent().then(([button]: JQuery<HTMLElement>) => {
			const resting = button.getBoundingClientRect();
			button.focus();
			const turned = button.getBoundingClientRect();
			expect(turned.x).to.equal(resting.x);
			expect(turned.width).to.equal(resting.width);
			expect(turned.height).to.equal(resting.height);
		});
		cy.get('.bi-gear-fill').should(([icon]: JQuery<HTMLElement>) => {
			expect(getComputedStyle(icon, '::before').transform).to.equal(quarterTurn);
		});

		cy.get('.bi-question-circle').parent().focus();
		glyphTransform('.bi-question-circle').should('equal', 'none');
	});

	// Quirk: Chrome's own media emulation, because a `prefers-reduced-motion` block cannot be exercised
	// from the page.
	it('holds still for a reader who asked for less motion', () => {
		cy.wrap(Cypress.automation('remote:debugger:protocol', {
			command: 'Emulation.setEmulatedMedia',
			params: { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] },
		}));
		mountHeader();
		cy.get('.bi-gear-fill').parent().focus();
		glyphTransform('.bi-gear-fill').should('equal', 'none');
		cy.then(() => Cypress.automation('remote:debugger:protocol', {
			command: 'Emulation.setEmulatedMedia',
			params: { features: [] },
		}));
	});

	// Quirk: A disabled button still matches `:hover`.
	it('stays inert on a header that is only being shown', () => {
		mountHeader(false);
		cy.get('.bi-gear-fill').parent().should(([button]: JQuery<HTMLElement>) => {
			expect(button.matches('.popup-settings-button:not(:disabled)')).to.equal(false);
		});
		mountHeader();
		cy.get('.bi-gear-fill').parent().should(([button]: JQuery<HTMLElement>) => {
			expect(button.matches('.popup-settings-button:not(:disabled)')).to.equal(true);
		});
	});
});
