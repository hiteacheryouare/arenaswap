import { useState } from 'react';
import {
	createDefaultUserPreferences,
	leagueConfigMap,
	maxTeamPacksPerList,
	normalizeUserPreferences,
	teamMarketMap,
	teamMarkets,
	withTeamPackFollowed,
	withTeamPackUnfollowed,
} from '@arenaswap/core/constants';
import type { LeagueId, UserPreferences } from '@arenaswap/core/types';
import SetupView from '../../../entrypoints/popup/components/setupView';
import { withFavoriteTeamToggled, withRivalTeamToggled } from '../../../utils/prefsUpdates';
import { mountPopupView } from '../../support/safetyNet/mountInPopup';
import { settingsProps } from '../../support/safetyNet/settingsFixture';

const teamNames: Record<string, string> = {
	'nba:2': 'Boston Celtics',
	'nfl:17': 'New England Patriots',
	'mlb:2': 'Boston Red Sox',
	'nhl:1': 'Boston Bruins',
	'mls:189': 'New England Revolution',
	'nwsl:131562': 'Boston Legacy',
	'mlb:10': 'New York Yankees',
	'mlb:21': 'New York Mets',
	'wnba:9': 'New York Liberty',
};

const leagueForUrl = (url: string): LeagueId | undefined => (
	(Object.keys(leagueConfigMap) as LeagueId[]).find(id => url.includes(`/${leagueConfigMap[id].espnPath}/teams`))
);

const stubTeamsFetch = () => cy.window().then(win => {
	cy.stub(win, 'fetch').callsFake((input: unknown) => {
		const leagueId = leagueForUrl(String(input));
		const keys = new Set(teamMarkets.flatMap(market => market.teams).filter(key => key.startsWith(`${leagueId}:`)));
		const teams = [...keys].map(key => {
			const id = key.slice(key.indexOf(':') + 1);
			const displayName = teamNames[key] ?? `Team ${key}`;
			return { team: { id, displayName, abbreviation: displayName.slice(0, 3).toUpperCase() } };
		});
		return Promise.resolve({ ok: true, json: () => Promise.resolve({ sports: [{ leagues: [{ teams }] }] }) } as unknown as Response);
	});
});

const Harness = ({ initial }: { initial: Partial<UserPreferences> }) => {
	const [prefs, setPrefs] = useState(() => normalizeUserPreferences({ ...createDefaultUserPreferences(), enabledLeagues: ['nba', 'mlb', 'nhl'], ...initial }));
	const update = (change: (current: UserPreferences) => UserPreferences) => setPrefs(current => normalizeUserPreferences(change(current)));

	return (
		<>
			<SetupView
				{...settingsProps}
				prefs={prefs}
				favoriteTeamIds={new Set(prefs.favoriteTeamIds)}
				rivalTeamIds={new Set(prefs.rivalTeamIds)}
				onToggleFavoriteTeam={(leagueId, teamId) => update(current => withFavoriteTeamToggled(current, leagueId, teamId))}
				onToggleRivalTeam={(leagueId, teamId) => update(current => withRivalTeamToggled(current, leagueId, teamId))}
				onFollowCity={(list, marketId) => update(current => withTeamPackFollowed(current, list, marketId))}
				onUnfollowCity={marketId => update(current => withTeamPackUnfollowed(current, marketId))}
			/>
			<output data-cy='prefs'>{JSON.stringify({ favorites: prefs.favoriteTeamIds, rivals: prefs.rivalTeamIds, packs: prefs.teamPacks })}</output>
		</>
	);
};

const storedPrefs = () => cy.get('[data-cy=prefs]').invoke('text').then(text => JSON.parse(text) as { favorites: string[]; rivals: string[]; packs: UserPreferences['teamPacks'] });

const open = (initial: Partial<UserPreferences> = {}) => {
	stubTeamsFetch();
	mountPopupView(<Harness initial={initial} />);
	cy.get('#settingsGroup-favorites').click();
};

const teamRow = (name: string) => cy.contains('.team-pick-row', name);
const cityTop = () => cy.get('.city-row').first();

describe('following a city', () => {
	it('opens a searched city, follows it, and pins it as one row', () => {
		open();
		cy.get('input[type=search]').type('boston', { delay: 0 });
		cy.get('.city-row[data-market=boston]').click();
		cy.get('.setup-header').should('contain.text', 'Boston');
		cityTop().click();

		storedPrefs().its('favorites').should('have.members', teamMarketMap.get('boston')!.teams);
		teamRow('Boston Celtics').find('.bi').should('have.attr', 'data-selected', 'true');

		cy.get('.setup-header').click();
		cy.get('.city-row[data-market=boston] .bi').should('have.attr', 'data-selected', 'true');
		cy.get('.team-pick-row').filter(':contains("Boston Celtics")').should('have.length', 1);
	});

	it('leaves a crowded league for the fan to pick', () => {
		open();
		cy.get('[data-browse=cities]').click();
		cy.get('.city-row[data-market=newYork]').click();
		cityTop().click();

		teamRow('New York Liberty').find('.bi').should('have.attr', 'data-selected', 'true');
		teamRow('New York Yankees').find('.bi').should('have.attr', 'data-selected', 'false');
		teamRow('New York Mets').find('.bi').should('have.attr', 'data-selected', 'false');

		teamRow('New York Yankees').click();
		storedPrefs().its('favorites').should('include', 'mlb:10').and('not.include', 'mlb:21');
	});

	it('keeps a removed team out and a team starred first in after unfollowing', () => {
		open({ favoriteTeamIds: ['mlb:2'] });
		cy.get('[data-browse=cities]').click();
		cy.get('.city-row[data-market=boston]').click();
		cityTop().click();
		teamRow('Boston Celtics').click();
		storedPrefs().its('favorites').should('not.include', 'nba:2');

		cityTop().click();
		storedPrefs().its('favorites').should('deep.equal', ['mlb:2']);
		storedPrefs().its('packs').should('deep.equal', []);
	});

	it('follows a city onto the rivals list from the Rivals tab', () => {
		open();
		cy.get('#teamListTab-rivals').click();
		cy.get('[data-browse=cities]').click();
		cy.get('.city-row[data-market=boston]').click();
		cityTop().click();
		storedPrefs().then(prefs => {
			expect(prefs.packs.map(pack => `${pack.list}:${pack.market}`)).to.deep.equal(['rival:boston']);
			expect(prefs.rivals).to.have.members(teamMarketMap.get('boston')!.teams);
			expect(prefs.favorites).to.deep.equal([]);
		});
	});

	it(`stops at ${maxTeamPacksPerList} cities on a list`, () => {
		const followed = teamMarkets.filter(market => market.id !== 'boston').slice(0, maxTeamPacksPerList);
		open({ teamPacks: followed.map(market => ({ list: 'favorite' as const, market: market.id, offered: [], own: [] })) });
		cy.get('[data-browse=cities]').click();
		cy.get('.setting-explainer').first().should('contain.text', String(maxTeamPacksPerList));
		cy.get('.city-row[data-market=boston] .bi').should('have.attr', 'data-dimmed', 'true');
		cy.get(`.city-row[data-market=${followed[0]!.id}] .bi`).should('have.attr', 'data-dimmed', 'false');

		cy.get('.city-row[data-market=boston]').click();
		cityTop().should('be.disabled');
	});
});
