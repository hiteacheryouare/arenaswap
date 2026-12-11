import { useEffect, useRef } from 'react';
import { PopupHeader } from '@arenaswap/ui/src/components/popupChrome';

const Harness = ({ startAt = 0 }: { startAt?: number }) => {
	const scroller = useRef<HTMLDivElement>(null);
	// Quirk: An inline callback ref is a new
	// function on every render, so React detaches and reattaches it each time — and a reattach that
	// reassigns `scrollTop` silently scrolls the list back to the top partway through a spec.
	useEffect(() => {
		if (scroller.current) scroller.current.scrollTop = startAt;
	}, [startAt]);
	return (
		<div className='popup-container' ref={scroller}>
			<PopupHeader scroller={scroller} enabled onToggleEnabled={cy.stub()} onOpenSettings={cy.stub()} onStartTour={cy.stub()} />
			<div style={{ height: '2000px' }} />
		</div>
	);
};

const mountList = (startAt = 0) => {
	cy.viewport(320, 560);
	cy.mount(<Harness startAt={startAt} />);
};

const scrollTo = (top: number) => cy.get('.popup-container').then(([node]: JQuery<HTMLElement>) => { node.scrollTop = top; node.dispatchEvent(new Event('scroll')); });

const surfaceAlpha = (header: HTMLElement) => {
	const parts = getComputedStyle(header).backgroundColor.match(/[\d.]+/g) as string[];
	return parts.length > 3 ? parseFloat(parts[3] as string) : 1;
};

const markShouldBe = (width: number) => cy.get('.arenaswap-logo').should(([mark]: JQuery<HTMLElement>) => {
	expect(parseFloat(String(mark.getAttribute('viewBox')).split(' ')[2])).to.be.closeTo(width, 0.5);
});

const expandedWidth = 1790;
const collapsedWidth = 503.76;

describe('the popup header', () => {
	it('collapses on scroll into a short opaque bar and expands again on the way back', () => {
		mountList();
		cy.get('.popup-header').should(([header]: JQuery<HTMLElement>) => {
			expect(getComputedStyle(header).position).to.equal('sticky');
			expect(surfaceAlpha(header), 'no surface at the top').to.equal(0);
		});
		markShouldBe(expandedWidth);
		cy.get('[data-wm="dot"]').should(([dot]: JQuery<HTMLElement>) => {
			expect(parseFloat(dot.getAttribute('rx') as string)).to.be.greaterThan(20);
		});
		cy.get('.popup-header').invoke('outerHeight').then(before => {
			scrollTo(1);
			cy.get('.popup-header').should(([header]: JQuery<HTMLElement>) => {
				expect(surfaceAlpha(header), 'a surface from the first pixel of scroll').to.equal(1);
			});

			scrollTo(200);
			markShouldBe(collapsedWidth);
			cy.get('.popup-header').should('have.class', 'is-condensed');
			cy.get('[data-wm="dot"]').should(([dot]: JQuery<HTMLElement>) => {
				expect(parseFloat(dot.getAttribute('rx') as string)).to.equal(0);
				expect(parseFloat(dot.getAttribute('stroke-width') as string)).to.equal(0);
			});
			cy.get('.arenaswap-logo').should(([mark]: JQuery<HTMLElement>) => {
				expect(mark.getBoundingClientRect().height).to.be.closeTo(26, 0.5);
			});
			cy.get('.popup-header').invoke('outerHeight').should('be.lessThan', (before as number) - 12);
			cy.get('.popup-header').should(([header]: JQuery<HTMLElement>) => {
				const list = header.parentElement as HTMLElement;
				expect(header.getBoundingClientRect().top, 'stays at the top of the list').to.be.closeTo(list.getBoundingClientRect().top, 1);
				expect(surfaceAlpha(header)).to.equal(1);
				expect(getComputedStyle(header).backdropFilter === 'none' || getComputedStyle(header).backdropFilter === '').to.equal(true);
			});

			scrollTo(0);
			markShouldBe(expandedWidth);
			cy.get('.popup-header').should(([header]: JQuery<HTMLElement>) => {
				expect(surfaceAlpha(header)).to.equal(0);
			});
		});
	});

	// Quirk: Chrome's scroll anchoring hands the ~19px a condensing bar loses straight back to `scrollTop`. Scrolling to 30
	// mid-transition used to land at 11, drop under the lower threshold, and reopen the header —
	// which grew the bar, moved the scroll back, and collapsed it again.
	it('holds the collapse through a scroll back to just above the threshold', () => {
		mountList();
		scrollTo(200);
		cy.get('.popup-header').should('have.class', 'is-condensed');
		scrollTo(30);
		cy.wait(600);
		cy.get('.popup-header').should('have.class', 'is-condensed');
		scrollTo(8);
		cy.get('.popup-header').should('not.have.class', 'is-condensed');
	});

	it('opens already condensed when the list was left partway down', () => {
		mountList(300);
		markShouldBe(collapsedWidth);
		cy.get('.popup-header').should('have.class', 'is-condensed');
	});

	it('keeps the mark on screen for every frame of the collapse', () => {
		mountList();
		scrollTo(200);
		const seen: number[] = [];
		cy.get('.arenaswap-logo').then(([mark]: JQuery<HTMLElement>) => {
			const tick = () => {
				seen.push(mark.getBoundingClientRect().width);
				if (seen.length < 30) requestAnimationFrame(tick);
			};
			requestAnimationFrame(tick);
		});
		cy.wait(700).then(() => {
			expect(seen.length).to.be.greaterThan(10);
			expect(Math.min(...seen)).to.be.greaterThan(0);
		});
	});
});
