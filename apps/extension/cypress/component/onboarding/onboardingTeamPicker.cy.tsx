import { useState } from 'react';
import type { EspnTeamEntry } from '@arenaswap/sideline';
import OnboardingTeamPicker from '../../../entrypoints/popup/components/onboarding/onboardingTeamPicker';

const teams: EspnTeamEntry[] = [
	{ leagueId: 'nba', id: '20', name: 'Philadelphia 76ers', abbreviation: 'PHI' },
	{ leagueId: 'nba', id: '4', name: 'Chicago Bulls', abbreviation: 'CHI' },
	{ leagueId: 'nfl', id: '21', name: 'Philadelphia Eagles', abbreviation: 'PHL' },
];

const defaultProps = {
	teams,
	isLoading: false,
	hasError: false,
	selectedFavorites: new Set<string>(),
	onToggleFavorite: () => {},
	onBack: () => {},
	onRetry: () => {},
	onDone: () => {},
};

const StatefulPicker = ({ onDone = () => {} }: { onDone?: () => void }) => {
	const [selectedFavorites, setSelectedFavorites] = useState<Set<string>>(new Set());

	return (
		<OnboardingTeamPicker
			{...defaultProps}
			onDone={onDone}
			selectedFavorites={selectedFavorites}
			onToggleFavorite={key => setSelectedFavorites(previous => {
				const next = new Set(previous);
				if (next.has(key)) next.delete(key);
				else next.add(key);
				return next;
			})}
		/>
	);
};

describe('onboardingTeamPicker', () => {
	it('lists teams grouped by league, sorted by name', () => {
		cy.mount(<OnboardingTeamPicker {...defaultProps} />);

		cy.get('.popup-section-label').should('have.length', 2);
		cy.get('.popup-section-label').first().should('have.text', 'NBA');
		cy.get('.team-pick-row .fw-semibold').then(names => [...names].map(name => name.textContent))
			.should('deep.equal', ['Chicago Bulls', 'Philadelphia 76ers', 'Philadelphia Eagles']);
	});

	it('fills and empties the star as a favorite round-trips', () => {
		cy.mount(<StatefulPicker />);

		cy.get('[aria-label="Add Philadelphia 76ers to favorites"]').click();
		cy.get('[aria-label="Remove Philadelphia 76ers from favorites"]').find('.bi-star-fill').should('exist');

		cy.get('[aria-label="Remove Philadelphia 76ers from favorites"]').click();
		cy.get('[aria-label="Add Philadelphia 76ers to favorites"]').find('.bi-star').should('exist');
	});

	it('filters on the search box and says so when nothing matches', () => {
		cy.mount(<OnboardingTeamPicker {...defaultProps} />);

		cy.get('input[type=search]').should('have.attr', 'aria-label').and('not.be.empty');
		cy.get('input[type=search]').type('eagles');
		cy.contains('Philadelphia Eagles').should('exist');
		cy.contains('Chicago Bulls').should('not.exist');

		cy.get('input[type=search]').clear().type('nothing here');
		cy.contains('No teams match "nothing here"').should('exist');
	});

	it('offers a retry and one skip when the fetch failed', () => {
		cy.mount(
			<OnboardingTeamPicker
				{...defaultProps}
				teams={[]}
				hasError
				onRetry={cy.spy().as('onRetry')}
				onDone={cy.spy().as('onDone')}
			/>
		);

		cy.contains('button', 'Retry').click();
		cy.get('@onRetry').should('have.been.calledOnce');

		cy.contains('button', 'Skip for now').should('not.exist');
		cy.get('button').filter(':contains("Skip")').should('have.length', 1).click();
		cy.get('@onDone').should('have.been.calledOnce');
	});

	it('reads Skip until a team is starred, then Done, and both finish the step', () => {
		cy.mount(<StatefulPicker onDone={cy.spy().as('onDone')} />);

		cy.contains('button', 'Skip').should('have.class', 'theme-accent');
		cy.contains('button', 'Done').should('not.exist');

		cy.get('[aria-label="Add Chicago Bulls to favorites"]').click();
		cy.contains('button', 'Skip').should('not.exist');
		cy.contains('button', 'Done').should('have.class', 'theme-primary').click();
		cy.get('@onDone').should('have.been.calledOnce');

		cy.get('[aria-label="Remove Chicago Bulls from favorites"]').click();
		cy.contains('button', 'Skip').should('exist');
	});
});
