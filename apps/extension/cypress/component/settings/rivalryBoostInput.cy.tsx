import RivalryBoostInput from '../../../entrypoints/popup/components/rivalryBoostInput';

describe('RivalryBoostInput', () => {

	it('shows the current value with its unit as the field\'s description', () => {
		cy.mount(<RivalryBoostInput value={10} onChange={() => {}} />);
		cy.get('#rivalryBoostInput').should('have.value', '10');
		cy.get('#rivalryBoostInput').closest('.form-adorn').find('.form-adorn-text').should('have.text', 'pts max');
		cy.get('#rivalryBoostInput').invoke('attr', 'aria-describedby').then(id => {
			cy.get(`#${id}`).should('have.text', 'pts max');
		});
	});

	it('commits once after typing pauses, and at once on blur', () => {
		const spy = cy.spy().as('onChange');
		cy.clock();
		cy.mount(<RivalryBoostInput value={0} onChange={spy} />);
		cy.get('#rivalryBoostInput').type('100');
		cy.get('@onChange').should('not.have.been.called');
		cy.tick(399);
		cy.get('@onChange').should('not.have.been.called');
		cy.tick(1);
		cy.get('@onChange').should('have.been.calledOnceWith', 100);
		cy.get('#rivalryBoostInput').type('{selectall}42').blur();
		cy.get('@onChange').should('have.been.calledWith', 42).and('have.been.calledTwice');
	});

	it('clamps negative values to 0', () => {
		const spy = cy.spy().as('onChange');
		cy.mount(<RivalryBoostInput value={3} onChange={spy} />);
		cy.get('#rivalryBoostInput').clear().type('-2').blur();
		cy.get('@onChange').should('have.been.calledWith', 0);
	});
});
