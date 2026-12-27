import OnboardingView from '../../../entrypoints/popup/components/onboarding/onboardingView';

const teamsByLeague: Record<string, [string, string][]> = {
	nba: [['20', 'Philadelphia 76ers'], ['4', 'Chicago Bulls']],
	nfl: [['21', 'Philadelphia Eagles']],
	nhl: [['15', 'Philadelphia Flyers']],
	mlb: [['22', 'Philadelphia Phillies']],
};

const teamsPayload = (entries: [string, string][]) => ({
	sports: [{
		leagues: [{
			teams: entries.map(([id, displayName]) => ({
				team: { id, displayName, abbreviation: displayName.slice(0, 3).toUpperCase() },
			})),
		}],
	}],
});

const stubTeamsFetch = () => {
	cy.window().then(win => {
		if ('restore' in win.fetch) return;
		cy.stub(win, 'fetch').callsFake((input: unknown) => {
			const url = String(input);
			const leagueId = Object.keys(teamsByLeague).find(id => url.includes(`/${id}/`)) ?? 'nba';
			return Promise.resolve({
				ok: true,
				json: () => Promise.resolve(teamsPayload(teamsByLeague[leagueId])),
			} as unknown as Response);
		}).as('teamsFetch');
	});
};

const defaultProps = {
	leagueLogos: {},
	onComplete: () => {},
	onStartWalkthrough: () => {},
};

const goToLeaguePicker = () => cy.contains('button', 'Got it').click();

const goToTeamPicker = () => {
	stubTeamsFetch();
	cy.contains('button', 'Next').click();
	cy.get('@teamsFetch').should('have.been.called');
	cy.contains('Pick Your Teams').should('exist');
};

describe('onboardingView', () => {
	it('opens the league picker with the default leagues checked, and keeps a toggle when stepping forward and back', () => {
		cy.mount(<OnboardingView {...defaultProps} />);

		goToLeaguePicker();
		for (const leagueId of ['nba', 'nfl', 'nhl', 'mlb']) {
			cy.get(`#onb-league-${leagueId}`).should('be.checked');
		}
		cy.get('#onb-league-wnba').should('not.be.checked');
		cy.get('#onb-league-nba').click().should('not.be.checked');
		cy.get('#onb-league-wnba').click().should('be.checked');
		cy.get('.popup-container').should('have.class', 'popup-slide-in').and('not.have.class', 'is-returning');

		goToTeamPicker();
		cy.contains('button', 'Back').click();

		cy.get('.popup-container').should('have.class', 'popup-slide-in').and('have.class', 'is-returning');
		cy.get('#onb-league-nba').should('not.be.checked');
		cy.get('#onb-league-wnba').should('be.checked');
	});

	it('loads the teams for the selected leagues only', () => {
		cy.mount(<OnboardingView {...defaultProps} />);

		goToLeaguePicker();
		cy.get('#onb-league-mlb').click().should('not.be.checked');
		goToTeamPicker();

		cy.contains('Philadelphia 76ers').should('exist');
		cy.contains('Philadelphia Eagles').should('exist');
		cy.contains('Philadelphia Phillies').should('not.exist');
	});

	it('shows no teams from an earlier pick when the rosters fail to load', () => {
		cy.mount(<OnboardingView {...defaultProps} />);

		goToLeaguePicker();
		goToTeamPicker();
		cy.contains('Philadelphia 76ers').should('exist');
		cy.contains('button', 'Back').click();

		cy.get('@teamsFetch').then(fetchStub => {
			(fetchStub as unknown as sinon.SinonStub).callsFake(() => Promise.reject(new Error('offline')));
		});
		cy.contains('button', 'Next').click();

		cy.contains('Our scouts couldn\'t get the rosters.').should('exist');
		cy.contains('Philadelphia 76ers').should('not.exist');
	});

	it('opens the team picker on its spinner while the rosters load', () => {
		cy.mount(<OnboardingView {...defaultProps} />);
		goToLeaguePicker();

		const pending: (() => void)[] = [];
		const answer = () => pending.forEach(release => release());
		cy.window().then(win => {
			cy.stub(win, 'fetch').callsFake(() => new Promise(resolve => {
				pending.push(() => resolve({ ok: true, json: () => Promise.resolve(teamsPayload(teamsByLeague.nba!)) } as unknown as Response));
			}));
		});
		cy.contains('button', 'Next').click();

		cy.contains('Pick Your Teams').should('exist');
		cy.get('.popup-loading-spinner').should('exist').then(() => answer());
		cy.get('.popup-loading-spinner').should('not.exist');
		cy.contains('Philadelphia 76ers').should('exist');
	});

	it('hands the picked leagues and favorites to onComplete', () => {
		cy.mount(<OnboardingView {...defaultProps} onComplete={cy.spy().as('onComplete')} />);

		goToLeaguePicker();
		cy.get('#onb-league-mlb').click().should('not.be.checked');
		goToTeamPicker();

		cy.get('[aria-label="Add Philadelphia 76ers to favorites"]').click();
		cy.contains('button', 'Done').click();

		cy.contains("You're all set!").should('exist');
		cy.get('.city-crests .team-pick-crest').should('have.length', 1);
		cy.contains('button', 'Jump right in').click();

		cy.get('@onComplete').should('have.been.calledOnceWith', ['nba', 'nhl', 'nfl'], ['nba:20']);
	});

	it('skips with no favorites once every star is cleared, and saves the leagues in the default order', () => {
		cy.mount(<OnboardingView {...defaultProps} onComplete={cy.spy().as('onComplete')} />);

		goToLeaguePicker();
		cy.get('#onb-league-ncaaf').click().should('be.checked');
		cy.get('#onb-league-wnba').click().should('be.checked');
		goToTeamPicker();

		cy.get('[aria-label="Add Philadelphia 76ers to favorites"]').first().click();
		cy.get('[aria-label="Remove Philadelphia 76ers from favorites"]').first().click();
		cy.contains('button', 'Skip').click();

		cy.contains("You're all set!").should('exist');
		cy.contains('button', 'Jump right in').click();

		cy.get('@onComplete').should('have.been.calledOnceWith', ['nba', 'wnba', 'nhl', 'mlb', 'nfl', 'ncaaf'], []);
	});

	it('forgets favorites from leagues that were unticked after starring them', () => {
		cy.mount(<OnboardingView {...defaultProps} onComplete={cy.spy().as('onComplete')} />);

		goToLeaguePicker();
		cy.get('#onb-league-nhl').click().should('not.be.checked');
		cy.get('#onb-league-mlb').click().should('not.be.checked');
		goToTeamPicker();

		cy.get('[aria-label="Add Philadelphia 76ers to favorites"]').click();
		cy.get('[aria-label="Add Philadelphia Eagles to favorites"]').click();
		cy.contains('button', 'Back').click();
		cy.get('#onb-league-nfl').click().should('not.be.checked');
		goToTeamPicker();
		cy.contains('button', 'Done').click();

		cy.contains("You're all set!").should('exist');
		cy.contains('button', 'Jump right in').click();

		cy.get('@onComplete').should('have.been.calledOnceWith', ['nba'], ['nba:20']);
	});

	it('hands the same selection to the walkthrough', () => {
		cy.mount(<OnboardingView {...defaultProps} onStartWalkthrough={cy.spy().as('onStartWalkthrough')} />);

		goToLeaguePicker();
		goToTeamPicker();
		cy.contains('button', 'Skip').click();
		cy.get('.city-crests .team-pick-crest').should('have.length', 4);
		cy.contains('button', 'Take the tour').click();

		cy.get('@onStartWalkthrough').should('have.been.calledOnceWith', ['nba', 'nhl', 'mlb', 'nfl'], []);
	});
});
