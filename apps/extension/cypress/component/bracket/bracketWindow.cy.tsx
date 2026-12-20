import { cfpBracket, cfpFiestaId, fiestaPreGame } from '../../fixtures/brackets';
import { mountBracket, trackCell } from '../../fixtures/mountBracket';

const expectShown = (labels: string[]) => cy.get('.bk-label.is-in').should($labels => {
	expect([...$labels].map(label => label.textContent)).to.deep.equal(labels);
});

const dragFrom = (selector: string, fromX: number, toX: number, y: number) => {
	cy.get(selector).trigger('pointerdown', { clientX: fromX, clientY: y, button: 0, pointerId: 1, force: true });
	cy.get('.bk-track').trigger('pointermove', { clientX: (fromX + toX) / 2, clientY: y, pointerId: 1, force: true });
	cy.get('.bk-track').trigger('pointermove', { clientX: toX, clientY: y, pointerId: 1, force: true });
	cy.get('.bk-track').trigger('pointerup', { clientX: toX, clientY: y, pointerId: 1, force: true });
};

describe('the round window', () => {
	beforeEach(() => {
		mountBracket({ bracket: cfpBracket, origin: fiestaPreGame, focusGameId: cfpFiestaId });
	});

	it('opens on the game’s round and the next, two rounds wide', () => {
		expectShown(['QF', 'SF']);
		cy.get('.bk-window').should('have.attr', 'aria-valuetext', 'Quarterfinals to Semifinals');
	});

	it('pans a round when its body is dragged one cell over, and snaps there', () => {
		trackCell(1).then(({ x, y, width }) => dragFrom('.bk-window', x + 4, x + 4 + width * 0.8, y));
		expectShown(['SF', 'F']);
		cy.get('.bk-window').should('have.attr', 'aria-valuenow', '3');
	});

	it('follows the pointer mid-drag before snapping', () => {
		trackCell(1).then(({ x, y, width }) => {
			cy.get('.bk-window').trigger('pointerdown', { clientX: x, clientY: y, button: 0, pointerId: 1, force: true });
			cy.get('.bk-track').trigger('pointermove', { clientX: x - width * 0.6, clientY: y, pointerId: 1, force: true });
			cy.get('.bk-window').should($window => {
				expect($window).to.have.class('is-grabbed');
				const track = $window.parent()[0]!.getBoundingClientRect();
				const left = $window[0]!.getBoundingClientRect().left - track.left;
				expect(left / width, 'window start in rounds').to.be.closeTo(0.4, 0.05);
			});
			cy.get('.bk-track').trigger('pointerup', { clientX: x - width * 0.6, clientY: y, pointerId: 1, force: true });
			expectShown(['Rd 1', 'QF']);
		});
	});

	it('widens from its right end and narrows from its left', () => {
		cy.get('.bk-handle.is-end').then($handle => {
			const box = $handle[0]!.getBoundingClientRect();
			trackCell(0).then(({ width }) => dragFrom('.bk-handle.is-end', box.left + 3, box.left + 3 + width, box.top + box.height / 2));
		});
		expectShown(['QF', 'SF', 'F']);
		cy.get('.bk-handle.is-start').then($handle => {
			const box = $handle[0]!.getBoundingClientRect();
			trackCell(0).then(({ width }) => dragFrom('.bk-handle.is-start', box.left + 3, box.left + 3 + width, box.top + box.height / 2));
		});
		expectShown(['SF', 'F']);
	});

	it('jumps to a round tapped outside the window', () => {
		trackCell(3).then(({ x, y, offsetX, offsetY }) => cy.get('.bk-track').trigger('pointerdown', offsetX, offsetY, { clientX: x, clientY: y, button: 0, pointerId: 1 }));
		expectShown(['SF', 'F']);
		trackCell(0).then(({ x, y, offsetX, offsetY }) => cy.get('.bk-track').trigger('pointerdown', offsetX, offsetY, { clientX: x, clientY: y, button: 0, pointerId: 1 }));
		expectShown(['Rd 1', 'QF']);
	});

	it('never shrinks below one round or past the last one', () => {
		cy.get('.bk-handle.is-end').then($handle => {
			const box = $handle[0]!.getBoundingClientRect();
			trackCell(0).then(({ width }) => dragFrom('.bk-handle.is-end', box.left + 3, box.left - width * 3, box.top + box.height / 2));
		});
		expectShown(['QF']);
		cy.get('.bk-handle.is-end').then($handle => {
			const box = $handle[0]!.getBoundingClientRect();
			trackCell(0).then(({ width }) => dragFrom('.bk-handle.is-end', box.left + 3, box.left + width * 6, box.top + box.height / 2));
		});
		expectShown(['QF', 'SF', 'F']);
	});
});

describe('the round window from the keyboard', () => {
	beforeEach(() => {
		mountBracket({ bracket: cfpBracket, origin: fiestaPreGame, focusGameId: cfpFiestaId });
	});

	it('is a labelled slider with a hint and a readable range', () => {
		cy.get('.bk-window')
			.should('have.attr', 'role', 'slider')
			.and('have.attr', 'tabindex', '0')
			.and('have.attr', 'aria-label', 'Rounds on screen')
			.and('have.attr', 'aria-valuemin', '1')
			.and('have.attr', 'aria-valuemax', '4');
		cy.get('.bk-window').invoke('attr', 'aria-describedby').then(id => {
			cy.get(`#${id}`).should('contain.text', 'arrow keys');
		});
	});

	it('moves with the arrow keys and resizes with Shift', () => {
		cy.get('.bk-window').trigger('keydown', { key: 'ArrowRight' });
		expectShown(['SF', 'F']);
		cy.get('.bk-window').trigger('keydown', { key: 'ArrowRight' });
		expectShown(['SF', 'F']);
		cy.get('.bk-window').trigger('keydown', { key: 'ArrowLeft', shiftKey: true });
		expectShown(['SF']);
		cy.get('.bk-window').should('have.attr', 'aria-valuetext', 'Semifinals');
		cy.get('.bk-window').trigger('keydown', { key: 'ArrowRight', shiftKey: true });
		cy.get('.bk-window').trigger('keydown', { key: 'ArrowRight', shiftKey: true });
		expectShown(['QF', 'SF', 'F']);
		cy.get('.bk-window').trigger('keydown', { key: 'Home' });
		expectShown(['Rd 1', 'QF', 'SF']);
		cy.get('.bk-window').trigger('keydown', { key: 'End' });
		expectShown(['QF', 'SF', 'F']);
	});

	it('leaves the page’s own keys alone', () => {
		cy.get('.bk-window').then($window => {
			const event = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
			$window[0]!.dispatchEvent(event);
			expect(event.defaultPrevented).to.equal(false);
		});
	});

	it('settles with the shared motion', () => {
		cy.get('.bk-window').trigger('keydown', { key: 'ArrowRight' });
		cy.get('.bk-field').should('have.class', 'is-settling');
		cy.get('.bk-field .bk-card').first().should($card => {
			expect(getComputedStyle($card[0]!).transitionDuration).to.contain('0.24s');
		});
		cy.get('.bk-rounds').should('have.class', 'is-settling');
		cy.get('.bk-field').should('not.have.class', 'is-settling');
	});
});

describe('the round window under reduced motion', () => {
	afterEach(() => {
		cy.then(() => Cypress.automation('remote:debugger:protocol', { command: 'Emulation.setEmulatedMedia', params: { features: [] } }));
	});

	// Quirk: Chrome's own media emulation, since a media query cannot be exercised from the page.
	it('jumps straight to the new rounds', () => {
		cy.wrap(Cypress.automation('remote:debugger:protocol', {
			command: 'Emulation.setEmulatedMedia',
			params: { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] },
		}));
		mountBracket({ bracket: cfpBracket, origin: fiestaPreGame, focusGameId: cfpFiestaId });
		cy.get('.bk-window').trigger('keydown', { key: 'ArrowRight' });
		cy.get('.bk-field').should('have.class', 'is-settling');
		cy.get('.bk-field .bk-card').first().should($card => {
			expect(getComputedStyle($card[0]!).transitionProperty).to.equal('none');
		});
		cy.get('.bk-window').should($window => {
			expect(getComputedStyle($window[0]!).transitionProperty).to.equal('none');
		});
	});
});
