import { useState } from 'react';
import LeagueOrderList from '../../../entrypoints/popup/components/leagueOrderList';
import { leagueOrder, moveLeague } from '../../../utils/leagueOrder';
import type { LeagueId } from '@arenaswap/core/types';

const defaultOrder: LeagueId[] = ['nba', 'nhl', 'mlb'];

const defaultProps = {
	order: defaultOrder,
	leagueLogos: {},
	disabled: false,
	onReorder: () => {},
	onReset: () => {},
};

describe('leagueOrderList', () => {
	it('lists the leagues in order, with the end arrows disabled', () => {
		cy.mount(<LeagueOrderList {...defaultProps} />);
		cy.get('.league-order-row').should('have.length', 3);
		cy.get('.league-order-label').eq(0).should('contain.text', 'NBA');
		cy.get('.league-order-label').eq(2).should('contain.text', 'MLB');
		cy.get('#league-order-up-nba').should('be.disabled');
		cy.get('#league-order-down-mlb').should('be.disabled');
		cy.get('#league-order-down-nba').should('not.be.disabled');
		cy.get('#league-order-up-mlb').should('not.be.disabled');
	});

	it('renders nothing when there is fewer than two leagues', () => {
		cy.mount(<LeagueOrderList {...defaultProps} order={['nba']} />);
		cy.get('.league-order-row').should('not.exist');
	});

	it('moves a league up and down with its arrows', () => {
		const onReorder = cy.spy().as('onReorder');
		cy.mount(<LeagueOrderList {...defaultProps} onReorder={onReorder} />);
		cy.get('#league-order-up-nhl').click();
		cy.get('@onReorder').should('have.been.calledWith', 1, 0);
		cy.get('#league-order-down-nhl').click();
		cy.get('@onReorder').should('have.been.calledWith', 1, 2);
	});

	it('disables every control when the component is disabled', () => {
		cy.mount(<LeagueOrderList {...defaultProps} disabled />);
		cy.get('#league-order-down-nba').should('be.disabled');
		cy.get('#league-order-up-nhl').should('be.disabled');
		cy.get('.league-order-row').first().should('not.have.attr', 'draggable', 'true');
	});

	it('shows the reset button once the order deviates from the default', () => {
		const onReset = cy.spy().as('onReset');
		cy.mount(<LeagueOrderList {...defaultProps} order={['mlb', 'nba', 'nhl']} onReset={onReset} />);
		cy.get('#leagueOrderReset').click();
		cy.get('@onReset').should('have.been.called');
	});

	it('reorders by drag and drop, marks the drop target, ignores a drop on itself', () => {
		const onReorder = cy.spy().as('onReorder');
		cy.mount(<LeagueOrderList {...defaultProps} onReorder={onReorder} />);
		const dataTransfer = new DataTransfer();
		cy.get('.league-order-row').eq(2).trigger('dragstart', { dataTransfer });
		cy.get('.league-order-row').eq(0).trigger('dragover', { dataTransfer });
		cy.get('.league-order-row').eq(0).trigger('drop', { dataTransfer });
		cy.get('@onReorder').should('have.been.calledWith', 2, 0).and('have.been.calledOnce');

		cy.get('.league-order-row').eq(0).trigger('dragstart', { dataTransfer });
		cy.get('.league-order-row').eq(0).should('have.class', 'is-dragging');
		cy.get('.league-order-row').eq(1).trigger('dragover', { dataTransfer });
		cy.get('.league-order-row').eq(1).should('have.class', 'is-drag-over');

		cy.get('.league-order-row').eq(1).trigger('dragstart', { dataTransfer });
		cy.get('.league-order-row').eq(1).trigger('drop', { dataTransfer });
		cy.get('@onReorder').should('have.been.calledOnce');
	});

	describe('keeping keyboard focus through a reorder', () => {
		const Reorderable = ({ initial }: { initial: LeagueId[] }) => {
			const [order, setOrder] = useState(initial);
			return (
				<LeagueOrderList
					{...defaultProps}
					order={order}
					onReorder={(from, to) => setOrder(current => moveLeague(current, from, to))}
					onReset={() => setOrder(current => current.toSorted((a, b) => leagueOrder[a] - leagueOrder[b]))}
				/>
			);
		};

		it('keeps focus on the arrow that moved a league down', () => {
			cy.mount(<Reorderable initial={defaultOrder} />);
			cy.get('#league-order-down-nba').focus().click();
			cy.get('.league-order-label').eq(1).should('contain.text', 'NBA');
			cy.focused().should('have.id', 'league-order-down-nba');
		});

		it('hands focus to the other arrow when a league reaches the end', () => {
			cy.mount(<Reorderable initial={defaultOrder} />);
			cy.get('#league-order-up-nhl').focus().click();
			cy.get('#league-order-up-nhl').should('be.disabled');
			cy.focused().should('have.id', 'league-order-down-nhl');
		});

		it('puts focus on the first row once Reset has removed itself', () => {
			cy.mount(<Reorderable initial={['mlb', 'nba', 'nhl']} />);
			cy.get('#leagueOrderReset').focus().click();
			cy.get('#leagueOrderReset').should('not.exist');
			cy.focused().should('have.id', 'league-order-down-nba');
		});
	});

});
