import { bodyTextContrast, contrastRatio, luminanceOf } from '../../support/contrast';
import UpcomingDayPager from '../../../entrypoints/popup/components/upcomingDayPager';

const mountPager = (index: number, total: number, dayLabel = 'Tuesday, Sep 2') => {
	cy.viewport(320, 560);
	const onSelect = cy.stub().as('select');
	cy.mount(
		<div className='popup-container'>
			<UpcomingDayPager dayLabel={dayLabel} index={index} total={total} onSelect={onSelect} />
		</div>,
	);
};

describe('upcomingDayPager', () => {
	it('names the day, disables the arrows at the ends and reports the neighbouring day', () => {
		mountPager(0, 5);
		cy.get('[data-testid="upcoming-day-label"]').should('have.text', 'Tuesday, Sep 2');
		cy.get('[data-testid="upcoming-day-previous"]').should('be.disabled');
		cy.get('[data-testid="upcoming-day-next"]').should('not.be.disabled');

		mountPager(4, 5);
		cy.get('[data-testid="upcoming-day-next"]').should('be.disabled');
		cy.get('[data-testid="upcoming-day-previous"]').should('not.be.disabled');

		mountPager(0, 1, 'Today');
		cy.get('[data-testid="upcoming-day-previous"]').should('be.disabled');
		cy.get('[data-testid="upcoming-day-next"]').should('be.disabled');
		cy.get('[data-testid="upcoming-day-label"]').should('have.text', 'Today');

		mountPager(2, 5);
		cy.get('[data-testid="upcoming-day-next"]').click();
		cy.get('@select').should('have.been.calledWith', 3);
		cy.get('[data-testid="upcoming-day-previous"]').click();
		cy.get('@select').should('have.been.calledWith', 1);
	});

	it('holds the longest plausible day label inside the popup width', () => {
		mountPager(1, 7, 'Mittwoch, 10. Sept.');
		cy.get('[data-testid="upcoming-day-pager"]').then(([nav]: JQuery<HTMLElement>) => {
			expect(nav.scrollWidth).to.be.at.most(nav.clientWidth);
		});
		cy.get('[data-testid="upcoming-day-label"]').then(([label]: JQuery<HTMLElement>) => {
			expect(label.scrollWidth).to.be.at.most(label.clientWidth);
		});
	});

	it('keeps its arrows dark and its active day readable', () => {
		mountPager(0, 5);
		cy.get('.popup-container').then(([container]: JQuery<HTMLElement>) => {
			const surface = getComputedStyle(container).backgroundColor;
			cy.get('[data-testid="upcoming-day-previous"]').should('have.css', 'background-color', surface);
		});
		cy.get('[data-testid="upcoming-day-label"]').should(([label]: JQuery<HTMLElement>) => {
			const style = getComputedStyle(label);
			expect(contrastRatio(style.color, style.backgroundColor), 'active day on its fill').to.be.at.least(bodyTextContrast);
		});

		mountPager(2, 5);
		cy.get('[data-testid="upcoming-day-next"]').click();
		cy.get('[data-testid="upcoming-day-next"]').should(([arrow]: JQuery<HTMLElement>) => {
			const label = document.querySelector('[data-testid="upcoming-day-label"]')!;
			expect(luminanceOf(getComputedStyle(arrow).backgroundColor), 'focused arrow luminance').to.be.lessThan(0.1);
			expect(luminanceOf(getComputedStyle(arrow).backgroundColor)).to.be.lessThan(luminanceOf(getComputedStyle(label).backgroundColor));
		});
	});

	// Quirk: Bootstrap lifts the active day to z-index 3.
	it('lets an open tab menu on the card above paint over the active day', () => {
		cy.viewport(320, 560);
		cy.mount(
			<div className='popup-container'>
				<div className='game-card' style={{ height: '40px' }}>
					<div className='menu show' style={{ top: '100%', left: 0, right: 0, height: '120px' }}>menu</div>
				</div>
				<UpcomingDayPager dayLabel='Tuesday, Sep 2' index={1} total={3} onSelect={() => {}} />
			</div>,
		);
		cy.get('[data-testid="upcoming-day-label"]').then(([label]: JQuery<HTMLElement>) => {
			const box = label!.getBoundingClientRect();
			const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
			expect(top?.closest('.menu') ?? null, 'the open menu, not the pager').to.not.equal(null);
		});
	});
});
