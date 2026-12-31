import { useEffect, useState } from 'react';
import { createEmptyRivalries, customRivalryLimit, normalizeRivalries } from '@arenaswap/core';
import type { StoredRivalries } from '@arenaswap/core';
import { createDefaultUserPreferences, leagueConfigMap, normalizeUserPreferences } from '@arenaswap/core/constants';
import type { LeagueId, UserPreferences } from '@arenaswap/core/types';
import SetupView from '../../../entrypoints/popup/components/setupView';
import { withFavoriteTeamToggled, withRivalTeamToggled } from '../../../utils/prefsUpdates';
import { mountPopupView } from '../../support/safetyNet/mountInPopup';
import { settingsProps } from '../../support/safetyNet/settingsFixture';

const teamsByLeague: Partial<Record<LeagueId, [string, string, string][]>> = {
	mlb: [['10', 'New York Yankees', 'Yankees'], ['2', 'Boston Red Sox', 'Red Sox'], ['16', 'Chicago Cubs', 'Cubs'], ['24', 'St. Louis Cardinals', 'Cardinals']],
	ncaab: [['333', 'Alabama Crimson Tide', 'Alabama'], ['2', 'Auburn Tigers', 'Auburn'], ['150', 'Duke Blue Devils', 'Duke'], ['153', 'North Carolina Tar Heels', 'North Carolina'], ['104', 'Boston University Terriers', 'Boston University']],
	ncaamh: [['111', 'Northeastern Huskies', 'Northeastern'], ['104', 'Boston University Terriers', 'Boston University']],
};

const leagueForUrl = (url: string): LeagueId | undefined => (
	(Object.keys(leagueConfigMap) as LeagueId[]).find(id => url.includes(`/${leagueConfigMap[id].espnPath}/teams`))
);

const stubTeamsFetch = () => cy.window().then(win => {
	cy.stub(win, 'fetch').callsFake((input: unknown) => {
		const rows = teamsByLeague[leagueForUrl(String(input))!] ?? [];
		const teams = rows.map(([id, displayName, shortDisplayName]) => ({ team: { id, displayName, shortDisplayName, abbreviation: displayName.slice(0, 3).toUpperCase() } }));
		return Promise.resolve({ ok: true, json: () => Promise.resolve({ sports: [{ leagues: [{ teams }] }] }) } as unknown as Response);
	});
});

type harnessWindow = Window & { harnessRivalries?: StoredRivalries };

interface harnessProps {
	initialPrefs: Partial<UserPreferences>;
	initialRivalries: Partial<StoredRivalries>;
}

const Harness = ({ initialPrefs, initialRivalries }: harnessProps) => {
	const [prefs, setPrefs] = useState(() => normalizeUserPreferences({ ...createDefaultUserPreferences(), enabledLeagues: ['mlb', 'ncaab'], ...initialPrefs }));
	const [rivalries, setRivalries] = useState(() => normalizeRivalries({ ...createEmptyRivalries(), ...initialRivalries }));
	const update = (change: (current: UserPreferences) => UserPreferences) => setPrefs(current => normalizeUserPreferences(change(current)));
	useEffect(() => {
		(window as harnessWindow).harnessRivalries = rivalries;
	}, [rivalries]);

	return (
		<>
			<SetupView
				{...settingsProps}
				prefs={prefs}
				favoriteTeamIds={new Set(prefs.favoriteTeamIds)}
				rivalTeamIds={new Set(prefs.rivalTeamIds)}
				onToggleFavoriteTeam={(leagueId, teamId) => update(current => withFavoriteTeamToggled(current, leagueId, teamId))}
				onToggleRivalTeam={(leagueId, teamId) => update(current => withRivalTeamToggled(current, leagueId, teamId))}
				onRivalryBoostChange={points => update(current => ({ ...current, rivalryBoostPoints: points }))}
				rivalries={rivalries}
				onRivalriesChange={change => setRivalries(current => normalizeRivalries(change(current)))}
			/>
			<output data-cy='boost'>{prefs.rivalryBoostPoints}</output>
		</>
	);
};

const stored = () => cy.window().its('harnessRivalries') as Cypress.Chainable<StoredRivalries>;

const openRivalsTab = (initialPrefs: Partial<UserPreferences> = {}, initialRivalries: Partial<StoredRivalries> = {}) => {
	stubTeamsFetch();
	mountPopupView(<Harness initialPrefs={initialPrefs} initialRivalries={initialRivalries} />);
	cy.get('#settingsGroup-favorites').click();
	cy.contains('[role=tab]', 'Rivals').click();
};

const row = (id: string) => cy.get(`.rivalry-row[data-rivalry="${id}"]`);

describe('rivalries on the Rivals tab', () => {
	it('pins the starters a favorite plays in, and unchecking one turns it off in place', () => {
		openRivalsTab({ favoriteTeamIds: ['ncaab:333'] });
		cy.contains('.popup-section-label', 'Your Rivalry Games').should('exist');
		row('ironBowl').should('contain.text', 'Iron Bowl').and('contain.text', 'Alabama vs Auburn');
		row('yankeesRedSox').should('not.exist');

		row('ironBowl').find('input[type=checkbox]').should('be.checked').uncheck();
		stored().its('off').should('deep.equal', ['ironBowl']);
		row('ironBowl').find('input[type=checkbox]').should('not.be.checked');
	});

	it('puts matching rivalries first when searching', () => {
		openRivalsTab();
		cy.get('input[type=search]').type('auburn', { delay: 0 });
		cy.get('.popup-section-label').first().should('have.text', 'Rivalry Games');
		row('ironBowl').should('exist');
		cy.contains('.team-pick-row', 'Auburn Tigers').should('exist');
	});

	it('lists Rivalries under Cities, on the Rivals tab only', () => {
		openRivalsTab();
		cy.get('.settings-index [data-browse]').then(rows => expect([...rows].map(r => r.dataset.browse)).to.deep.equal(['cities', 'rivalries']));
		cy.contains('[role=tab]', 'Favorites').click();
		cy.get('[data-browse=cities]').should('be.visible');
		cy.get('[data-browse=rivalries]').should('not.exist');
	});

	it('hides the Cities and Rivalries rows while searching', () => {
		openRivalsTab();
		cy.get('input[type=search]').type('auburn', { delay: 0 });
		cy.get('[data-browse]').should('not.exist');
		cy.get('input[type=search]').clear();
		cy.get('[data-browse=rivalries]').should('be.visible');
	});
});

describe('the Rivalries page', () => {
	it('says when a league\'s teams did not load, and brings its rivalries back on Retry', () => {
		openRivalsTab();
		cy.contains('button', 'Rivalry Games').should('exist');
		cy.window().then(win => {
			(win.fetch as unknown as sinon.SinonStub).restore();
			cy.stub(win, 'fetch').rejects(new Error('offline'));
		});
		mountPopupView(<Harness initialPrefs={{}} initialRivalries={{}} />);
		cy.get('#settingsGroup-favorites').click();
		cy.contains('[role=tab]', 'Rivals').click();
		cy.contains('button', 'Rivalry Games').click();
		cy.contains('button', 'Retry').should('exist');
		cy.get('.rivalry-row').should('not.exist');

		cy.window().then(win => (win.fetch as unknown as sinon.SinonStub).restore());
		stubTeamsFetch();
		cy.contains('button', 'Retry').click();
		cy.get('.rivalry-row').should('have.length.greaterThan', 0);
		cy.contains('button', 'Retry').should('not.exist');
	});

	it('groups the tracked leagues\' starters, with every college pair under College, and searches names and teams', () => {
		openRivalsTab();
		cy.get('[data-browse=rivalries]').click();
		cy.get('.setup-header').should('contain.text', 'Rivalry Games');
		cy.get('.popup-section-label').then(labels => expect([...labels].map(label => label.textContent)).to.deep.equal(['MLB', 'College']));
		row('dukeNorthCarolina').should('contain.text', 'Duke vs North Carolina');
		cy.get('input[type=search]').type('red sox', { delay: 0 });
		cy.get('.rivalry-row').should('have.length', 1);
		row('yankeesRedSox').should('contain.text', 'Yankees vs Red Sox');
	});

	it('renames a starter, restores its name when cleared, and picks a side', () => {
		openRivalsTab();
		cy.get('[data-browse=rivalries]').click();
		row('ironBowl').find('button').click();
		cy.get('.setup-header').should('contain.text', 'Iron Bowl');
		cy.get('#rivalryName').should('have.value', 'Iron Bowl').clear().type('The Bowl').blur();
		stored().its('names').should('deep.equal', { ironBowl: 'The Bowl' });
		cy.get('#rivalryName').clear().blur();
		stored().its('names').should('deep.equal', {});
		cy.get('#rivalryName').should('have.value', 'Iron Bowl');

		cy.get('#rivalrySide').click();
		cy.contains('.menu-item', 'Auburn Tigers').click();
		stored().its('sides').should('deep.equal', { ironBowl: '2' });
		row('ironBowl').should('contain.text', 'Auburn vs Alabama');
	});

	it('fills in a favorite as the side, and saves Neither only when the fan picks it', () => {
		openRivalsTab({ favoriteTeamIds: ['ncaab:333'] });
		row('ironBowl').find('button').click();
		cy.get('#rivalrySide').should('contain.text', 'Alabama Crimson Tide');
		stored().its('sides').should('deep.equal', {});

		cy.get('#rivalrySide').click();
		cy.contains('.menu-item', 'Neither').click();
		stored().its('sides').should('deep.equal', { ironBowl: 'none' });
		cy.get('#rivalrySide').should('contain.text', 'Neither');

		cy.get('#rivalrySide').click();
		cy.contains('.menu-item', 'Alabama Crimson Tide').click();
		stored().its('sides').should('deep.equal', {});
	});

	it('fills in a favorite as the side of a new rivalry, and saves nothing extra for it', () => {
		openRivalsTab({ favoriteTeamIds: ['mlb:16'] });
		cy.get('[data-browse=rivalries]').click();
		cy.get('[data-browse=addRivalry]').click();
		cy.get('.team-pick-row[aria-label="New York Yankees"]').click();
		cy.get('.team-pick-row[aria-label="Chicago Cubs"]').click();
		cy.get('#rivalrySide').should('contain.text', 'Chicago Cubs');
		cy.contains('button', 'Add rivalry game').click();
		stored().its('custom').should('deep.equal', [{ teams: ['mlb:10', 'mlb:16'] }]);
	});

	it('adds a rivalry from two teams of one league, with a name and a side', () => {
		openRivalsTab();
		cy.get('[data-browse=rivalries]').click();
		cy.get('[data-browse=addRivalry]').click();
		cy.get('.setup-header').should('contain.text', 'New rivalry game');
		cy.get('[data-empty-slot]').should('have.length', 2);
		cy.get('.team-pick-row[aria-label="Chicago Cubs"]').click();
		cy.get('.team-pick-row[aria-label="Alabama Crimson Tide"]').should('not.exist');
		cy.get('.team-pick-row[aria-label="New York Yankees"]').click();

		cy.get('#rivalryName').should('have.attr', 'placeholder', 'Cubs vs Yankees').type('Old Grudge').blur();
		cy.get('#rivalrySide').click();
		cy.contains('.menu-item', 'Chicago Cubs').click();
		cy.contains('button', 'Add rivalry game').click();

		stored().its('custom').should('deep.equal', [{ teams: ['mlb:16', 'mlb:10'], name: 'Old Grudge', side: 'mlb:16' }]);
		cy.contains('.popup-section-label', 'Added by you').should('exist');
		row('custom:0').should('contain.text', 'Old Grudge').find('input[type=checkbox]').should('be.checked').uncheck();
		stored().its('custom.0.off').should('equal', true);
	});

	it('shows a school once under College in the team picker, and lands on its starter when the pair already is one', () => {
		openRivalsTab({ enabledLeagues: ['mlb', 'ncaab', 'ncaamh'] });
		cy.get('[data-browse=rivalries]').click();
		cy.get('[data-browse=addRivalry]').click();
		cy.get('input[type=search]').type('northeastern', { delay: 0 });
		cy.get('.team-pick-row[aria-label="Northeastern Huskies"]').click();
		cy.get('.team-pick-row[aria-label="Change Northeastern Huskies"]').should('contain.text', 'College');
		cy.get('input[type=search]').type('boston university', { delay: 0 });
		cy.get('.team-pick-row[aria-label="Boston University Terriers"]').should('have.length', 1);
		cy.get('.popup-section-label').should('have.length', 1).and('have.text', 'College');
		cy.get('.team-pick-row[aria-label="Boston University Terriers"]').click();
		cy.contains('button', 'Add rivalry game').click();
		stored().its('custom').should('deep.equal', []);
		cy.get('.setup-header').should('contain.text', 'Northeastern vs Boston University');
	});

	it('mixes a favorite against a rival into the list, and explains it only on its own page', () => {
		const id = 'auto:mlb:10|mlb:16';
		openRivalsTab({ favoriteTeamIds: ['mlb:16'], rivalTeamIds: ['mlb:10'] });
		row(id).should('contain.text', 'Cubs vs Yankees');
		cy.get('[data-browse=rivalries]').click();
		cy.contains('.setting-explainer', 'Added automatically').should('not.exist');
		row(id).closest('div:has(> .popup-section-label)').find('.popup-section-label').should('have.text', 'MLB');
		row(id).find('button').click();
		cy.contains('.setting-explainer', 'Added automatically because Cubs is one of your favorites and Yankees is one of your rivals.').should('exist');
		cy.get('#rivalrySide').should('not.exist');
		cy.contains('button', 'Remove rivalry game').should('not.exist');
		cy.get('#rivalryName').type('Old Grudge').blur();
		stored().its('names').should('deep.equal', { [id]: 'Old Grudge' });
		cy.get('.rivalry-row input[type=checkbox]').uncheck();
		stored().its('off').should('deep.equal', [id]);
	});

	it('removes a rivalry the fan added', () => {
		openRivalsTab({}, { custom: [{ teams: ['mlb:16', 'mlb:24'] }] });
		cy.get('[data-browse=rivalries]').click();
		row('custom:0').find('button').click();
		cy.contains('button', 'Remove rivalry game').click();
		stored().its('custom').should('deep.equal', []);
		row('custom:0').should('not.exist');
	});

	it('says so at the cap and dims Add rivalry', () => {
		const custom = Array.from({ length: customRivalryLimit }, (_unused, index) => ({ teams: [`mlb:${100 + index}`, `mlb:${200 + index}`] as [string, string] }));
		openRivalsTab({}, { custom });
		cy.get('[data-browse=rivalries]').click();
		cy.contains('.setting-explainer', `You've added ${customRivalryLimit} rivalry games`).should('exist');
		cy.get('[data-browse=addRivalry]').should('be.disabled');
	});
});

describe('the rivalry boost on the Scoring page', () => {
	it('sits beside the other boosts and saves a new value', () => {
		stubTeamsFetch();
		mountPopupView(<Harness initialPrefs={{}} initialRivalries={{}} />);
		cy.get('#settingsGroup-scoring').click();
		cy.get('#rivalryBoostInput').should('have.value', '8').clear().type('0').blur();
		cy.get('[data-cy=boost]').should('have.text', '0');
	});
});
