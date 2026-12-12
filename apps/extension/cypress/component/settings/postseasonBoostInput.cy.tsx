import PostseasonBoostInput from '../../../entrypoints/popup/components/postseasonBoostInput';

describe('PostseasonBoostInput', () => {

	it('shows the current value with its unit as the field\'s description', () => {
		cy.mount(<PostseasonBoostInput value={10} onChange={() => {}} />);
		cy.get('#postseasonBoostInput').should('have.value', '10');
		cy.get('#postseasonBoostInput').closest('.form-adorn').find('.form-adorn-text').should('have.text', 'pts max');
		cy.get('#postseasonBoostInput').invoke('attr', 'aria-describedby').then(id => {
			cy.get(`#${id}`).should('have.text', 'pts max');
		});
	});

	it('commits once after typing pauses, and at once on blur', () => {
		const spy = cy.spy().as('onChange');
		cy.clock();
		cy.mount(<PostseasonBoostInput value={0} onChange={spy} />);
		cy.get('#postseasonBoostInput').type('100');
		cy.get('@onChange').should('not.have.been.called');
		cy.tick(399);
		cy.get('@onChange').should('not.have.been.called');
		cy.tick(1);
		cy.get('@onChange').should('have.been.calledOnceWith', 100);
		cy.get('#postseasonBoostInput').type('{selectall}42').blur();
		cy.get('@onChange').should('have.been.calledWith', 42).and('have.been.calledTwice');
	});

	it('clamps negative values to 0', () => {
		const spy = cy.spy().as('onChange');
		cy.mount(<PostseasonBoostInput value={3} onChange={spy} />);
		cy.get('#postseasonBoostInput').clear().type('-2').blur();
		cy.get('@onChange').should('have.been.calledWith', 0);
	});
});
