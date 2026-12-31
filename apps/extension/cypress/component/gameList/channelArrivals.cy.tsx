import TabAssignSelect from '../../../entrypoints/popup/components/tabAssignSelect';
import type { Game, TabRegistration } from '@arenaswap/core/types';
import en from '../../../locales/en.json';
import { makeGame } from '../../support/fixtures';
import { channelArrivals } from '../../../utils/channelRollover';

const hour = 3_600_000;
const earlyStart = Date.now() - 2 * hour;
const team = (id: string, abbreviation: string) => ({ id, name: abbreviation, abbreviation, score: 0 });
const onCbs = (id: string, away: string, home: string, startsAt: number, status: Game['status'] = 'pre') => makeGame(id, {
	league: 'nfl', sportType: 'football', status, startTime: new Date(startsAt).toISOString(), tvNetworks: ['CBS'],
	awayTeam: team(`${id}-a`, away), homeTeam: team(`${id}-h`, home),
});

const early = onCbs('early', 'BUF', 'NE', earlyStart, 'in');
const tabs = [{ id: 2, title: 'Live TV', url: 'https://tv.example/live' }, { id: 3, title: 'Other', url: 'https://other.example' }] as never;
const afterEarly = en.tabAssign.arrivingAfter.replace('{tab}', 'Live TV').replace('{matchup}', 'BUF vs NE');

const mountPicker = (gameId: string, games: Game[], registry: TabRegistration[], onChange: (updated: TabRegistration[]) => void = () => {}) => cy.mount(
	<div className='game-card-tab-assign' style={{ width: 240 }}>
		<TabAssignSelect
			gameId={gameId}
			openTabs={tabs}
			registry={registry}
			onChange={onChange}
			formatTabLabel={tab => tab.title ?? ''}
			arrivals={channelArrivals(games, registry).get(gameId)}
			games={games}
		/>
	</div>,
);

describe('a channel tab arriving on the next game\'s card', () => {
	it('shows the tab on its way when the channel has one game next', () => {
		const late = onCbs('late', 'KC', 'LV', earlyStart + 3.4 * hour);
		mountPicker('late', [early, late], [{ tabId: 2, gameId: 'early' }]);
		cy.get('.form-control-caret').should('contain.text', afterEarly);
	});

	it('offers the tab on every regional card, and choosing it there is the pick', () => {
		const onChange = cy.stub().as('onChange');
		const a = onCbs('a', 'KC', 'LV', earlyStart + 3.4 * hour);
		const b = onCbs('b', 'PIT', 'CLE', earlyStart + 3.4 * hour);
		mountPicker('b', [early, a, b], [{ tabId: 2, gameId: 'early' }], onChange);
		cy.get('.form-control-caret').should('contain.text', en.tabAssign.placeholder).choose(afterEarly);
		cy.get('@onChange').should('have.been.calledOnceWith', [{ tabId: 2, gameId: 'early', channelPicks: ['b'] }]);
	});

	it('drops the pick when the card is set back to no tab', () => {
		const onChange = cy.stub().as('onChange');
		const a = onCbs('a', 'KC', 'LV', earlyStart + 3.4 * hour);
		const b = onCbs('b', 'PIT', 'CLE', earlyStart + 3.4 * hour);
		mountPicker('b', [early, a, b], [{ tabId: 2, gameId: 'early', channelPicks: ['b'] }], onChange);
		cy.get('.form-control-caret').should('contain.text', afterEarly).choose(en.tabAssign.placeholder);
		cy.get('@onChange').should('have.been.calledOnceWith', [{ tabId: 2, gameId: 'early' }]);
	});
});
