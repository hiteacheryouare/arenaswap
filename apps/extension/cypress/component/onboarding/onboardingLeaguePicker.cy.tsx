import { useState } from 'react';
import type { LeagueId } from '@arenaswap/core/types';
import OnboardingLeaguePicker from '../../../entrypoints/popup/components/onboarding/onboardingLeaguePicker';
import { leaguesBySportType } from '../../../utils/leagueOrder';

const defaultProps = {
	selectedLeagues: new Set<LeagueId>(['nba', 'nfl']),
	leagueLogos: {},
	onToggleLeague: () => {},
	onToggleSport: () => {},
	onBack: () => {},
	onNext: () => {},
};

const StatefulPicker = ({ initial }: { initial: LeagueId[] }) => {
	const [selectedLeagues, setSelectedLeagues] = useState<Set<LeagueId>>(() => new Set(initial));

	return (
		<OnboardingLeaguePicker
			{...defaultProps}
			selectedLeagues={selectedLeagues}
			onToggleLeague={leagueId => setSelectedLeagues(previous => {
				const next = new Set(previous);
				if (next.has(leagueId)) next.delete(leagueId);
				else next.add(leagueId);
				return next;
			})}
			onToggleSport={(sportType, selectAll) => setSelectedLeagues(previous => {
				const next = new Set(previous);
				for (const league of leaguesBySportType[sportType]) {
					if (selectAll) next.add(league.id);
					else next.delete(league.id);
				}
				return next;
			})}
		/>
	);
};

describe('onboardingLeaguePicker', () => {
	it('toggles single leagues and whole sports', () => {
		cy.mount(<StatefulPicker initial={['nba']} />);

		cy.get('#onb-league-nhl').click().should('be.checked');
		cy.get('#onb-league-nhl').click().should('not.be.checked');
		cy.get('#onb-league-nba').should('be.checked');

		cy.mount(<StatefulPicker initial={[]} />);

		cy.get('#onb-league-all-hockey').should('have.text', 'Select all').click();
		for (const league of leaguesBySportType.hockey) {
			cy.get(`#onb-league-${league.id}`).should('be.checked');
		}

		cy.get('#onb-league-all-hockey').should('have.text', 'Clear').click();
		for (const league of leaguesBySportType.hockey) {
			cy.get(`#onb-league-${league.id}`).should('not.be.checked');
		}
	});

	it('says why Next is off when no league is picked', () => {
		cy.mount(<StatefulPicker initial={['nba']} />);

		cy.get('.setup-no-leagues-warn').should('not.exist');
		cy.get('#onb-league-nba').click();
		cy.get('.setup-no-leagues-warn').should('be.visible');
		cy.contains('button', 'Next').should('be.disabled').and('be.visible');

		cy.get('#onb-league-nhl').click();
		cy.get('.setup-no-leagues-warn').should('not.exist');
		cy.contains('button', 'Next').should('be.enabled');
	});
});
