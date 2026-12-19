// Quirk: The import makes the file a module, without which the JSX below compiles to a require()
// call and the spec fails before any test runs.
import '../../../assets/guide.scss';

const mountDrawer = (closing = false) => {
	cy.viewport(1280, 800);
	cy.mount(
		<div className='guide-page'>
			<div className='guide-main'>
				<div className='guide-scroller' />
				<dialog open className='guide-drawer' data-closing={closing ? 'true' : undefined}>
					<div className='popup-container'>detail</div>
				</dialog>
			</div>
		</div>,
	);
};

// Quirk: A transform counts towards scrollable overflow, so a drawer parked off the right edge by
// `translateX(100%)` gives the whole page a sideways scrollbar until it lands.
const freezeAt = (drawer: HTMLElement, frame: 'first' | 'last') => {
	drawer.getAnimations().forEach(animation => {
		animation.pause();
		animation.currentTime = frame === 'first' ? 0 : animation.effect!.getComputedTiming().endTime as number;
	});
};

describe('the guide detail drawer', () => {
	it('fills the tab beside the grid at the width the detail screen is designed against', () => {
		mountDrawer();
		cy.get('.guide-drawer .popup-container').then(([inner]: JQuery<HTMLElement>) => {
			const height = inner.getBoundingClientRect().height;
			expect(height).to.be.greaterThan(560);
			const drawer = inner.closest('.guide-drawer')!.getBoundingClientRect();
			expect(Math.round(height)).to.equal(Math.round(drawer.height));
			expect(Math.round(inner.getBoundingClientRect().width)).to.equal(320);
		});
		cy.get('.guide-drawer').should(([drawer]: JQuery<HTMLElement>) => {
			expect(drawer!.getBoundingClientRect().right).to.be.closeTo(1280, 0.5);
		});
	});

	it('never scrolls the page sideways through the slide in or out', () => {
		mountDrawer();
		cy.get('.guide-drawer').then(([drawer]: JQuery<HTMLElement>) => {
			const animations = drawer.getAnimations();
			expect(animations.length, 'the open drawer has a running animation').to.be.greaterThan(0);
			expect(parseFloat(getComputedStyle(drawer).animationDuration)).to.be.greaterThan(0);
			freezeAt(drawer, 'first');
			const root = document.documentElement;
			expect(root.scrollWidth).to.be.at.most(root.clientWidth);
		});

		cy.then(() => mountDrawer(true));
		cy.get('.guide-drawer').then(([drawer]: JQuery<HTMLElement>) => {
			expect(drawer.getAnimations().length, 'the closing drawer has a running animation').to.be.greaterThan(0);
			const style = getComputedStyle(drawer);
			expect(parseFloat(style.animationDuration)).to.be.greaterThan(0);
			expect(style.animationFillMode).to.equal('forwards');
			freezeAt(drawer, 'last');
			const root = document.documentElement;
			expect(root.scrollWidth).to.be.at.most(root.clientWidth);
		});
	});

	// Quirk: Chrome's own media emulation, since a media query cannot be exercised from the page.
	it('does not animate under reduced motion, opening or closing', () => {
		cy.wrap(Cypress.automation('remote:debugger:protocol', {
			command: 'Emulation.setEmulatedMedia',
			params: { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] },
		}));
		mountDrawer();
		cy.get('.guide-drawer').should(([drawer]: JQuery<HTMLElement>) => {
			expect(getComputedStyle(drawer).animationName).to.equal('none');
		});
		mountDrawer(true);
		cy.get('.guide-drawer').should(([drawer]: JQuery<HTMLElement>) => {
			expect(getComputedStyle(drawer).animationName).to.equal('none');
		});
		cy.then(() => Cypress.automation('remote:debugger:protocol', {
			command: 'Emulation.setEmulatedMedia',
			params: { features: [] },
		}));
	});
});
