import { useState } from 'react';
import Crest from '@arenaswap/ui/src/components/crest';
import { bodyTextContrast, contrastRatio, luminanceOf } from '../../support/contrast';

const loadableLogo = `data:image/svg+xml,${encodeURIComponent(
	"<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64'><circle cx='32' cy='32' r='30' fill='#004C54'/></svg>",
)}`;

const brokenLogo = 'data:image/png;base64,bm90YXBuZw==';

const slowLogo = () => `/crest-test/${Cypress._.uniqueId('logo')}.png`;

const stallRequest = (url: string) => {
	cy.intercept('GET', url, {
		delay: 20000,
		statusCode: 200,
		headers: { 'content-type': 'image/svg+xml' },
		body: "<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64'/>",
	});
};

describe('Crest', () => {
	it('walks every logo state and holds one box through them', () => {
		const url = slowLogo();
		stallRequest(url);
		cy.mount(
			<>
				<Crest logo={url} abbreviation='PHI' className='team-crest' />
				<Crest logo={loadableLogo} abbreviation='PHI' className='team-crest' />
				<Crest logo={brokenLogo} abbreviation='PHI' className='team-crest' />
				<Crest abbreviation='PHI' className='team-crest' />
			</>,
		);

		cy.get('.crest').should('have.length', 4).each($crest => {
			const box = $crest[0].getBoundingClientRect();
			expect(box.width).to.equal(64);
			expect(box.height).to.equal(64);
		});
		cy.get('[data-crest-state="pending"]').should('have.css', 'background-color', 'rgb(248, 249, 250)');
		cy.get('[data-crest-state="pending"] .crest-initials').should('be.visible').and('have.text', 'PHI');
		cy.get('[data-crest-state="loaded"]').should('have.css', 'background-color', 'rgba(0, 0, 0, 0)');
		cy.get('[data-crest-state="loaded"] .crest-initials').should('not.be.visible');
		cy.get('[data-crest-state="loaded"] img').should('be.visible').and('have.css', 'object-fit', 'contain');
		cy.get('[data-crest-state="failed"] .crest-initials').should('be.visible').and('have.text', 'PHI');
		cy.get('[data-crest-state="failed"] img').should('not.be.visible');
		cy.get('[data-crest-state="missing"] .crest-initials').should('be.visible');
		cy.get('[data-crest-state="missing"] img').should('not.exist');

		const quietUrl = slowLogo();
		cy.then(() => stallRequest(quietUrl));
		cy.then(() => cy.mount(<Crest logo={quietUrl} abbreviation='PHI' className='gd-bar-logo' fallback='none' />));
		cy.get('.crest-initials').should('not.exist');
		cy.get('.crest').should('have.css', 'background-color', 'rgba(0, 0, 0, 0)').then($crest => {
			expect($crest[0].getBoundingClientRect().width).to.equal(18);
		});
	});

	it('settles a logo that finished loading before the handler was attached', () => {
		cy.window().then(win => new Promise<void>(resolve => {
			const warm = new win.Image();
			warm.addEventListener('load', () => resolve(), { once: true });
			warm.src = loadableLogo;
		}));
		cy.mount(<Crest logo={loadableLogo} abbreviation='PHI' className='team-crest' />);

		cy.get('.crest').should('have.attr', 'data-crest-state', 'loaded');
	});

	it('retries when the URL changes after a failure', () => {
		const Harness = () => {
			const [logo, setLogo] = useState(brokenLogo);
			return (
				<>
					<Crest logo={logo} abbreviation='PHI' className='team-crest' />
					<button type='button' onClick={() => setLogo(loadableLogo)}>swap</button>
				</>
			);
		};
		cy.mount(<Harness />);

		cy.get('.crest').should('have.attr', 'data-crest-state', 'failed');
		cy.contains('button', 'swap').click();
		cy.get('.crest').should('have.attr', 'data-crest-state', 'loaded');
	});

	it('scales the initials with the box, whatever unit sized it', () => {
		cy.mount(
			<>
				<Crest abbreviation='PHI' className='team-crest' />
				<span style={{ display: 'inline-block', width: 40, height: 40 }}>
					<Crest abbreviation='DAL' className='gd-atbat-face-crest' />
				</span>
			</>,
		);
		const ratio = (initials: string) => cy.contains('.crest-initials', initials).then($initials => {
			const crest = $initials.closest('.crest')[0]!;
			return parseFloat(getComputedStyle($initials[0]!).fontSize) / crest.getBoundingClientRect().width;
		});
		ratio('PHI').then(large => {
			ratio('DAL').then(small => {
				expect(small, 'the 40px crest sets its initials in the same proportion as the 64px one').to.be.closeTo(large, 0.01);
			});
		});
	});

	it('writes the placeholder in an ink that reads on its team colour, and keeps the neutral disc without a usable colour', () => {
		cy.mount(
			<>
				<Crest abbreviation='NAV' className='team-crest' teamColor='#0C2340' />
				<Crest abbreviation='GLD' className='team-crest' teamColor='#FFB81C' />
			</>,
		);
		for (const [initials, colour] of [['NAV', '#0C2340'], ['GLD', '#FFB81C']]) {
			cy.contains('.crest', initials).then($crest => {
				const style = getComputedStyle($crest[0]!);
				expect(luminanceOf(style.backgroundColor)).to.be.closeTo(luminanceOf(colour!), 0.001);
				expect(contrastRatio(style.color, style.backgroundColor), `${initials} ink on its colour`).to.be.at.least(bodyTextContrast);
			});
		}

		cy.then(() => cy.mount(<Crest abbreviation='PHI' className='team-crest' teamColor='navy' />));
		cy.get('.crest').should('have.css', 'background-color', 'rgb(248, 249, 250)');
	});

	it('names itself only when nothing else does', () => {
		cy.mount(<Crest logo={loadableLogo} abbreviation='PHI' label='Philadelphia Eagles' className='team-crest' />);
		cy.get('.crest').should('have.attr', 'role', 'img').and('have.attr', 'aria-label', 'Philadelphia Eagles');
		cy.get('.crest img').should('have.attr', 'alt', '');

		cy.mount(<Crest logo={loadableLogo} abbreviation='PHI' className='team-crest' />);
		cy.get('[role="img"]').should('not.exist');
	});
});
