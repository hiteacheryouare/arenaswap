import GameDetailView from '../../../entrypoints/popup/components/gameDetailView';
import type { Game, TabRegistration } from '@arenaswap/core/types';
import en from '../../../locales/en.json';
import { makeGame } from '../../support/fixtures';

const hour = 3_600_000;
const earlyStart = Date.now() - 2 * hour;

const team = (id: string, abbreviation: string) => ({ id, name: abbreviation, abbreviation, score: 0 });

const early: Game = makeGame('early', {
	league: 'nfl',
	sportType: 'football',
	status: 'in',
	startTime: new Date(earlyStart).toISOString(),
	tvNetworks: ['CBS'],
	awayTeam: team('buf', 'BUF'),
	homeTeam: team('ne', 'NE'),
});

const late = (id: string, away: string, home: string, overrides: Partial<Game> = {}): Game => makeGame(id, {
	league: 'nfl',
	sportType: 'football',
	status: 'pre',
	period: 0,
	clockSeconds: 0,
	startTime: new Date(earlyStart + 3.4 * hour).toISOString(),
	tvNetworks: ['CBS'],
	awayTeam: team(`${id}-a`, away),
	homeTeam: team(`${id}-h`, home),
	...overrides,
});

const openTabs = [{ id: 2, title: 'Live TV', url: 'https://tv.example/live' }, { id: 3, title: 'Other', url: 'https://other.example' }] as never;

const mount = (game: Game, games: Game[], registry: TabRegistration[], onRegistryChange: (updated: TabRegistration[]) => void = () => {}) => {
	cy.mount(
		<GameDetailView
			game={game}
			games={games}
			excitementResult={undefined}
			scoreHistory={[]}
			powerScoreHistory={[]}
			proTipsEnabled={false}
			gameBoosts={{}}
			bettingPrefs={{ bettingEnabled: false }}
			weatherPrefs={{ temperatureUnit: 'F' }}
			decorationPrefs={{ holidayDecorationsEnabled: false, holidaySnowEnabled: false, holidayLightsEnabled: false, holidayLeavesEnabled: false, holidayChristmasEnabled: false, holidayBuntingEnabled: false, holidayFireworksEnabled: false }}
			openTabs={openTabs}
			registry={registry}
			onRegistryChange={onRegistryChange}
			formatTabLabel={(tab: { title?: string }) => tab.title ?? ''}
			onSetGameBoost={() => {}}
			onBack={() => {}}
		/>,
	);
};

const thenOnCbs = en.detail.channelNext.replace('{network}', 'CBS');

describe('next game on the channel', () => {
	it('names the one game a live channel tab moves to', () => {
		mount(early, [early, late('kclv', 'KC', 'LV')], [{ tabId: 2, gameId: 'early' }]);
		cy.get('.gd-channel-next').should('contain.text', thenOnCbs).and('contain.text', 'KC vs LV');
		cy.get('.gd-channel-next .game-card-tab-assign').should('not.exist');
	});

	it('asks which regional game comes next, and saves the pick on the tab', () => {
		const onRegistryChange = cy.stub().as('onRegistryChange');
		const games = [early, late('kclv', 'KC', 'LV'), late('pitcle', 'PIT', 'CLE'), late('dalnyg', 'DAL', 'NYG')];
		mount(early, games, [{ tabId: 2, gameId: 'early' }, { tabId: 3, gameId: 'dalnyg' }], onRegistryChange);
		cy.get('.gd-channel-next .game-card-tab-assign .form-control-caret').should('contain.text', en.detail.channelNextPick).choose('PIT vs CLE');
		cy.get('@onRegistryChange').should('have.been.calledOnceWith', [{ tabId: 2, gameId: 'early', nextGameId: 'pitcle' }, { tabId: 3, gameId: 'dalnyg' }]);
	});

	it('shows the picked game once the pick is saved', () => {
		const games = [early, late('kclv', 'KC', 'LV'), late('pitcle', 'PIT', 'CLE')];
		mount(early, games, [{ tabId: 2, gameId: 'early', nextGameId: 'pitcle' }]);
		cy.get('.gd-channel-next .game-card-tab-assign .form-control-caret').should('contain.text', 'PIT vs CLE');
	});

	it('sits under the tab picker before the game starts', () => {
		const pre = { ...early, status: 'pre' as const, startTime: new Date(Date.now() + hour).toISOString() };
		const after = late('kclv', 'KC', 'LV', { startTime: new Date(Date.now() + 4.4 * hour).toISOString() });
		mount(pre, [pre, after], [{ tabId: 2, gameId: 'early' }]);
		cy.get('.gd-setup .gd-setup-row').eq(0).should('contain.text', en.detail.pregameTabExplainer);
		cy.get('.gd-setup .gd-setup-row').eq(1).should('contain.text', thenOnCbs).and('contain.text', 'KC vs LV');
	});

	it('stays out of the way with no tab, a streaming-only game, or a next game that has its own tab', () => {
		const games = [early, late('kclv', 'KC', 'LV')];
		mount(early, games, []);
		cy.get('.gd-channel-next').should('not.exist');
		mount({ ...early, tvNetworks: undefined }, games, [{ tabId: 2, gameId: 'early' }]);
		cy.get('.gd-channel-next').should('not.exist');
		mount(early, games, [{ tabId: 2, gameId: 'early' }, { tabId: 3, gameId: 'kclv' }]);
		cy.get('.gd-channel-next').should('not.exist');
	});
});
