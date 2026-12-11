const restBox = '0 0 1790 471';
const collapsedBox = '-36 -36 503.76 426.61';

const mark = () => cy.get('.nav-logo svg');

describe('the site header collapses its mark', () => {
	beforeEach(() => {
		cy.visit('/');
		mark().should('have.attr', 'viewBox', restBox);
	});

	it('collapses on scroll and restores on the way back', () => {
		mark().invoke('outerWidth').then(restWidth => {
			cy.scrollTo(0, 400);
			cy.get('#site-header').should('have.class', 'is-condensed');
			mark().should('have.attr', 'viewBox', collapsedBox);
			mark().invoke('outerWidth').should('be.lessThan', restWidth! / 2);

			cy.scrollTo(0, 0);
			cy.get('#site-header').should('not.have.class', 'is-condensed');
			mark().should('have.attr', 'viewBox', restBox);
			mark().invoke('outerWidth').should('be.closeTo', restWidth!, 3);
		});
	});

	it('never lets the a or the s leave the frame at any frame of the collapse', () => {
		const samples: { letter: string; width: number; inside: boolean }[] = [];
		cy.window().then(win => {
			const sample = () => {
				const svg = win.document.querySelector('.nav-logo svg')!;
				const frame = svg.getBoundingClientRect();
				(['a', 's'] as const).forEach(letter => {
					const box = svg.querySelector(`[data-wm="${letter}"]`)!.getBoundingClientRect();
					samples.push({ letter, width: box.width, inside: box.left > frame.left - 1 && box.right < frame.right + 1 });
				});
				if (svg.getAttribute('viewBox') !== collapsedBox) win.requestAnimationFrame(sample);
			};
			win.requestAnimationFrame(sample);
		});
		cy.scrollTo(0, 400);
		mark().should('have.attr', 'viewBox', collapsedBox);
		cy.then(() => {
			expect(samples.length, 'frames sampled during the collapse').to.be.greaterThan(4);
			samples.forEach(({ letter, width, inside }, index) => {
				expect(width, `${letter} has width at sample ${index}`).to.be.greaterThan(0);
				expect(inside, `${letter} is inside the frame at sample ${index}`).to.equal(true);
			});
		});
	});

	it('leaves the links room at the tightest desktop width', () => {
		cy.viewport(1200, 900);
		cy.scrollTo(0, 400);
		mark().should('have.attr', 'viewBox', collapsedBox);
		cy.get('.nav-row').then($row => {
			const logo = $row.find('.nav-logo')[0].getBoundingClientRect();
			const links = $row.find('.nav-desktop-links')[0].getBoundingClientRect();
			expect(logo.right, 'collapsed mark clear of the links').to.be.lessThan(links.left + 1);
		});
	});
});
