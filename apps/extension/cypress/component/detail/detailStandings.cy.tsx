import GameDetailView from '../../../entrypoints/popup/components/gameDetailView';
import { MockGameSimulator } from '@arenaswap/core';
import type { Game } from '@arenaswap/core/types';
import { mockBoxScorePayloads } from '@arenaswap/sideline/mockBoxScores';
import { mockStandingsPayloads } from '@arenaswap/sideline/mockStandings';
import { prefetchGameDetail } from '@arenaswap/sideline';
import de from '../../../locales/de.json';
import en from '../../../locales/en.json';
import es from '../../../locales/es.json';
import fil from '../../../locales/fil.json';
import fr from '../../../locales/fr.json';
import itLocale from '../../../locales/it.json';
import ja from '../../../locales/ja.json';
import ko from '../../../locales/ko.json';
import ptBR from '../../../locales/pt_BR.json';
import ptPT from '../../../locales/pt_PT.json';
import zhCN from '../../../locales/zh_CN.json';
import zhTW from '../../../locales/zh_TW.json';

const locales = { de, en, es, fil, fr, it: itLocale, ja, ko, pt_BR: ptBR, pt_PT: ptPT, zh_CN: zhCN, zh_TW: zhTW };

const crestPixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

const seededGames = new MockGameSimulator().seed();

const demoGame = (id: string): Game => {
	const game = seededGames.find(candidate => candidate.id === id)!;
	return {
		...game,
		homeTeam: { ...game.homeTeam, logo: crestPixel },
		awayTeam: { ...game.awayTeam, logo: crestPixel },
	};
};

const football = demoGame('mock-5');
const fetchedFootball: Game = { ...football, id: '401000005' };
const fetchedSummaryUrl = /\/summary\?event=401000005/;
const basketball = demoGame('mock-2');
const soccer = demoGame('mock-12');
const noTable = demoGame('mock-10');
const preGame = demoGame('mock-6');

const detail = (game: Game) => (
	<GameDetailView
		game={game}
		excitementResult={undefined}
		scoreHistory={[]}
		powerScoreHistory={[]}
		proTipsEnabled={false}
		gameBoosts={{}}
		bettingPrefs={{ bettingEnabled: false }}
		weatherPrefs={{ temperatureUnit: 'F' }}
		decorationPrefs={{ holidayDecorationsEnabled: false, holidaySnowEnabled: false, holidayLightsEnabled: false, holidayLeavesEnabled: false, holidayChristmasEnabled: false, holidayBuntingEnabled: false, holidayFireworksEnabled: false }}
		favoriteTeamIds={new Set<string>()}
		openTabs={[] as never}
		registry={[]}
		onToggleFavoriteTeam={() => {}}
		onRegistryChange={() => {}}
		formatTabLabel={() => ''}
		onSetGameBoost={() => {}}
		onBack={() => {}}
	/>
);

const mount = (game: Game) => cy.mount(detail(game));

const openStandings = (game: Game) => {
	mount(game);
	cy.get(`#gd-tab-${game.id}-standings`).click();
};

describe('detail screen tab strip', () => {
	beforeEach(() => {
		cy.viewport(320, 560);
	});

	it('files a live game under three tabs', () => {
		mount(football);
		cy.get('.gd-tabs [role="tab"]').should('have.length', 3);
		cy.get('.gd-tabs [role="tab"]').then($tabs => {
			expect([...$tabs].map(tab => tab.textContent?.trim()))
				.to.deep.equal([en.detail.tabOverview, en.box.heading, en.detail.tabStandings]);
		});
	});

	it('opens on the overview, which is where the PowerScore is', () => {
		mount(football);
		cy.get('.gd-tabs .nav-link.active').should('have.text', en.detail.tabOverview);
		cy.get('.tab-pane.active .powerscore-breakdown').should('exist');
		cy.get('.gd-standings').should('not.be.visible');
	});

	it('draws no strip at all for a league with neither a box score nor a table', () => {
		mount(noTable);
		cy.get('.gd-tabs').should('not.exist');
		cy.get('.gd-setup, .gd-pregame-setup').should('exist');
	});

	it('offers a table but no box score before a start', () => {
		mount(preGame);
		// Quirk: `should`, not `then`: the Matchup fixture arrives on a dynamic import, a beat after the table.
		cy.get('.gd-tabs [role="tab"]').should($tabs => {
			expect([...$tabs].map(tab => tab.textContent?.trim()))
				.to.deep.equal([en.detail.tabOverview, en.detail.tabMatchup, en.detail.tabStandings]);
		});
	});

	// Quirk: Bootstrap's plugin owns the active classes and `aria-selected`, so a `className` recomputed
	// from React state would reset the plugin's work on the next re-render.
	it('hands the selection to Bootstrap, which moves it and the aria with it', () => {
		mount(football);
		cy.get(`#gd-tab-${football.id}-standings`).click();
		cy.get(`#gd-tab-${football.id}-standings`)
			.should('have.class', 'active')
			.and('have.attr', 'aria-selected', 'true');
		cy.get(`#gd-tab-${football.id}-overview`)
			.should('not.have.class', 'active')
			.and('have.attr', 'aria-selected', 'false');
	});

	it('shows exactly one pane, and the one the selected tab points at', () => {
		mount(football);
		cy.get(`#gd-tab-${football.id}-box`).click();
		cy.get('.tab-pane.active').should('have.length', 1);
		cy.get('.tab-pane.active').should('have.id', `gd-pane-${football.id}-box`);
		cy.get('.tab-pane.active .gd-box').should('exist');
	});

	it('keeps the reader on the tab they chose when the game goes final', () => {
		mount(football).then(({ rerender }) => {
			cy.get(`#gd-tab-${football.id}-box`).click();
			cy.get('.tab-pane.active').should('have.id', `gd-pane-${football.id}-box`);
			rerender(detail({ ...football, status: 'post' }));
		});
		cy.get('.gd-tabs .nav-link.active').should('have.text', en.box.heading);
		cy.get('.tab-pane.active').should('have.id', `gd-pane-${football.id}-box`);
	});

	it('keeps the overview mounted when the strip arrives', () => {
		cy.intercept({ url: fetchedSummaryUrl }, { body: mockBoxScorePayloads['mock-5'], delay: 300 });
		cy.intercept({ url: /\/standings\?level=3/ }, { body: mockStandingsPayloads['mock-5'], delay: 300 });
		mount(fetchedFootball);
		cy.get('.gd-tabs').should('not.exist');
		cy.get('.powerscore-breakdown').then($breakdown => { $breakdown[0]!.dataset.probe = 'kept'; });
		cy.get('.gd-tabs [role="tab"]').should('have.length', 3);
		cy.get('.tab-pane.active .powerscore-breakdown').should('have.attr', 'data-probe', 'kept');
	});

	it('opens on the requests a hover already finished', () => {
		cy.intercept({ url: fetchedSummaryUrl }, { body: mockBoxScorePayloads['mock-5'] }).as('summary');
		cy.intercept({ url: /\/standings\?level=3/ }, { body: mockStandingsPayloads['mock-5'] }).as('standings');
		cy.then(() => prefetchGameDetail(fetchedFootball));
		cy.wait(['@summary', '@standings']);
		mount(fetchedFootball);
		cy.get('.gd-tabs [role="tab"]').should('have.length', 3);
		cy.get('@summary.all').should('have.length', 1);
		cy.get('@standings.all').should('have.length', 1);
	});

	it('asks again at tip-off, since the pre-game answer has no box score in it', () => {
		cy.intercept({ url: fetchedSummaryUrl }, { body: mockBoxScorePayloads['mock-5'] }).as('summary');
		cy.intercept({ url: /\/standings\?level=3/ }, { body: mockStandingsPayloads['mock-5'] });
		mount({ ...fetchedFootball, status: 'pre' }).then(({ rerender }) => {
			cy.wait('@summary');
			cy.then(() => rerender(detail(fetchedFootball)));
		});
		cy.get(`#gd-tab-${fetchedFootball.id}-box`).should('exist');
		cy.get('@summary.all').should('have.length', 2);
	});

	it('reopens on the same requests when the screen is left and opened again', () => {
		cy.intercept({ url: fetchedSummaryUrl }, { body: mockBoxScorePayloads['mock-5'] }).as('summary');
		cy.intercept({ url: /\/standings\?level=3/ }, { body: mockStandingsPayloads['mock-5'] }).as('standings');
		mount(fetchedFootball);
		cy.get('.gd-tabs [role="tab"]').should('have.length', 3);
		cy.mount(<div />);
		mount(fetchedFootball);
		cy.get('.gd-tabs [role="tab"]').should('have.length', 3);
		cy.get('@summary.all').should('have.length', 1);
		cy.get('@standings.all').should('have.length', 1);
	});

	it('draws one rule between the strip and the first section, not two', () => {
		mount({ ...football, status: 'post' });
		cy.get('.gd-tabs [role="tab"]').should('have.length.at.least', 2);
		cy.get('.tab-pane.active > :first-child').should('have.class', 'game-info-panel')
			.and('have.css', 'border-top-width', '0px');
	});

	it('labels the shown pane with the tab that opened it', () => {
		mount(football);
		cy.get(`#gd-tab-${football.id}-standings`).click();
		cy.get('.tab-pane.active')
			.should('have.attr', 'aria-labelledby', `gd-tab-${football.id}-standings`);
	});

	it('moves the selection with the arrow keys, which the plugin binds', () => {
		mount(football);
		cy.get('.gd-tabs [role="tab"]').eq(0).focus().trigger('keydown', { key: 'ArrowRight' });
		cy.get('.gd-tabs .nav-link.active').should('have.text', en.box.heading);

		cy.focused().trigger('keydown', { key: 'End' });
		cy.get('.gd-tabs .nav-link.active').should('have.text', en.detail.tabStandings);
		cy.focused().trigger('keydown', { key: 'Home' });
		cy.get('.gd-tabs .nav-link.active').should('have.text', en.detail.tabOverview);
	});

	it('leaves Up and Down to scroll the popup instead of switching tabs', () => {
		mount(football);
		cy.get('.gd-tabs [role="tab"]').eq(0).focus().trigger('keydown', { key: 'ArrowDown' });
		cy.get('.gd-tabs .nav-link.active').should('have.text', en.detail.tabOverview);
		cy.focused().trigger('keydown', { key: 'ArrowUp' });
		cy.get('.gd-tabs .nav-link.active').should('have.text', en.detail.tabOverview);
		cy.focused().trigger('keydown', { key: 'ArrowRight' });
		cy.get('.gd-tabs .nav-link.active').should('have.text', en.box.heading);
	});

	// Quirk: The plugin sets `tabindex="-1"` on the tabs it is not on and leaves the attribute off the
	// one it is, a button being focusable without it — so the property is what states the
	// contract here, not the attribute.
	it('keeps the strip one tab stop, with the selection roving inside it', () => {
		mount(football);
		// Quirk: `should` rather than `then`: the third tab appears when the box score resolves and the
		// plugin is attached in an effect a commit later, so a single read lands before either.
		cy.get('.gd-tabs [role="tab"]').should($tabs => {
			const stops = [...$tabs].map(tab => (tab as HTMLButtonElement).tabIndex);
			expect(stops).to.deep.equal([0, -1, -1]);
		});
		cy.get(`#gd-tab-${football.id}-standings`).click();
		cy.get('.gd-tabs [role="tab"]').should($tabs => {
			const stops = [...$tabs].map(tab => (tab as HTMLButtonElement).tabIndex);
			expect(stops, 'the one tab stop follows the selection').to.deep.equal([-1, -1, 0]);
		});
	});

	it('reads on the dark shell rather than borrowing the light card colours', () => {
		mount(football);
		cy.get('.gd-tabs [role="tab"].active').then($tab => {
			const style = getComputedStyle($tab[0]);
			expect(style.color).to.equal('rgb(247, 92, 3)');
			expect(style.backgroundColor).to.equal('rgba(0, 0, 0, 0)');
		});
		cy.get('.gd-tabs [role="tab"]').not('.active').first().then($tab => {
			expect(getComputedStyle($tab[0]).color).to.equal('rgb(139, 148, 158)');
		});
	});

	it('divides the width evenly so the underline measures the tab, not the word', () => {
		mount(football);
		cy.get('.gd-tabs [role="tab"]').then($tabs => {
			const widths = [...$tabs].map(tab => Math.round(tab.getBoundingClientRect().width));
			expect(Math.max(...widths) - Math.min(...widths)).to.be.at.most(1);
		});
	});

	it('fits every locale\'s tab labels on one line', () => {
		mount(football);
		cy.get('.gd-tabs [role="tab"]').then($tabs => {
			const baseline = [...$tabs].map(tab => tab.getBoundingClientRect().height);
			for (const [code, bundle] of Object.entries(locales)) {
				const labels = [
					(bundle as typeof en).detail.tabOverview,
					(bundle as typeof en).box.heading,
					(bundle as typeof en).detail.tabStandings,
				];
				[...$tabs].forEach((tab, index) => {
					const original = tab.textContent;
					tab.textContent = labels[index]!;
					expect(tab.getBoundingClientRect().height, `${code} tab ${index} on one line`)
						.to.be.at.most(baseline[index]! + 1);
					expect(tab.scrollWidth, `${code} tab ${index} inside its share of the strip`)
						.to.be.at.most(tab.clientWidth + 1);
					tab.textContent = original;
				});
			}
		});
	});
});

describe('standings table', () => {
	beforeEach(() => {
		cy.viewport(320, 560);
	});

	it('prints the whole league, not the matchup division', () => {
		openStandings(football);
		cy.get('.gd-standings-group').should('have.length', 8);
		cy.get('.gd-standings-table tbody tr').should('have.length', 32);
	});

	it('heads each conference once, over the divisions inside it', () => {
		openStandings(football);
		cy.get('.gd-standings-conference').then($headings => {
			expect([...$headings].map(heading => heading.textContent))
				.to.deep.equal(['American Football Conference', 'National Football Conference']);
		});
		cy.get('.gd-standings-group .gd-box-subheading').then($headings => {
			expect([...$headings].map(heading => heading.textContent)).to.deep.equal([
				'AFC East', 'AFC North', 'AFC South', 'AFC West',
				'NFC East', 'NFC North', 'NFC South', 'NFC West',
			]);
		});
	});

	it('gives basketball its six divisions under two conferences', () => {
		openStandings(basketball);
		cy.get('.gd-standings-conference').should('have.length', 2);
		cy.get('.gd-standings-group').should('have.length', 6);
		cy.get('.gd-standings-table tbody tr').should('have.length', 30);
	});

	it('draws no conference heading over a flat league table', () => {
		openStandings(soccer);
		cy.get('.gd-standings-conference').should('not.exist');
		cy.get('.gd-standings-group').should('have.length', 1);
		cy.get('.gd-standings-table tbody tr').should('have.length', 20);
	});

	it('heads a football table the way a football table is headed', () => {
		openStandings(football);
		cy.get('.gd-standings-table').first().find('thead th').then($th => {
			expect([...$th].map(th => th.textContent)).to.deep.equal([
				en.standings.wins, en.standings.losses, en.standings.ties, en.standings.winPercent,
			]);
		});
	});

	it('washes the two rows in the matchup and leaves the other thirty alone', () => {
		openStandings(football);
		cy.get('.gd-standings-table tbody tr').then($rows => {
			const washed = [...$rows].filter(row => getComputedStyle(row).backgroundImage !== 'none');
			expect(washed).to.have.length(2);
			expect(washed.map(row => row.querySelector('.gd-standings-name')?.textContent))
				.to.deep.equal(['Philadelphia', 'Dallas']);
		});
	});

	it('marks the two rows for a screen reader, not only for the eye', () => {
		openStandings(football);
		cy.get('.gd-standings-table tbody tr[aria-current="true"]').should('have.length', 2);
	});

	it('draws each matchup team name in its own readable ink', () => {
		openStandings(football);
		cy.contains('.gd-standings-name', 'Philadelphia').should('have.css', 'color', 'rgb(0, 76, 84)');
		cy.contains('.gd-standings-name', 'Dallas').should('have.attr', 'title', 'Dallas');
		cy.contains('.gd-standings-name', 'Dallas').should('have.css', 'color', 'rgb(0, 53, 148)');
	});

	it('leaves every other name on the card default ink', () => {
		openStandings(football);
		cy.contains('.gd-standings-name', 'Buffalo').should('have.css', 'color', 'rgb(17, 24, 39)');
	});

	it('numbers a league table and leaves a division unnumbered', () => {
		openStandings(soccer);
		cy.get('.gd-standings-table tbody tr').eq(0).find('.gd-standings-rank').should('have.text', '1');
		openStandings(football);
		cy.get('.gd-standings-rank').should('not.exist');
	});

	it('reads the record strings a college conference sends instead of a win column', () => {
		openStandings(preGame);
		cy.get('.gd-standings-table').first().find('thead th').then($th => {
			expect([...$th].map(th => th.textContent))
				.to.deep.equal([en.standings.conference, en.standings.overall]);
		});
		cy.get('.gd-standings-conference').should('not.exist');
	});

	it('never pushes a cell past the popup edge, in any sport', () => {
		for (const game of [football, basketball, soccer, preGame]) {
			openStandings(game);
			cy.get('.gd-standings-table td, .gd-standings-table th').each($cell => {
				expect($cell[0].getBoundingClientRect().right, `${game.id} cell within 320px`)
					.to.be.at.most(320);
			});
		}
	});

	it('gives the name column away first rather than clipping a number', () => {
		openStandings(soccer);
		cy.get('.gd-standings-table tbody td').each($cell => {
			expect($cell[0].scrollWidth, 'number cell untruncated').to.be.at.most($cell[0].clientWidth + 1);
		});
		cy.contains('.gd-standings-name', 'Manchester City').then($name => {
			const element = $name[0];
			const numbersBefore = [...element.closest('tr')!.querySelectorAll('td')]
				.map(cell => Math.round(cell.getBoundingClientRect().width));

			element.textContent = 'Wolverhampton Wanderers Football Club';
			expect(element.scrollWidth, 'a longer name clips').to.be.greaterThan(element.clientWidth);
			expect(element.closest('th')!.getBoundingClientRect().right).to.be.at.most(320);

			const numbersAfter = [...element.closest('tr')!.querySelectorAll('td')]
				.map(cell => Math.round(cell.getBoundingClientRect().width));
			expect(numbersAfter, 'the numbers keep their columns').to.deep.equal(numbersBefore);
		});
	});
});
