import GameBoostInput from '../../../entrypoints/popup/components/gameBoostInput';
import { captionContrast, contrastRatio } from '../../support/contrast';

describe('GameBoostInput', () => {
	it('draws a focus ring that reads on the card', () => {
		cy.mount(<GameBoostInput gameId='g1' currentBoost={0} onSetGameBoost={() => {}} />);
		cy.get('input[type="number"]').then(([input]: JQuery<HTMLInputElement>) => {
			const resting = getComputedStyle(input!).borderColor;
			cy.wrap(input).focus().should(([focused]: JQuery<HTMLElement>) => {
				const ring = getComputedStyle(focused!).borderColor;
				const card = getComputedStyle(focused!.closest('.game-detail-boost-section')!).backgroundColor;
				expect(ring).to.not.equal(resting);
				expect(contrastRatio(ring, card)).to.be.at.least(captionContrast);
			});
		});
	});

	it('commits typed boosts clamped to 0..100', () => {
		const spy = cy.spy().as('setBoost');
		cy.mount(<GameBoostInput gameId='g1' currentBoost={5} onSetGameBoost={spy} />);
		cy.get('input[type="number"]').clear().type('20');
		cy.get('@setBoost').should('have.been.calledWith', 'g1', 20);
		cy.get('input[type="number"]').clear().type('-3');
		cy.get('@setBoost').should('have.been.calledWith', 'g1', 0);
		cy.get('input[type="number"]').clear().type('99999');
		cy.get('@setBoost').should('have.been.calledWith', 'g1', 100);
	});

	it('commits spinner clicks in quick succession once', () => {
		const spy = cy.spy().as('setBoost');
		cy.clock();
		cy.mount(<GameBoostInput gameId='g1' currentBoost={5} onSetGameBoost={spy} />);
		cy.get('input[type="number"]').setInputValue(6).setInputValue(7).setInputValue(8);
		cy.get('@setBoost').should('not.have.been.called');
		cy.tick(400);
		cy.get('@setBoost').should('have.been.calledOnceWith', 'g1', 8);
	});

	it('saves a boost typed just before the popup closes', () => {
		const spy = cy.spy().as('setBoost');
		cy.clock();
		cy.mount(<GameBoostInput gameId='g1' currentBoost={5} onSetGameBoost={spy} />);
		cy.get('input[type="number"]').setInputValue(15);
		cy.window().then(win => win.dispatchEvent(new win.Event('pagehide')));
		cy.get('@setBoost').should('have.been.calledOnceWith', 'g1', 15);
	});

	it('can be emptied while retyping, and puts the saved value back if left empty', () => {
		const spy = cy.spy().as('setBoost');
		cy.mount(<GameBoostInput gameId='g1' currentBoost={10} onSetGameBoost={spy} />);
		cy.get('input[type="number"]').clear().should('have.value', '');
		cy.get('@setBoost').should('not.have.been.called');
		cy.get('input[type="number"]').type('5').should('have.value', '5');
		cy.get('@setBoost').should('have.been.calledWith', 'g1', 5);
		cy.get('input[type="number"]').clear().blur().should('have.value', '10');
	});
});
