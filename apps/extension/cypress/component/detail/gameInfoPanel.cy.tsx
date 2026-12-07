import GameDetailView from '../../../entrypoints/popup/components/gameDetailView';
import GameInfoPanel from '../../../entrypoints/popup/components/gameInfoPanel';
import { fetchGames } from '@arenaswap/sideline';
import { LocaleContext } from '@arenaswap/ui/src/components/i18nContext';
import type { Game, PowerScoreResult } from '@arenaswap/core/types';
import de from '../../../locales/de.json';
import en from '../../../locales/en.json';
import es from '../../../locales/es.json';
import fil from '../../../locales/fil.json';
import fr from '../../../locales/fr.json';
// Quirk: not `it` — that would shadow Mocha's global it() and break every test in this file.
import itLocale from '../../../locales/it.json';
import ja from '../../../locales/ja.json';
import ko from '../../../locales/ko.json';
import ptBR from '../../../locales/pt_BR.json';
import ptPT from '../../../locales/pt_PT.json';
import zhCN from '../../../locales/zh_CN.json';
import zhTW from '../../../locales/zh_TW.json';

const locales = { de, en, es, fil, fr, it: itLocale, ja, ko, pt_BR: ptBR, pt_PT: ptPT, zh_CN: zhCN, zh_TW: zhTW };
const labelKeys = ['infoWatch', 'infoVenue', 'infoWeather', 'infoLine', 'infoAttendance', 'infoEnded', 'infoSurface', 'infoTickets'] as const;

const liveGame: Game = {
	id: 'mock-7',
	league: 'nfl',
	sportType: 'football',
	status: 'in',
	period: 3,
	clockSeconds: 402,
	venueName: 'Arrowhead Stadium',
	broadcasts: ['CBS', 'Paramount+', 'Westwood One'],
	weather: { temperatureF: 34, conditionLabel: 'Light Snow' },
	odds: { details: 'KC -3.5', overUnder: 47.5, provider: { name: 'ESPN BET' } },
	homeTeam: { id: '1', name: 'Kansas City Chiefs', abbreviation: 'KC', score: 21 },
	awayTeam: { id: '3', name: 'Buffalo Bills', abbreviation: 'BUF', score: 24 },
};

const excitement: PowerScoreResult = {
	gameId: 'mock-7',
	total: 72,
	closeness: 24,
	lateGame: 18,
	momentum: 16,
	leadChanges: 8,
	comeback: 6,
	favoriteBonus: 0,
	favoriteTeamCount: 0,
	reason: 'close game, lead changes',
};

const mountPanel = (game: Game, gameDurationMins: number | null) => {
	cy.mount(
		<GameInfoPanel
			game={game}
			bettingPrefs={{ bettingEnabled: false }}
			weatherPrefs={{ temperatureUnit: 'F' }}
			gameDurationMins={gameDurationMins}
		/>,
	);
};

// Quirk: An inline run reports one client rect per line it occupies.
const lineCount = (el: HTMLElement): number => el.getClientRects().length;

const expectedTime = (startIso: string, mins: number): string => (
	new Date(new Date(startIso).getTime() + (mins * 60_000))
		.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
);

const mountDetail = (game: Game, bettingEnabled = true) => {
	cy.mount(
		<GameDetailView
			game={game}
			excitementResult={game.status === 'pre' ? undefined : excitement}
			scoreHistory={[]}
			powerScoreHistory={[]}
			proTipsEnabled={false}
			gameBoosts={{}}
			bettingPrefs={{ bettingEnabled }}
			weatherPrefs={{ temperatureUnit: 'F' }}
			decorationPrefs={{ holidayDecorationsEnabled: false, holidaySnowEnabled: false, holidayLightsEnabled: false, holidayLeavesEnabled: false, holidayChristmasEnabled: false, holidayBuntingEnabled: false, holidayFireworksEnabled: false }}
			onSetGameBoost={() => {}}
			onBack={() => {}}
		/>,
	);
};

describe('game info panel', () => {
	beforeEach(() => {
		cy.viewport(320, 560);
	});

	it('gives broadcast, venue and line a row each', () => {
		mountDetail(liveGame);
		cy.get('.game-info-row').should('have.length', 3);
		cy.get('.game-info-row').eq(0).should('contain.text', 'CBS • Paramount+ • Westwood One');
		cy.get('.game-info-row').eq(1).should('contain.text', 'Arrowhead Stadium');
		cy.get('.game-info-row').eq(2).should('contain.text', 'KC -3.5 • O/U 47.5');
	});

	it('stacks the location under the venue name, unbolded', () => {
		mountDetail({ ...liveGame, venueLocation: 'Kansas City, MO' });
		cy.get('.game-info-venue-name').should('have.text', 'Arrowhead Stadium');
		cy.get('.game-info-venue-location').should('have.text', 'Kansas City, MO');
		cy.get('.game-info-venue-name').then(([name]: JQuery<HTMLElement>) => {
			cy.get('.game-info-venue-location').should(([location]: JQuery<HTMLElement>) => {
				const nameWeight = Number(getComputedStyle(name).fontWeight);
				const locationWeight = Number(getComputedStyle(location).fontWeight);
				expect(nameWeight, 'venue name is the bolder of the two').to.be.greaterThan(locationWeight);
				expect(location.getBoundingClientRect().top, 'location sits on its own line below')
					.to.be.greaterThan(name.getBoundingClientRect().bottom - 1);
			});
		});
	});

	it('drops to the location alone when ESPN names no building', () => {
		mountDetail({ ...liveGame, venueName: undefined, venueLocation: 'Kansas City, MO' });
		cy.get('.game-info-row').should('have.length', 3);
		cy.get('.game-info-venue-name').should('not.exist');
		cy.get('.game-info-row').eq(1).should('contain.text', 'Kansas City, MO');
	});

	it('keeps the longest venue block inside the panel', () => {
		mountDetail({
			...liveGame,
			venueName: 'Mercedes-Benz Superdome',
			venueLocation: 'New Orleans, Louisiana',
			weather: undefined,
		});
		cy.get('.game-info-row').eq(1).find('.game-info-value').then(([value]: JQuery<HTMLElement>) => {
			const column = value.getBoundingClientRect().width;
			for (const selector of ['.game-info-venue-name', '.game-info-venue-location']) {
				const line = value.querySelector(selector) as HTMLElement;
				const probe = line.cloneNode(true) as HTMLElement;
				probe.style.cssText = 'width:auto;display:inline-block;white-space:nowrap;position:absolute;visibility:hidden';
				value.appendChild(probe);
				expect(probe.getBoundingClientRect().width, `${selector} fits the value column on one line`)
					.to.be.at.most(column);
				probe.remove();
			}
		});
	});

	it('rides the weather inside the venue row', () => {
		mountDetail(liveGame);
		cy.get('.game-info-row').eq(1).find('.game-info-weather').should('contain.text', 'Light Snow • 34°F');
		cy.get('.game-info-weather').should('have.length', 1);
	});

	it('gives the weather its own row when the venue is unknown', () => {
		mountDetail({ ...liveGame, venueName: undefined });
		cy.get('.game-info-row').should('have.length', 3);
		cy.get('.game-info-row').eq(1).should('contain.text', 'Light Snow • 34°F');
		cy.get('.game-info-weather').should('not.exist');
	});

	it('drops the weather line when the game carries no reading', () => {
		mountDetail({ ...liveGame, weather: undefined });
		cy.get('.game-info-row').should('have.length', 3);
		cy.get('.game-info-weather').should('not.exist');
	});

	// Quirk: The feed sends the stadium postcode's outdoor forecast for a dome exactly as for an open
	// roof. Both the venue block and the reading are verbatim from the live NFL scoreboard on 2026-09-09.
	it('drops the outdoor forecast ESPN sends for a dome', () => {
		const domeEvent = {
			id: 'dome',
			date: '2026-09-14T17:00:00.000Z',
			weather: { displayValue: 'Mostly cloudy', temperature: 80, highTemperature: 80, conditionId: '6' },
			competitions: [{
				competitors: [
					{ id: 'h', homeAway: 'home', score: '17', team: { displayName: 'Detroit Lions', abbreviation: 'DET' } },
					{ id: 'a', homeAway: 'away', score: '14', team: { displayName: 'Chicago Bears', abbreviation: 'CHI' } },
				],
				status: { period: 3, displayClock: '5:00', type: { state: 'in', name: 'STATUS_IN_PROGRESS' } },
				venue: { fullName: 'Ford Field', address: { city: 'Detroit', state: 'MI' }, indoor: true },
			}],
		};
		cy.stub(window, 'fetch').resolves({
			ok: true,
			status: 200,
			headers: new Headers(),
			json: () => Promise.resolve({ events: [domeEvent] }),
		} as unknown as Response);

		cy.then(() => fetchGames(['nfl'])).then((games: Game[]) => {
			expect(games[0]?.venueName, 'the parser reached the dome payload').to.equal('Ford Field');
			mountDetail(games[0]!);
		});
		cy.get('.game-info-row').eq(0).should('contain.text', 'Ford Field').and('contain.text', 'Detroit, MI');
		cy.get('.game-info-weather').should('not.exist');
		cy.get('.game-info-panel').should('not.contain.text', 'Mostly cloudy').and('not.contain.text', '80°F');
	});

	it('keeps the odds provider inside the line row', () => {
		mountDetail(liveGame);
		cy.get('.game-info-row').eq(2).find('.game-info-attribution').should('contain.text', 'ESPN BET');
		// Quirk: gated on data-bs-original-title because Bootstrap arrives on a lazily imported chunk and
		// only takes ownership of the element once it lands.
		cy.get('.game-info-attribution').should('have.attr', 'data-bs-original-title');
		cy.get('.game-info-attribution').trigger('mouseover');
		cy.get('.tooltip.show').should('be.visible')
			.and('contain.text', 'Odds provided by')
			.and('contain.text', 'ESPN BET');
		cy.get('.game-info-attribution').trigger('mouseout');
	});

	it('shows the sportsbook logo drawn for the colour mode the popup is in', () => {
		const lightLogo = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="12"><rect width="40" height="12" fill="black"/></svg>';
		const darkLogo = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="12"><rect width="40" height="12" fill="white"/></svg>';
		document.documentElement.dataset.bsTheme = 'light';
		mountDetail({ ...liveGame, odds: { ...liveGame.odds, provider: { name: 'DraftKings', logoUrl: lightLogo, darkLogoUrl: darkLogo } } });
		cy.get('.odds-provider-logo').should('have.attr', 'src', lightLogo);
		cy.then(() => { document.documentElement.dataset.bsTheme = 'dark'; });
		cy.get('.odds-provider-logo').should('have.attr', 'src', darkLogo);
		cy.then(() => { delete document.documentElement.dataset.bsTheme; });
	});

	it('drops the line row when betting display is off', () => {
		mountDetail(liveGame, false);
		cy.get('.game-info-row').should('have.length', 2);
		cy.get('.game-info-panel').should('not.contain.text', 'O/U');
	});

	it('renders nothing at all when the game carries none of it', () => {
		mountDetail({ ...liveGame, venueName: undefined, broadcasts: undefined, weather: undefined, odds: undefined });
		cy.get('.game-info-panel').should('not.exist');
	});

	it('trails the breakdown on a live game', () => {
		mountDetail(liveGame);
		cy.get('.game-info-panel').then(([panel]: JQuery<HTMLElement>) => {
			cy.get('.powerscore-breakdown').should(([breakdown]: JQuery<HTMLElement>) => {
				expect(panel.getBoundingClientRect().top, 'panel below the breakdown once live')
					.to.be.greaterThan(breakdown.getBoundingClientRect().top);
			});
		});
	});

	it('still renders before the game starts', () => {
		mountDetail({ ...liveGame, status: 'pre', period: 0, startTime: new Date(Date.now() + 3600_000).toISOString() });
		cy.get('.game-info-panel').should('exist');
		cy.get('.game-info-row').should('have.length', 3);
	});

	// Quirk: The feed publishes no completion timestamp, so the finish time is the start it did publish
	// plus the duration it did publish.
	describe('the finish time', () => {
		const finalGame: Game = {
			...liveGame,
			status: 'post',
			period: 9,
			clockSeconds: 0,
			startTime: '2026-09-06T16:10:00.000Z',
		};

		it('adds the duration to the start rather than printing an estimate', () => {
			mountPanel(finalGame, 194);
			cy.contains(en.detail.infoEnded).should('exist');
			cy.contains(expectedTime('2026-09-06T16:10:00.000Z', 194)).should('exist');
		});

		it('draws no row on a sport that reports no duration', () => {
			mountPanel(finalGame, null);
			cy.contains(en.detail.infoEnded).should('not.exist');
			cy.get('.bi-flag').should('not.exist');
		});

		it('draws no row without a start time to add it to', () => {
			mountPanel({ ...finalGame, startTime: undefined }, 194);
			cy.contains(en.detail.infoEnded).should('not.exist');
		});

		it('sits above the attendance, since the game ended before the gate was counted', () => {
			mountPanel({ ...finalGame, attendance: 40000 }, 194);
			cy.get('.game-info-row').then(rows => {
				const labels = [...rows].map(r => r.querySelector('.game-info-label')?.textContent);
				expect(labels.indexOf(en.detail.infoEnded))
					.to.be.lessThan(labels.indexOf(en.detail.infoAttendance));
			});
		});

		it('keeps the time on one line beside its label', () => {
			mountPanel(finalGame, 194);
			cy.get('.game-info-row').last().find('.game-info-value-strong').should($value => {
				expect(lineCount($value[0]), 'the time occupies a single line').to.equal(1);
			});
		});
	});

	describe('attendance', () => {
		const finalGame: Game = {
			...liveGame,
			status: 'post',
			period: 4,
			clockSeconds: 0,
			venueLocation: 'Kansas City, MO',
			attendance: 73426,
		};

		it('gets a row of its own once the game is over', () => {
			mountDetail(finalGame);
			cy.get('.game-info-row').should('have.length', 4);
			cy.get('.game-info-row').eq(2).should('contain.text', 'Attendance');
			cy.get('.game-info-row').eq(2).should('contain.text', '73,426');
		});

		it('sits under the venue, which is the fact it belongs to', () => {
			mountDetail(finalGame);
			cy.get('.game-info-row').eq(1).should('contain.text', 'Arrowhead Stadium');
			cy.get('.game-info-row').eq(2).find('.bi-people').should('exist');
		});

		// Quirk: The field is on every scoreboard payload and reads 0 until the game is final.
		it('draws no row while the game is still being played', () => {
			mountDetail(liveGame);
			cy.get('.game-info-row').should('have.length', 3);
			cy.get('.bi-people').should('not.exist');
		});

		it('draws no row on a finished game ESPN never announced a figure for', () => {
			mountDetail({ ...finalGame, attendance: undefined });
			cy.get('.game-info-row').should('have.length', 3);
			cy.get('.bi-people').should('not.exist');
		});

		it('groups the digits, which is what makes a five-figure crowd readable at 320px', () => {
			mountDetail(finalGame);
			cy.get('.game-info-row').eq(2).find('.game-info-value-strong')
				.should('have.text', (73426).toLocaleString());
		});

		it('keeps the number on one line beside its label', () => {
			mountDetail({ ...finalGame, attendance: 105000 });
			cy.get('.game-info-row').eq(2).find('.game-info-value-strong').should($value => {
				expect(lineCount($value[0]), 'the figure occupies a single line').to.equal(1);
			});
		});
	});

	it('fits every locale label in the label column', () => {
		mountDetail(liveGame);
		cy.get('.game-info-label').first().then(([label]: JQuery<HTMLElement>) => {
			const column = label.getBoundingClientRect().width;
			const probe = label.cloneNode(true) as HTMLElement;
			probe.style.cssText = 'width:auto;display:inline-block;position:absolute;visibility:hidden';
			label.parentElement?.appendChild(probe);
			for (const [name, locale] of Object.entries(locales)) {
				const detail = locale.detail as unknown as Record<string, string>;
				for (const key of labelKeys) {
					probe.textContent = detail[key] ?? '';
					expect(probe.getBoundingClientRect().width, `${name}.${key} fits the label column`)
						.to.be.at.most(column);
				}
			}
			probe.remove();
		});
	});
});

describe('gameInfoPanel ticket price', () => {
	it('formats the price in the display locale rather than the browser\'s', () => {
		cy.mount(
			<LocaleContext.Provider value='de'>
				<GameInfoPanel
					game={liveGame}
					bettingPrefs={{ bettingEnabled: false }}
					weatherPrefs={{ temperatureUnit: 'F' }}
					gameDurationMins={null}
					tickets={{ url: 'https://example.com/tickets', minPrice: 1234 }}
				/>
			</LocaleContext.Provider>,
		);
		cy.get('.game-info-link').should('have.text', en.detail.ticketsFrom.replace('{price}', (1234).toLocaleString('de', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })));
	});
});

const photo = (fill: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="${fill}"/></svg>`)}`;

// Quirk: Jaguars at Ravens, 2026-11-05: football sends a photo from inside the stadium and one from outside.
describe('gameInfoPanel venue photo', () => {
	const inside = photo('#1d5a35');
	const outside = photo('#5a6472');
	const baltimore: Game = { ...liveGame, venueName: 'M&T Bank Stadium', venueLocation: 'Baltimore, MD', weather: { temperatureF: 51, conditionLabel: 'Rain' } };

	const mountWith = (venue: Parameters<typeof GameInfoPanel>[0]['venue']) => cy.mount(
		<div style={{ width: '296px' }}>
			<GameInfoPanel game={baltimore} bettingPrefs={{ bettingEnabled: false }} weatherPrefs={{ temperatureUnit: 'F' }} venue={venue} />
		</div>,
	);

	it('heads the panel with the inside shot and moves the venue onto it', () => {
		mountWith({ photos: { main: outside, interior: inside }, surface: 'grass' });
		cy.get('.gd-venue-photo img').should('have.attr', 'src', inside);
		cy.get('.gd-venue-caption').should('contain.text', 'M&T Bank Stadium').and('contain.text', 'Baltimore, MD');
		cy.get('.game-info-label').should('not.contain.text', 'Venue');
		cy.contains('.game-info-row', 'Weather').should('contain.text', 'Rain');
		cy.contains('.game-info-row', 'Surface').should('contain.text', 'Grass');
	});

	it('switches to the outside shot and back', () => {
		mountWith({ photos: { main: outside, interior: inside } });
		cy.contains('.gd-venue-toggle label', 'Outside').click();
		cy.get('.gd-venue-photo img').should('have.attr', 'src', outside);
		cy.contains('.gd-venue-toggle label', 'Inside').click();
		cy.get('.gd-venue-photo img').should('have.attr', 'src', inside);
	});

	it('offers no switch when there is only one photo', () => {
		mountWith({ photos: { main: outside } });
		cy.get('.gd-venue-photo img').should('have.attr', 'src', outside);
		cy.get('.gd-venue-toggle').should('not.exist');
	});

	it('brings the venue row back when the photo will not load', () => {
		mountWith({ photos: { interior: 'data:image/png;base64,AAAA' } });
		cy.get('.gd-venue-photo').should('not.exist');
		cy.contains('.game-info-row', 'Venue').should('contain.text', 'M&T Bank Stadium');
	});

	it('keeps today\'s venue row when there is no photo', () => {
		mountWith(null);
		cy.get('.gd-venue-photo').should('not.exist');
		cy.contains('.game-info-row', 'Venue').should('contain.text', 'Baltimore, MD');
	});
});

const networkLogo = (fill: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="80"><rect width="300" height="80" fill="${fill}"/></svg>`)}`;

// Quirk: An ACC Network and an ESPNU broadcast, as the 2026-11-06 college scoreboard sent them.
const networkGame: Game = {
	...liveGame,
	broadcasts: ['ACC Network', 'ESPNU', 'Local TV'],
	broadcastLogos: {
		'ACC Network': { logo: networkLogo('#013ca6'), darkLogo: networkLogo('#ffffff') },
		ESPNU: { logo: networkLogo('#d00000') },
	},
};

describe('network logos in Game Info', () => {
	const mountNetworks = (theme: 'dark' | 'light') => {
		cy.document().then(doc => doc.documentElement.setAttribute('data-bs-theme', theme));
		cy.mount(<GameInfoPanel game={networkGame} bettingPrefs={{ bettingEnabled: false }} weatherPrefs={{ temperatureUnit: 'F' }} />);
	};

	afterEach(() => {
		cy.document().then(doc => doc.documentElement.removeAttribute('data-bs-theme'));
	});

	it('uses the dark-ground artwork in dark mode, and the colour artwork where that is all there is', () => {
		mountNetworks('dark');
		cy.get('.game-info-networks img').should('have.length', 2);
		cy.get('.game-info-networks img[alt="ACC Network"]').should('have.attr', 'src', networkLogo('#ffffff'));
		cy.get('.game-info-networks img[alt="ESPNU"]').should('have.attr', 'src', networkLogo('#d00000'));
	});

	it('uses the colour artwork in light mode', () => {
		mountNetworks('light');
		cy.get('.game-info-networks img[alt="ACC Network"]').should('have.attr', 'src', networkLogo('#013ca6'));
	});
});
describe('Game Info spacing', () => {
	const ravens: Game = { ...networkGame, venueName: 'M&T Bank Stadium', venueLocation: 'Baltimore, MD' };

	beforeEach(() => {
		cy.mount(
			<div style={{ width: '296px' }}>
				<GameInfoPanel
					game={ravens}
					bettingPrefs={{ bettingEnabled: false }}
					weatherPrefs={{ temperatureUnit: 'F' }}
					venue={{ photos: { interior: photo('#1d5a35') }, surface: 'grass' }}
					tickets={{ url: 'https://example.com/tickets', minPrice: 43 }}
				/>
			</div>,
		);
		cy.get('.game-info-networks img').should($logos => {
			for (const logo of $logos) expect((logo as HTMLImageElement).complete, 'logo loaded').to.equal(true);
		});
	});

	it('leaves a clear gap between the stadium photo and the first row', () => {
		cy.get('.gd-venue-photo').then(([photoBox]: JQuery<HTMLElement>) => {
			cy.get('.game-info-networks img').first().should(([logo]: JQuery<HTMLElement>) => {
				const gap = logo.getBoundingClientRect().top - photoBox.getBoundingClientRect().bottom;
				expect(gap, 'photo to Watch row').to.be.at.least(10);
			});
		});
	});

	it('keeps network logos clear of the row rules', () => {
		cy.contains('.game-info-row', en.detail.infoWatch).then(([row]: JQuery<HTMLElement>) => {
			const bounds = row.getBoundingClientRect();
			cy.get('.game-info-networks img').each(([logo]: JQuery<HTMLElement>) => {
				const box = logo.getBoundingClientRect();
				expect(box.top - bounds.top, 'clearance above').to.be.at.least(5);
				expect(bounds.bottom - box.bottom, 'clearance below').to.be.at.least(5);
			});
		});
	});

	it('puts the ticket link beside its label like every other row', () => {
		cy.contains('.game-info-row', en.detail.infoTickets).within(() => {
			cy.get('.game-info-label').then(([label]: JQuery<HTMLElement>) => {
				cy.get('.game-info-link').should(([link]: JQuery<HTMLElement>) => {
					const labelBox = label.getBoundingClientRect();
					const linkBox = link.getBoundingClientRect();
					expect(linkBox.left, 'link sits right of the label').to.be.greaterThan(labelBox.right);
					expect(linkBox.top, 'link shares the label line').to.be.lessThan(labelBox.bottom);
				});
			});
		});
	});
});

const houPitOdds: Game['odds'] = {
	details: 'HOU -2.5',
	overUnder: 36.5,
	provider: { name: 'DraftKings' },
	away: { spread: { line: '-2.5', price: '-103' }, moneyline: '-130' },
	home: { spread: { line: '+2.5', price: '-116' }, moneyline: '+110' },
	over: { line: '36.5', price: '-111' },
	under: { line: '36.5', price: '-108' },
};

const houPit: Game = {
	...liveGame,
	id: 'hou-pit',
	status: 'pre',
	period: 0,
	clockSeconds: 0,
	odds: houPitOdds,
	awayTeam: { id: '34', name: 'Houston Texans', abbreviation: 'HOU', score: 0 },
	homeTeam: { id: '23', name: 'Pittsburgh Steelers', abbreviation: 'PIT', score: 0 },
};

const cellText = (row: number, column: number) => cy.get('.game-odds-table tbody tr').eq(row).children().eq(column);

const mountOdds = (game: Game, { bettingEnabled = true, locale = 'en' } = {}) => {
	cy.mount(
		<LocaleContext.Provider value={locale}>
			<GameInfoPanel game={game} bettingPrefs={{ bettingEnabled }} weatherPrefs={{ temperatureUnit: 'F' }} />
		</LocaleContext.Provider>,
	);
};

describe('betting odds table', () => {
	beforeEach(() => {
		cy.viewport(320, 560);
	});

	it('gives each team a row with its spread, total and moneyline', () => {
		mountOdds(houPit);
		cy.get('.game-odds-panel .game-info-heading').should('have.text', en.detail.oddsHeading);
		cy.get('.game-odds-table thead th').then(headers => [...headers].map(th => th.textContent))
			.should('deep.equal', [en.detail.oddsSpread, en.detail.oddsTotal, en.detail.oddsMoneyline]);
		cellText(0, 0).should('have.text', 'HOU');
		cellText(0, 1).should('have.text', '-2.5-103');
		cellText(0, 2).should('have.text', 'O 36.5-111');
		cellText(0, 3).should('have.text', '-130');
		cellText(1, 0).should('have.text', 'PIT');
		cellText(1, 1).should('have.text', '+2.5-116');
		cellText(1, 2).should('have.text', 'U 36.5-108');
		cellText(1, 3).should('have.text', '+110');
		cy.get('.game-odds-credit').should('contain.text', 'Odds provided by').and('contain.text', 'DraftKings');
	});

	it('stacks the price under the line', () => {
		mountOdds(houPit);
		cy.get('.game-odds-table tbody tr').first().find('td').first().within(() => {
			cy.get('.game-odds-line').then(([line]: JQuery<HTMLElement>) => {
				cy.get('.game-odds-price').should(([price]: JQuery<HTMLElement>) => {
					expect(price.getBoundingClientRect().top).to.be.at.least(line.getBoundingClientRect().bottom - 1);
				});
			});
		});
	});

	it('takes the line out of the Game Info rows', () => {
		mountOdds(houPit);
		cy.get('.game-info-row').should('have.length', 2);
		cy.get('.game-info-panel').first().should('not.contain.text', 'O/U').and('not.contain.text', en.detail.infoLine);
	});

	it('puts the teams in the same order as the hero', () => {
		mountOdds({ ...houPit, league: 'epl', sportType: 'soccer' });
		cellText(0, 0).should('have.text', 'PIT');
		cellText(0, 3).should('have.text', '+110');
		cellText(0, 2).should('have.text', 'O 36.5-111');
		cellText(1, 0).should('have.text', 'HOU');
		cellText(1, 3).should('have.text', '-130');
	});

	it('adds a draw row for soccer', () => {
		mountOdds({ ...houPit, league: 'epl', sportType: 'soccer', odds: { ...houPitOdds, draw: '+295' } });
		cy.get('.game-odds-table tbody tr').should('have.length', 3);
		cellText(2, 0).should('have.text', en.detail.oddsDraw);
		cellText(2, 3).should('have.text', '+295');
	});

	it('marks a missing market instead of leaving a hole', () => {
		mountOdds({ ...houPit, odds: { ...houPitOdds, over: undefined, under: undefined, overUnder: undefined } });
		cellText(0, 2).should('have.text', '–');
		cellText(1, 2).should('have.text', '–');
	});

	it('fills the total from the summary line when that market is missing', () => {
		mountOdds({ ...houPit, odds: { ...houPitOdds, over: undefined, under: undefined, overUnder: 36.5 } });
		cellText(0, 2).should('have.text', 'O 36.5');
		cellText(1, 2).should('have.text', 'U 36.5');
	});

	it('writes the lines in the display locale', () => {
		mountOdds(houPit, { locale: 'de' });
		cellText(0, 1).find('.game-odds-line').should('have.text', '-2,5');
		cellText(1, 1).find('.game-odds-line').should('have.text', '+2,5');
		cellText(0, 2).find('.game-odds-line').should('have.text', 'O 36,5');
	});

	it('keeps the single line row when there are no per-team prices', () => {
		mountOdds({ ...houPit, odds: { details: 'HOU -2.5', overUnder: 36.5 } });
		cy.get('.game-odds-table').should('not.exist');
		cy.get('.game-info-row').last().should('contain.text', 'HOU -2.5 • O/U 36.5');
	});

	it('hides the table when betting display is off', () => {
		mountOdds(houPit, { bettingEnabled: false });
		cy.get('.game-odds-panel').should('not.exist');
	});

	it('still shows the table when Game Info has nothing else to say', () => {
		mountOdds({ ...houPit, venueName: undefined, broadcasts: undefined, weather: undefined });
		cy.get('.game-info-panel').should('have.length', 1).and('have.class', 'game-odds-panel');
	});
});
