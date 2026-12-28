import GameDetailView from '../../../entrypoints/popup/components/gameDetailView';
import type { Game, TabRegistration } from '@arenaswap/core/types';
import en from '../../../locales/en.json';
import { makeGame } from '../../support/fixtures';

const hour = 3_600_000;
const earlyStart = Date.now() - 2 * hour;
const lateStart = earlyStart + 3.4 * hour;
const primeStart = earlyStart + 7.3 * hour;

const team = (id: string, abbreviation: string) => ({ id, name: abbreviation, abbreviation, score: 0, color: '#334155' });

const early: Game = makeGame('early', {
	league: 'nfl',
	sportType: 'football',
	status: 'in',
	startTime: new Date(earlyStart).toISOString(),
	tvNetworks: ['CBS'],
	awayTeam: team('buf', 'BUF'),
	homeTeam: team('ne', 'NE'),
});

const upcoming = (id: string, away: string, home: string, startsAt: number, overrides: Partial<Game> = {}): Game => makeGame(id, {
	league: 'nfl',
	sportType: 'football',
	status: 'pre',
	period: 0,
	clockSeconds: 0,
	startTime: new Date(startsAt).toISOString(),
	tvNetworks: ['CBS'],
	awayTeam: team(`${id}-a`, away),
	homeTeam: team(`${id}-h`, home),
	...overrides,
});

const kclv = upcoming('kclv', 'KC', 'LV', lateStart);
const pitcle = upcoming('pitcle', 'PIT', 'CLE', lateStart);
const dalnyg = upcoming('dalnyg', 'DAL', 'NYG', lateStart);
const prime = upcoming('prime', 'SF', 'SEA', primeStart);
const offChannel = upcoming('mia', 'MIA', 'NYJ', lateStart, { tvNetworks: ['FOX'] });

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
			decorationPrefs={{ holidayDecorationsEnabled: false, holidaySnowEnabled: false, holidayLightsEnabled: false, holidayLeavesEnabled: false, holidayChristmasEnabled: false, holidayBuntingEnabled: false, holidayFireworksEnabled: false, holidayBowlsEnabled: false }}
			openTabs={openTabs}
			registry={registry}
			onRegistryChange={onRegistryChange}
			formatTabLabel={(tab: { title?: string }) => tab.title ?? ''}
			onSetGameBoost={() => {}}
			onBack={() => {}}
		/>,
	);
};

const timeOf = (startsAt: number) => new Date(startsAt).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' });
const fill = (text: string, values: Record<string, string>) => Object.entries(values).reduce((out, [key, value]) => out.replace(`{${key}}`, value), text);
const slot = (index: number) => cy.get('.gd-channel-slot').eq(index);
const toggle = (index: number) => slot(index).find('.form-control-caret');

describe('the rest of the day on the channel', () => {
	it('lays out each slot with its time, crests and the game the tab moves to', () => {
		mount(early, [early, kclv, prime], [{ tabId: 2, gameId: 'early' }]);
		cy.get('.gd-channel-slot').should('have.length', 2);
		slot(0).should('contain.text', fill(en.detail.channelFirstAt, { network: 'CBS', time: timeOf(lateStart) }));
		toggle(0).should('contain.text', 'KC vs LV').find('.team-mark-disc').should('have.length', 2);
		slot(1).should('contain.text', fill(en.detail.channelLaterAt, { time: timeOf(primeStart) }));
		toggle(1).should('contain.text', 'SF vs SEA');
		toggle(0).click();
		slot(0).find('.menu-item').should('have.length', 1);
	});

	it('asks which regional game comes next, and saves the pick for that slot', () => {
		const onRegistryChange = cy.stub().as('onRegistryChange');
		mount(early, [early, kclv, pitcle, dalnyg, prime], [{ tabId: 2, gameId: 'early' }, { tabId: 3, gameId: 'dalnyg' }], onRegistryChange);
		toggle(0).should('contain.text', en.detail.channelNextPick).choose('PIT vs CLE');
		cy.get('@onRegistryChange').should('have.been.calledOnceWith', [{ tabId: 2, gameId: 'early', channelPicks: ['pitcle'] }, { tabId: 3, gameId: 'dalnyg' }]);
		toggle(0).click();
		slot(0).contains('.menu-item', 'DAL vs NYG').should('have.class', 'disabled');
	});

	it('shows a saved pick and carries the chain on from it', () => {
		mount(early, [early, kclv, pitcle, prime], [{ tabId: 2, gameId: 'early', channelPicks: ['pitcle'] }]);
		toggle(0).should('contain.text', 'PIT vs CLE');
		toggle(1).should('contain.text', 'SF vs SEA');
	});

	it('finds another game around the slot by search when the listing is wrong', () => {
		const onRegistryChange = cy.stub().as('onRegistryChange');
		mount(early, [early, kclv, offChannel, prime], [{ tabId: 2, gameId: 'early' }], onRegistryChange);
		toggle(0).click();
		slot(0).find('.select-dropdown-search input').type('nyj');
		slot(0).find('.menu-header').should('have.text', fill(en.detail.channelSearchHeader, { time: timeOf(lateStart) }));
		slot(0).contains('.menu-item', 'MIA vs NYJ').click();
		cy.get('@onRegistryChange').should('have.been.calledOnceWith', [{ tabId: 2, gameId: 'early', channelPicks: ['mia'] }]);
	});

	it('narrows the regional games to the ones the search names', () => {
		mount(early, [early, kclv, pitcle, dalnyg], [{ tabId: 2, gameId: 'early' }]);
		toggle(0).click();
		slot(0).find('.select-dropdown-search input').type('pit');
		slot(0).find('.menu-item').should('have.length', 2).and('contain.text', 'PIT vs CLE').and('not.contain.text', 'KC vs LV');
	});

	it('says so when the search finds nothing', () => {
		mount(early, [early, kclv, prime], [{ tabId: 2, gameId: 'early' }]);
		toggle(0).click();
		slot(0).find('.select-dropdown-search input').type('zebras');
		slot(0).find('.menu').should('contain.text', fill(en.detail.channelSearchNoMatch, { query: 'zebras', time: timeOf(lateStart) }));
	});

	it('says "now" when the next game already started because this one ran long', () => {
		mount(early, [early, { ...kclv, status: 'in' }], [{ tabId: 2, gameId: 'early' }]);
		slot(0).should('contain.text', fill(en.detail.channelFirstNow, { network: 'CBS' }));
	});

	it('sits under the tab picker before the game starts', () => {
		const pre = { ...early, status: 'pre' as const, startTime: new Date(Date.now() + hour).toISOString() };
		const after = upcoming('after', 'KC', 'LV', Date.now() + 4.4 * hour);
		mount(pre, [pre, after], [{ tabId: 2, gameId: 'early' }]);
		cy.get('.gd-setup .gd-setup-row').eq(0).should('contain.text', en.detail.pregameTabExplainer);
		cy.get('.gd-setup .gd-setup-row').eq(1).should('have.class', 'gd-channel-slot').and('contain.text', 'KC vs LV');
	});

	it('stays out of the way with no tab or a streaming-only game', () => {
		mount(early, [early, kclv], []);
		cy.get('.gd-channel-slot').should('not.exist');
		mount({ ...early, tvNetworks: undefined }, [early, kclv], [{ tabId: 2, gameId: 'early' }]);
		cy.get('.gd-channel-slot').should('not.exist');
	});
});
