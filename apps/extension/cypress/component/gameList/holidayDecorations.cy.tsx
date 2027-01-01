import GameDetailView from '../../../entrypoints/popup/components/gameDetailView';
import { createEmptyRivalries } from '@arenaswap/core';
import HolidayLights, { leadHoldMs, scoreWaveMs, type lightsScoreCue } from '../../../entrypoints/popup/components/holiday/holidayLights';
import SetupView from '../../../entrypoints/popup/components/setupView';
import { useState } from 'react';
import type { Game, PowerScoreSnapshot, UserPreferences } from '@arenaswap/core/types';
import { resolveDecorationDate } from '../../../utils/holidayDecorations';
import { createDefaultUserPreferences, createFavoriteTeamKey } from '@arenaswap/core/constants';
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
import { decorationsOn } from '../../support/safetyNet/decorationPrefs';

const currentLayer = '.holiday-lights-layer:not(.is-leaving)';
const currentBulbs = `${currentLayer} .holiday-bulb`;

const locales = { de, en, es, fil, fr, it: itLocale, ja, ko, pt_BR: ptBR, pt_PT: ptPT, zh_CN: zhCN, zh_TW: zhTW };

const december = new Date('2026-12-14T20:00:00.000Z');
const thanksgivingWeek = new Date('2026-11-26T18:00:00.000Z');
const august = new Date('2026-08-14T20:00:00.000Z');

const allOn = {
	openRevealEnabled: true,
	theme: 'dark',
	...decorationsOn,
};

const game = (over: Partial<Game> = {}): Game => ({
	id: 'g1',
	league: 'nfl',
	sportType: 'football',
	status: 'in',
	period: 4,
	clockSeconds: 180,
	homeTeam: { id: 'h', name: 'Buffalo Bills', abbreviation: 'BUF', score: 17, color: '00338d' },
	awayTeam: { id: 'a', name: 'Green Bay Packers', abbreviation: 'GB', score: 14, color: '204e32' },
	venueName: 'Highmark Stadium',
	...over,
});

const snowing = game({ weather: { temperatureF: 24, conditionLabel: 'Snow' } });

const powerScoreHistory: PowerScoreSnapshot[] = Array.from({ length: 6 }, (_, i) => ({
	gameId: 'g1',
	timestamp: Date.now() - (6 - i) * 60_000,
	total: 60 + i * 2,
	closeness: 20 + i,
	lateGame: 16 + i,
	momentum: 14 + i,
	leadChanges: 8,
	comeback: 6,
	signalsSubtotal: 60 + i * 2,
	favoriteBonus: 0,
	favoriteTeamCount: 0,
	reason: 'close game, lead changes',
}));
const clear = game({ weather: { temperatureF: 52, conditionLabel: 'Partly Cloudy' } });

// Quirk: A second cy.clock in the same test
// does not re-arm, so a test that mounts twice silently renders the first date both times.
const mountDetail = (subject: Game, now: Date, prefs = allOn) => {
	cy.viewport(320, 560);
	cy.mount(
		<GameDetailView
			game={subject}
			excitementResult={undefined}
			scoreHistory={[]}
			powerScoreHistory={powerScoreHistory}
			proTipsEnabled={false}
			gameBoosts={{}}
			bettingPrefs={{ bettingEnabled: false }}
			weatherPrefs={{ temperatureUnit: 'F' }}
			decorationPrefs={prefs}
			decorationDate={now}
			onSetGameBoost={() => {}}
			onBack={() => {}}
		/>,
	);
};

describe('holiday decorations on the detail screen', () => {
	it('decorations follow the date, the weather and the switches', () => {
		mountDetail(snowing, august);
		cy.get('.holiday-fall').should('exist');
		cy.get('.holiday-lights').should('not.exist');

		mountDetail(clear, august);
		cy.get('.holiday-fall').should('not.exist');

		mountDetail(clear, december);
		cy.get('.holiday-lights').should('exist');
		cy.get(currentBulbs).should('have.length', 9);

		mountDetail(snowing, thanksgivingWeek);
		cy.get('.holiday-fall').should('exist');

		mountDetail(snowing, december, { ...allOn, holidayDecorationsEnabled: false });
		cy.get('.holiday-fall').should('not.exist');
		cy.get('.holiday-lights').should('not.exist');

		mountDetail(snowing, december, { ...allOn, holidaySnowEnabled: false });
		cy.get('.holiday-fall').should('not.exist');
		cy.get('.holiday-lights').should('exist');

		mountDetail(game({ status: 'pre', period: 0, clockSeconds: 0, weather: { temperatureF: 24, conditionLabel: 'Snow' } }), august);
		cy.get('.holiday-fall').should('exist');
		cy.get('.holiday-drift').should('not.exist');
	});

	it('leaves a strip of plain background between the bulbs and the matchup card', () => {
		mountDetail(clear, december);
		cy.get('.holiday-lights').then(([lights]: JQuery<HTMLElement>) => {
			cy.get('.gd-hero').should(([hero]: JQuery<HTMLElement>) => {
				expect(hero.getBoundingClientRect().top - lights.getBoundingClientRect().bottom, 'the margin under the string').to.be.closeTo(4, 0.5);
			});
		});
	});

	it('hangs the light string under the back bar, flush with the scroller, and keeps it there while scrolling', () => {
		mountDetail(clear, december);
		cy.get('.game-detail-header').then(([header]: JQuery<HTMLElement>) => {
			const headerBottom = header.getBoundingClientRect().bottom;
			cy.get('.holiday-lights').should(([lights]: JQuery<HTMLElement>) => {
				expect(lights.getBoundingClientRect().top, 'hangs flush from the back bar before any scrolling').to.be.closeTo(headerBottom, 1);
			});
		});
		cy.get('.popup-container').then(([scroller]: JQuery<HTMLElement>) => {
			cy.get('.holiday-lights').then(([lights]: JQuery<HTMLElement>) => {
				const before = lights.getBoundingClientRect();
				expect(Math.round(before.left), 'flush left').to.equal(Math.round(scroller.getBoundingClientRect().left));
				expect(Math.round(before.width), 'stops short of the scrollbar').to.equal(scroller.clientWidth);
				cy.get('.popup-container').scrollTo('bottom');
				cy.get('.game-detail-header').then(([header]: JQuery<HTMLElement>) => {
					cy.get('.holiday-lights').should(([scrolled]: JQuery<HTMLElement>) => {
						const after = scrolled.getBoundingClientRect();
						expect(after.top, 'still pinned under the bar').to.be.closeTo(header.getBoundingClientRect().bottom, 1);
						expect(Math.round(after.height), 'still drawn at full height').to.equal(Math.round(before.height));
					});
				});
			});
		});
	});

	it('covers the popup with a click-through canvas and leaves the pile at the bottom of the content', () => {
		mountDetail(snowing, august);
		cy.get('.holiday-fall').should(([canvas]: JQuery<HTMLElement>) => {
			const rect = canvas.getBoundingClientRect();
			expect(Math.round(rect.width), 'canvas width').to.equal(320);
			expect(Math.round(rect.height), 'canvas height').to.equal(560);
			expect(getComputedStyle(canvas).pointerEvents, 'canvas is click-through').to.equal('none');
		});
		cy.get('.holiday-drift').should('exist');
		cy.get('.popup-container').scrollTo('top');
		cy.get('.holiday-drift').then(([drift]: JQuery<HTMLElement>) => {
			const atTop = drift.getBoundingClientRect().top;
			cy.get('.popup-container').scrollTo('bottom');
			cy.get('.popup-container').then(([scroller]: JQuery<HTMLElement>) => {
				cy.get('.holiday-drift').should(([scrolled]: JQuery<HTMLElement>) => {
					expect(scrolled.getBoundingClientRect().top, 'the pile scrolled up into view').to.be.lessThan(atTop);
					const gap = scroller.getBoundingClientRect().bottom - scrolled.getBoundingClientRect().bottom;
					expect(Math.round(gap), 'no gap under the pile').to.equal(0);
				});
			});
		});
	});
});

describe('bowl game decorations on the detail screen', () => {
	const bowl = (name: string) => game({ league: 'ncaaf', isPostseason: true, postseasonLabel: `Quarterfinal · ${name}` });
	const paintedPixels = (canvas: HTMLCanvasElement): number => {
		const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
		let painted = 0;
		for (let i = 3; i < data.length; i += 4) if (data[i]! > 0) painted += 1;
		return painted;
	};

	it('drops and piles up the four that fall', () => {
		for (const name of ['Rose Bowl', 'Peach Bowl', 'Cotton Bowl', 'Orange Bowl']) {
			mountDetail(bowl(name), august);
			for (const layer of ['.holiday-fall', '.holiday-drift']) {
				cy.get<HTMLCanvasElement>(layer).should(([canvas]) => {
					expect(paintedPixels(canvas!), `${layer} at the ${name}`).to.be.greaterThan(500);
				});
			}
		}
	});

	it('hangs papel picado above the matchup and beads below it, covering neither', () => {
		mountDetail(bowl('Fiesta Bowl'), december);
		cy.get('.holiday-lights').should('not.exist');
		cy.get('.holiday-papel-picado').then(([flags]: JQuery<HTMLElement>) => {
			cy.get('.gd-hero').should(([hero]: JQuery<HTMLElement>) => {
				expect(flags.getBoundingClientRect().bottom, 'flags end above the hero').to.be.at.most(hero.getBoundingClientRect().top);
				expect(Math.round(flags.getBoundingClientRect().width), 'flags run edge to edge').to.equal(hero.closest('.popup-container')!.clientWidth);
			});
		});

		mountDetail(bowl('Sugar Bowl'), august);
		cy.get('.holiday-beads').then(([beads]: JQuery<HTMLElement>) => {
			cy.get('.gd-hero').should(([hero]: JQuery<HTMLElement>) => {
				expect(beads.getBoundingClientRect().top, 'beads hang from the hero').to.be.closeTo(hero.getBoundingClientRect().bottom, 3);
			});
		});
	});
});

const defaultPrefs: UserPreferences = createDefaultUserPreferences();

const setupProps = {
	prefs: defaultPrefs,
	prefsLoaded: true,
	demoMode: false,
	demoSeason: 'real' as const,
	leagueLogos: {},
	leagueSchedules: {},
	favoriteTeamIds: new Set<string>(),
	standbyStreamTabId: null,
	standbyOnboardingDone: true,
	openTabs: [],
	formatTabLabel: () => 'Tab',
	onClose: () => {},
	onSensitivityChange: () => {},
	onCooldownChange: () => {},
	onStreamDelayChange: () => {},
	onToggleContentAwareSwitching: () => {},
	onFavoriteTeamBonusChange: () => {},
	onToggleFavoriteTeam: () => {},
	rivalTeamIds: new Set<string>(),
	onToggleRivalTeam: () => {},
	onFollowCity: () => {},
	onUnfollowCity: () => {},
	onToggleLeague: () => {},
	onToggleSport: () => {},
	onReorderLeague: () => {},
	onResetLeagueOrder: () => {},
	onCollegeFilterChange: () => {},
	onToggleShowUpcoming: () => {},
	onToggleKeepFinalGames: () => {},
	onToggleGroupByLeague: () => {},
	onFinishedTabActionChange: () => {},
	onThemeChange: () => {},
	onUpcomingGamesDaysChange: () => {},
	onToggleProTips: () => {},
	onToggleNotifications: () => {},
	onToggleSinceYouLeft: () => {},
	onBossDecoyChange: () => {},
	onToggleDemo: () => {},
	onDemoSeasonChange: () => {},
	onToggleStandbyStream: () => {},
	onStandbyThresholdChange: () => {},
	onSetStandbyTab: () => {},
	onStandbyOnboardingDone: () => {},
	multiviewOnboardingDone: true,
	onMultiviewOnboardingDone: () => {},
	multiviewAvailable: true,
	multiviewOn: false,
	onToggleMultiview: () => {},
	onMultiviewThresholdChange: () => {},
	onMultiviewGamesChange: () => {},
	onMultiviewMaxBoxesChange: () => {},
	onToggleBetting: () => {},
	onToggleTemperatureUnit: () => {},
	onUnlockRomer: () => {},
	onToggleOpenReveal: () => {},
	onToggleDecoration: () => {},
	onPostseasonBoostChange: () => {},
	onRivalryBoostChange: () => {},
	rivalries: createEmptyRivalries(),
	onRivalriesChange: () => {},
	onToggleSignal: () => {},
	onToggleModeSignal: () => {},
	onScoringModeChange: () => {},
	onLeagueModeChange: () => {},
	onFantasyBlendChange: () => {},
	onFantasyRuleChange: () => {},
	onFantasyRulesReset: () => {},
	fantasyRoster: [],
	onFantasyRosterChange: () => {},
	profiles: { profiles: [{ id: 'main', name: 'main' }], activeId: 'main' },
	profilesBusy: false,
	profileActions: { onSwitch: () => {}, onCreate: () => {}, onRename: () => {}, onDelete: () => {} },
	onLeaveReview: () => {},
};

const christmasDay = new Date('2026-12-25T20:00:00.000Z');
const julyFourth = new Date('2026-07-04T23:00:00.000Z');

const withScores = (subject: Game, home: number, away: number): Game => ({
	...subject,
	homeTeam: { ...subject.homeTeam, score: home },
	awayTeam: { ...subject.awayTeam, score: away },
});

const baseball = (over: Partial<Game> = {}): Game => game({
	league: 'mlb',
	sportType: 'baseball',
	period: 7,
	clockSeconds: 0,
	topOfInning: false,
	homeTeam: { id: '10', name: 'New York Yankees', abbreviation: 'NYY', score: 3, color: '132448', homeRecord: '1-0' },
	awayTeam: { id: '19', name: 'Los Angeles Dodgers', abbreviation: 'LAD', score: 2, color: '005A9C' },
	...over,
});

const expectFlushUnderHero = (selector: string) => {
	cy.get('.gd-poster').then(([hero]) => {
		cy.get(selector).should(([hanging]: JQuery<HTMLElement>) => {
			expect(hanging.getBoundingClientRect().top).to.be.closeTo(hero!.getBoundingClientRect().bottom, 0.5);
		});
	});
};

describe('Christmas on the detail screen', () => {
	it('hangs a garland along the hero on Christmas Day with a stocking under each crest', () => {
		mountDetail(game(), christmasDay);
		cy.get('.holiday-stocking').should('have.length', 2);
		cy.get('.holiday-mantel .holiday-garland .holiday-bauble').should('have.length', 7);
		cy.get('.holiday-lights .holiday-garland').should('not.exist');
		cy.get('.gd-poster').then(([hero]) => {
			const edge = hero!.getBoundingClientRect().bottom;
			cy.get('.holiday-garland').should(([garland]: JQuery<HTMLElement>) => {
				const rect = garland.getBoundingClientRect();
				expect(rect.top + rect.height / 2, 'garland spine on the hero edge').to.be.closeTo(edge, 0.5);
			});
			cy.get('.holiday-garland').then(([garland]) => {
				const garlandBottom = garland!.getBoundingClientRect().bottom;
				cy.get('.holiday-treat').should(treats => {
					expect(treats.length).to.be.greaterThan(0);
					[...treats].forEach(treat => expect(treat.getBoundingClientRect().top, 'treats show below the needles').to.be.at.least(garlandBottom));
				});
				cy.get('.holiday-stocking-loop').should(loops => {
					[...loops].forEach(loop => expect(loop.getBoundingClientRect().top, 'loops reach up into the garland').to.be.below(garlandBottom));
				});
			});
		});
		cy.get('.holiday-stocking').each(stocking => {
			cy.wrap(stocking).find('.holiday-stocking-crest').should('exist');
		});
		cy.get('.holiday-stocking').then(stockings => {
			const colors = [...stockings].map(stocking => getComputedStyle(stocking).color);
			cy.get('.holiday-bauble-glass').should(baubles => {
				const fills = [...baubles].map(bauble => getComputedStyle(bauble).fill);
				expect(fills[0]).to.equal(colors[0]);
				expect(fills[fills.length - 1]).to.equal(colors[1]);
			});
		});
		cy.get('.game-detail-teams-row .avatar').should('have.length', 2).then(crests => {
			const crestCentres = [...crests].map(crest => {
				const rect = crest.getBoundingClientRect();
				return rect.left + rect.width / 2;
			});
			cy.get('.holiday-stocking').should(stockings => {
				[...stockings].forEach((stocking, index) => {
					const rect = stocking.getBoundingClientRect();
					expect(rect.left + rect.width / 2).to.be.closeTo(crestCentres[index]!, 1);
				});
			});
		});
	});

	it('hangs stockings a day early for football and on Boxing Day for soccer, and only lights for everyone else', () => {
		mountDetail(game(), new Date('2026-12-24T20:00:00.000Z'));
		cy.get('.holiday-stocking').should('have.length', 2);

		mountDetail(game({ league: 'nba', sportType: 'basketball' }), new Date('2026-12-24T20:00:00.000Z'));
		cy.get('.holiday-lights').should('exist');
		cy.get('.holiday-garland').should('not.exist');
		cy.get('.holiday-stocking').should('not.exist');

		const match = game({ league: 'epl', sportType: 'soccer', period: 2, clockSeconds: 4000 });
		mountDetail(match, new Date('2026-12-26T15:00:00.000Z'));
		cy.get('.holiday-stocking').should('have.length', 2);
	});

	it('fills the leader\'s stocking fuller and gives the loser coal at the final', () => {
		mountDetail(withScores(game(), 24, 12), christmasDay);
		cy.get('.holiday-stocking').last().find('.holiday-treat').should('have.length', 3);
		cy.get('.holiday-stocking').first().find('.holiday-treat').should('have.length', 2);
		mountDetail(withScores(game({ status: 'post' }), 24, 12), christmasDay);
		cy.get('.holiday-stocking').first().find('.holiday-coal').should('exist');
		cy.get('.holiday-stocking').last().find('.holiday-coal').should('not.exist');
	});

	it('decorates a Christmas game previewed a week early, with a stocking under each poster crest', () => {
		const christmasNight = new Date(2026, 11, 25, 20).toISOString();
		mountDetail(withScores(game({ status: 'pre', period: 0, clockSeconds: 0, startTime: christmasNight }), 0, 0), new Date(2026, 11, 18, 12));
		cy.get('.holiday-stocking').should('have.length', 2);
		cy.get('.holiday-coal').should('not.exist');
		cy.get('.gd-poster').then(([hero]) => {
			const edge = hero!.getBoundingClientRect().bottom;
			cy.get('.holiday-garland').should(([garland]: JQuery<HTMLElement>) => {
				const rect = garland.getBoundingClientRect();
				expect(rect.top + rect.height / 2, 'garland spine on the hero edge').to.be.closeTo(edge, 0.5);
			});
		});
		cy.get('.gd-poster-crest').should('have.length', 2).then(crests => {
			const crestCentres = [...crests].map(crest => {
				const rect = crest.getBoundingClientRect();
				return rect.left + rect.width / 2;
			});
			cy.get('.holiday-stocking').should(stockings => {
				[...stockings].forEach((stocking, index) => {
					const rect = stocking.getBoundingClientRect();
					expect(rect.left + rect.width / 2, 'stocking under its crest').to.be.closeTo(crestCentres[index]!, 1);
				});
			});
		});
	});

	it('keeps the stockings up on a Christmas final looked back on after the holiday', () => {
		const christmasNight = new Date(2026, 11, 25, 20).toISOString();
		mountDetail(withScores(game({ status: 'post', startTime: christmasNight }), 24, 12), new Date(2026, 11, 29, 12));
		cy.get('.holiday-stocking').first().find('.holiday-coal').should('exist');
		cy.get('.holiday-stocking').last().find('.holiday-coal').should('not.exist');
	});

});

describe('bunting on the detail screen', () => {
	it('hangs bunting flush under the hero for a home opener series and a postseason game, then takes it down', () => {
		mountDetail(baseball(), august);
		cy.get('.holiday-bunting').should('exist');
		expectFlushUnderHero('.holiday-bunting');

		mountDetail(baseball({ isPostseason: true, homeTeam: { id: '10', name: 'New York Yankees', abbreviation: 'NYY', score: 3, homeRecord: '52-29' } }), august);
		cy.get('.holiday-bunting').should('exist');

		mountDetail(baseball({ homeTeam: { id: '10', name: 'New York Yankees', abbreviation: 'NYY', score: 3, homeRecord: '2-1' } }), august);
		cy.get('.holiday-bunting').should('not.exist');
	});

	it('keeps the same gap above the next card as an undecorated hero', () => {
		const plain = baseball({ homeTeam: { id: '10', name: 'New York Yankees', abbreviation: 'NYY', score: 3, homeRecord: '30-10' } });
		mountDetail(plain, august);
		cy.get('.gd-poster').then(([hero]) => {
			const next = hero!.parentElement!.nextElementSibling!;
			const plainGap = next.getBoundingClientRect().top - hero!.getBoundingClientRect().bottom;
			mountDetail(baseball(), august);
			cy.get('.holiday-bunting').should(([bunting]: JQuery<HTMLElement>) => {
				const after = bunting.nextElementSibling!;
				expect(after.getBoundingClientRect().top - bunting.getBoundingClientRect().bottom).to.be.closeTo(plainGap, 0.5);
			});
		});
	});
});

describe('fireworks on the detail screen', () => {
	it('sets up over the hero for an MLB game on the Fourth of July and is packed away the next day', () => {
		mountDetail(baseball(), julyFourth);
		cy.get('.holiday-fireworks').should(([canvas]: JQuery<HTMLElement>) => {
			const hero = document.querySelector('.gd-poster')!.getBoundingClientRect();
			const rect = canvas.getBoundingClientRect();
			expect(rect.top).to.be.closeTo(hero.top, 0.5);
			expect(rect.height).to.be.closeTo(hero.height, 0.5);
		});

		mountDetail(baseball(), new Date('2026-07-05T23:00:00.000Z'));
		cy.get('.holiday-fireworks').should('not.exist');
	});
});

const ScoringDetail = ({ subject, now, favorites }: { subject: Game; now: Date; favorites: ReadonlySet<string> }) => {
	const [current, setCurrent] = useState(subject);
	return (
		<>
			<button type='button' id='homeScores' onClick={() => setCurrent(last => withScores(last, last.homeTeam.score + 1, last.awayTeam.score))}>score</button>
			<GameDetailView
				game={current}
				excitementResult={undefined}
				scoreHistory={[]}
				powerScoreHistory={[]}
				proTipsEnabled={false}
				gameBoosts={{}}
				bettingPrefs={{ bettingEnabled: false }}
				weatherPrefs={{ temperatureUnit: 'F' }}
				decorationPrefs={decorationsOn}
				decorationDate={now}
				favoriteTeamIds={favorites}
				onSetGameBoost={() => {}}
				onBack={() => {}}
			/>
		</>
	);
};

const nobody: ReadonlySet<string> = new Set();
const billsFan: ReadonlySet<string> = new Set([createFavoriteTeamKey('nfl', 'h')]);

describe('decorations reacting to a score on the detail screen', () => {
	beforeEach(() => cy.viewport(320, 560));

	it('sends a wave down the lights for any score, and celebrates a favourite\'s', () => {
		cy.mount(<ScoringDetail subject={clear} now={december} favorites={nobody} />);
		cy.get(currentLayer).should('have.class', 'is-resting');
		cy.get('#homeScores').click({ force: true });
		cy.get(currentLayer).should('have.class', 'is-scoring');

		cy.mount(<ScoringDetail key='fan' subject={clear} now={december} favorites={billsFan} />);
		cy.get(currentLayer).should('have.class', 'is-resting');
		cy.get('#homeScores').click({ force: true });
		cy.get(currentLayer).should('have.class', 'is-celebrating');
		cy.get(currentLayer, { timeout: 7000 }).should('not.have.class', 'is-celebrating');
	});

	it('launches fireworks on a run, and not before one', () => {
		const painted = (canvas: HTMLCanvasElement) => (
			canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data.some(channel => channel > 0)
		);
		cy.mount(<ScoringDetail subject={baseball()} now={julyFourth} favorites={nobody} />);
		cy.get<HTMLCanvasElement>('.holiday-fireworks').should(([canvas]) => expect(painted(canvas!)).to.equal(false));
		cy.get('#homeScores').click({ force: true });
		cy.get<HTMLCanvasElement>('.holiday-fireworks').should(([canvas]) => expect(painted(canvas!)).to.equal(true));
	});
});

describe('holiday decoration settings', () => {
	beforeEach(() => {
		cy.viewport(320, 560);
	});

	it('hides the three sub-switches behind the parent and is reachable from the settings search', () => {
		cy.mount(<SetupView {...setupProps} prefs={{ ...defaultPrefs, holidayDecorationsEnabled: false }} />);
		cy.get('#settingsGroup-display').click();
		cy.get('#holidayDecorationsToggle').should('exist').and('not.be.checked');
		cy.get('#holidaySnowToggle').should('not.exist');
		cy.get('#holidayLightsToggle').should('not.exist');
		cy.get('#holidayLeavesToggle').should('not.exist');

		cy.mount(<SetupView {...setupProps} />);
		cy.get('#settingsGroup-display').click();
		cy.get('#holidaySnowToggle').should('be.checked');
		cy.get('#holidayLightsToggle').should('be.checked');
		cy.get('#holidayLeavesToggle').should('be.checked');

		cy.mount(<SetupView {...setupProps} />);
		cy.get('#settingsSearch').type('christmas');
		cy.contains('.settings-index-row', 'Holiday decorations').should('exist');
	});

	it('keeps every locale\'s labels on one line beside their switches', () => {
		cy.mount(<SetupView {...setupProps} />);
		cy.get('#settingsGroup-display').click();
		Object.entries(locales).forEach(([name, locale]) => {
			cy.get('label[for=\'holidayDecorationsToggle\']').should(([el]: JQuery<HTMLElement>) => {
				el.textContent = locale.setup.holidayDecorations;
				expect(el.scrollWidth, `parent label fits in ${name}`).to.be.at.most(el.clientWidth + 1);
			});
			([
				['holidaySnowToggle', locale.setup.holidaySnow],
				['holidayLightsToggle', locale.setup.holidayLights],
				['holidayLeavesToggle', locale.setup.holidayLeaves],
				['holidayChristmasToggle', locale.setup.holidayChristmas],
				['holidayBuntingToggle', locale.setup.holidayBunting],
				['holidayFireworksToggle', locale.setup.holidayFireworks],
				['holidayBowlsToggle', locale.setup.holidayBowls],
			] as const).forEach(([id, text]) => {
				cy.get(`label[for='${id}']`).should(([el]: JQuery<HTMLElement>) => {
					el.textContent = text;
					expect(el.getBoundingClientRect().height, `${id} stays one line in ${name}`).to.be.at.most(22);
				});
			});
		});
	});
});

describe('reaching the decorations from demo mode', () => {
	beforeEach(() => {
		cy.viewport(320, 560);
	});

	it('offers the season control only in demo mode and reports the season the user picked', () => {
		cy.mount(<SetupView {...setupProps} />);
		cy.get('#settingsGroup-switching').click();
		cy.get('#demoSeasonSelect').should('not.exist');

		const onChange = cy.spy().as('onChange');
		cy.mount(<SetupView {...setupProps} demoMode onDemoSeasonChange={onChange} />);
		cy.get('#settingsGroup-switching').click();
		cy.get('#demoSeasonSelect').should('contain.text', 'The real date');
		cy.get('#demoSeasonSelect').parent().find('.menu-item').should('have.length', 6);
		cy.get('#demoSeasonSelect').choose('December');
		cy.get('@onChange').should('have.been.calledWith', 'december');
	});

	it('decorates a snowy game in September once December is borrowed', () => {
		cy.viewport(320, 560);
		cy.mount(
			<GameDetailView
				game={snowing}
				excitementResult={undefined}
				scoreHistory={[]}
				powerScoreHistory={[]}
				proTipsEnabled={false}
				gameBoosts={{}}
				bettingPrefs={{ bettingEnabled: false }}
				weatherPrefs={{ temperatureUnit: 'F' }}
				decorationPrefs={allOn}
				decorationDate={resolveDecorationDate(august, 'december')}
				onSetGameBoost={() => {}}
				onBack={() => {}}
			/>,
		);
		cy.get('.holiday-lights').should('exist');
		cy.get('.holiday-fall').should('exist');
	});
});

const textLeafHeights = (): Cypress.Chainable<Record<string, number>> =>
	cy.get('.game-detail-shell').then(([shell]: JQuery<HTMLElement>) => {
		const heights: Record<string, number> = {};
		shell.querySelectorAll<HTMLElement>('*').forEach(el => {
			if (el.children.length > 0) return;
			const text = el.textContent?.trim();
			if (!text) return;
			heights[`${el.className}|${text}`] = Math.round(el.getBoundingClientRect().height);
		});
		return heights;
	});

describe('the lights and the content column', () => {
	it('costs the content column nothing at all, and leaves the matchup card exactly as wide', () => {
		mountDetail(clear, august);
		textLeafHeights().as('withoutLights');
		cy.get('.gd-hero').invoke('outerWidth').as('bareWidth');

		mountDetail(clear, december);
		cy.get('.holiday-lights').should('exist');
		textLeafHeights().then(withLights => {
			cy.get<Record<string, number>>('@withoutLights').then(withoutLights => {
				const changed = Object.keys(withLights)
					.filter(key => withoutLights[key] !== undefined && withLights[key] !== withoutLights[key])
					.map(key => `${key} was ${withoutLights[key]}px, now ${withLights[key]}px`);
				expect(Object.keys(withLights).length, 'there was something to measure').to.be.greaterThan(10);
				expect(changed, 'nothing moved when the lights went up').to.deep.equal([]);
			});
		});
		cy.get('.gd-hero').then(([lit]: JQuery<HTMLElement>) => {
			const litWidth = lit.getBoundingClientRect().width;
			cy.get<number>('@bareWidth').then(bareWidth => {
				expect(litWidth, 'the column is untouched').to.equal(bareWidth);
			});
		});
	});
});

const firstBulbAnimation = () => cy.get(currentBulbs).first()
	.then(([bulb]: JQuery<HTMLElement>) => bulb.getAnimations()[0] as CSSAnimation);

const scrubChase = (ms: number) => cy.get(currentBulbs).each(([bulb]: JQuery<HTMLElement>) => {
	const chase = bulb.getAnimations().find(animation => (animation as CSSAnimation).animationName === 'holidayBulbChase')!;
	chase.pause();
	chase.currentTime = ms;
});

describe('the lights celebrating a favourite', () => {
	it('takes the team colours, picks up the pace and swaps every bulb on each flash while it is dimmest', () => {
		cy.viewport(320, 560);
		cy.mount(<HolidayLights />);
		firstBulbAnimation().then(shimmer => {
			cy.wrap(Number(shimmer.effect!.getTiming().duration)).as('restingDuration');
		});

		cy.mount(<HolidayLights flashColors={['#004C54', '#A5ACAF']} />);
		cy.get(currentLayer).should('have.class', 'is-celebrating');
		firstBulbAnimation().then(flash => {
			cy.get<number>('@restingDuration').then(restingDuration => {
				expect(Number(flash.effect!.getTiming().duration), 'it flashes rather than shimmers').to.be.lessThan(restingDuration);
			});
		});
		scrubChase(0);
		cy.get(currentBulbs).should(([first, second]: JQuery<HTMLElement>) => {
			expect(getComputedStyle(first).color, 'first bulb takes the primary').to.equal('rgb(0, 76, 84)');
			expect(getComputedStyle(second!).color, 'second takes the alternate').to.equal('rgb(165, 172, 175)');
		});
		scrubChase(250);
		cy.get(currentBulbs).should(([first, second]: JQuery<HTMLElement>) => {
			expect(getComputedStyle(first).color, 'the first bulb flashes the alternate').to.equal('rgb(165, 172, 175)');
			expect(getComputedStyle(second!).color, 'while its neighbour flashes the primary').to.equal('rgb(0, 76, 84)');
		});
		scrubChase(750);
		cy.get(currentBulbs).should(([first, second]: JQuery<HTMLElement>) => {
			expect(getComputedStyle(first).color, 'then back to the primary').to.equal('rgb(0, 76, 84)');
			expect(getComputedStyle(second!).color, 'and its neighbour back to the alternate').to.equal('rgb(165, 172, 175)');
		});
		cy.get(currentBulbs).first().then(([bulb]: JQuery<HTMLElement>) => {
			const [flash, chase] = bulb.getAnimations() as CSSAnimation[];
			const flashDim = Number(flash!.effect!.getTiming().duration) / 2;
			const firstSwap = Number(chase!.effect!.getTiming().duration) / 4;
			expect(firstSwap, 'the colour steps at the bottom of the first flash').to.equal(flashDim);
		});
	});

	it('handles a team with only one usable colour', () => {
		cy.viewport(320, 560);
		cy.mount(<HolidayLights flashColors={['#003594']} />);
		cy.get(currentBulbs).should('have.length', 9).each($bulb => {
			expect(getComputedStyle($bulb[0]!).color).to.equal('rgb(0, 53, 148)');
		});
	});
});


// Quirk: Chrome's own media emulation, because a `prefers-reduced-motion` block cannot be reached from
// the page.
const emulateReducedMotion = () => cy.wrap(Cypress.automation('remote:debugger:protocol', {
	command: 'Emulation.setEmulatedMedia',
	params: { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] },
}));

// Quirk: `animation-duration` reads back whatever the stylesheet asked for even when the named
// keyframes do not exist, and an animation that is paused, cancelled or pointed at nothing
// satisfies it exactly as well as one that plays.
describe('the lights actually moving', () => {
	it('runs the resting shimmer on a loop, advancing and dimming at the midpoint', () => {
		mountDetail(clear, december);
		cy.get(currentLayer).should('not.have.class', 'is-celebrating');
		firstBulbAnimation().then(shimmer => {
			expect(shimmer, 'the bulb has an animation at all').to.not.equal(undefined);
			expect(shimmer.animationName, 'the keyframes it is running').to.equal('holidayBulbTwinkle');
			expect(shimmer.playState, 'and it is playing').to.equal('running');
			const timing = shimmer.effect!.getTiming();
			expect(timing.duration, 'one cycle, read off the live timeline in milliseconds').to.equal(3000);
			expect(timing.iterations, 'and it never stops').to.equal(Infinity);
			const started = Number(shimmer.currentTime);
			cy.wrap(null).should(() => {
				expect(Number(shimmer.currentTime), 'the shimmer moved without being pushed').to.be.greaterThan(started);
			});
			cy.then(() => {
				shimmer.pause();
				shimmer.currentTime = Number(timing.duration) / 2;
			});
			cy.get(currentBulbs).first().should(([bulb]: JQuery<HTMLElement>) => {
				expect(Number(getComputedStyle(bulb).opacity), 'dimmed at the midpoint').to.be.lessThan(1);
			});
			cy.then(() => { shimmer.currentTime = 0; });
			cy.get(currentBulbs).first().should(([bulb]: JQuery<HTMLElement>) => {
				expect(getComputedStyle(bulb).opacity, 'full again at the top of the cycle').to.equal('1');
			});
		});
	});

	it('runs the celebration and the colour chase on a loop too', () => {
		cy.viewport(320, 560);
		cy.mount(<HolidayLights flashColors={['#004C54', '#A5ACAF']} />);
		cy.get(currentBulbs).first().then(([bulb]: JQuery<HTMLElement>) => {
			const [flash, chase] = bulb.getAnimations() as CSSAnimation[];
			expect(flash!.animationName, 'the keyframes a celebrating bulb runs').to.equal('holidayBulbCelebrate');
			expect(flash!.playState, 'and it is playing').to.equal('running');
			const timing = flash!.effect!.getTiming();
			expect(Number(timing.duration), 'the urgent cadence, quicker than the shimmer').to.be.lessThan(3000);
			expect(timing.iterations, 'and it never stops').to.equal(Infinity);
			expect(chase!.animationName, 'the keyframes that swap the colours').to.equal('holidayBulbChase');
			expect(chase!.playState, 'and it is playing').to.equal('running');
			expect(chase!.effect!.getTiming().iterations, 'and it never stops').to.equal(Infinity);
		});
	});
});

// Quirk: Chrome's own media emulation, because a `prefers-reduced-motion` block cannot be reached from
// the page. `animation: none` and a stylesheet that failed to load both read back as `0s`.
const FlashThenRest = () => {
	const [flashColors, setFlashColors] = useState<string[] | null>(['#004C54', '#A5ACAF']);
	return (
		<>
			<button type='button' onClick={() => setFlashColors(null)}>end</button>
			<HolidayLights flashColors={flashColors} />
		</>
	);
};

const endFlash = () => {
	cy.viewport(320, 560);
	cy.mount(<FlashThenRest />);
	cy.contains('button', 'end').click();
};

const scrubFinale = (ms: number) => cy.get(currentBulbs).each(([bulb]: JQuery<HTMLElement>) => {
	bulb.getAnimations().forEach(animation => {
		animation.pause();
		animation.currentTime = ms;
	});
});

const bulbAt = (index: number) => cy.get(currentBulbs).eq(index);

describe('the lights signing off after a celebration', () => {
	it('signs off in the scorer\'s colour, sweeps left to right and returns to the resting twinkle', () => {
		mountDetail(clear, december);
		cy.get(currentLayer).should('not.have.class', 'is-finishing');

		endFlash();
		cy.get(currentLayer).should('have.class', 'is-finishing').and('not.have.class', 'is-celebrating');
		scrubFinale(150);
		bulbAt(0).should(([bulb]: JQuery<HTMLElement>) => {
			expect(getComputedStyle(bulb).opacity, 'the first bulb is lit').to.equal('1');
			expect(getComputedStyle(bulb).color, 'in the primary').to.equal('rgb(0, 76, 84)');
		});
		bulbAt(8).should(([bulb]: JQuery<HTMLElement>) => {
			expect(getComputedStyle(bulb).opacity, 'while the last is still dark').to.equal('0.1');
			expect(getComputedStyle(bulb).color, 'waiting in the primary').to.equal('rgb(0, 76, 84)');
		});

		scrubFinale(1500);
		cy.get(currentBulbs).should('have.length', 9).each(([bulb]: JQuery<HTMLElement>) => {
			expect(getComputedStyle(bulb).opacity, 'every bulb lit').to.equal('1');
			expect(getComputedStyle(bulb).color, 'in the primary').to.equal('rgb(0, 76, 84)');
		});

		scrubFinale(1950);
		[0, 8].forEach(index => {
			bulbAt(index).should(([bulb]: JQuery<HTMLElement>) => {
				const color = getComputedStyle(bulb).color;
				expect(color, `bulb ${index} has left the primary`).to.not.equal('rgb(0, 76, 84)');
				expect(color, `but bulb ${index} is not home yet`).to.not.equal(index === 0 ? 'rgb(217, 3, 104)' : 'rgb(62, 155, 209)');
			});
		});

		cy.get(currentBulbs).each(([bulb]: JQuery<HTMLElement>) => {
			bulb.getAnimations().forEach(animation => animation.finish());
		});
		cy.get(currentLayer).should('not.have.class', 'is-finishing');
		bulbAt(0).should(([bulb]: JQuery<HTMLElement>) => {
			expect((bulb.getAnimations()[0] as CSSAnimation).animationName).to.equal('holidayBulbTwinkle');
		});
	});
});

describe('the lights and a reader who asked for less motion', () => {
	afterEach(() => {
		cy.then(() => Cypress.automation('remote:debugger:protocol', {
			command: 'Emulation.setEmulatedMedia',
			params: { features: [] },
		}));
	});

	it('stops every bulb animation: the shimmer, the celebration strobe and the sign-off sweep', () => {
		emulateReducedMotion();
		mountDetail(clear, december);
		cy.get(currentBulbs).first().should(([bulb]: JQuery<HTMLElement>) => {
			expect(bulb.getAnimations(), 'nothing left running').to.have.length(0);
		});
		cy.get(currentBulbs).first().then(([bulb]: JQuery<HTMLElement>) => getComputedStyle(bulb).color).as('restingColor');

		cy.viewport(320, 560);
		cy.mount(<HolidayLights flashColors={['#004C54', '#A5ACAF']} />);
		cy.get(currentBulbs).first().should(([bulb]: JQuery<HTMLElement>) => {
			expect(bulb.getAnimations(), 'nothing left flashing').to.have.length(0);
		});

		endFlash();
		cy.get(currentLayer).should('have.class', 'is-finishing');
		cy.get(currentBulbs).each(([bulb]: JQuery<HTMLElement>) => {
			expect(bulb.getAnimations(), 'nothing sweeping').to.have.length(0);
		});
		cy.get<string>('@restingColor').then(restingColor => {
			bulbAt(0).should(([bulb]: JQuery<HTMLElement>) => {
				expect(getComputedStyle(bulb).color, 'already back in its December colour').to.equal(restingColor);
			});
		});
	});
});

const away = '#118844';
const home = '#fdb927';
const awayRgb = 'rgb(17, 136, 68)';
const homeRgb = 'rgb(253, 185, 39)';
const firstPaletteRgb = 'rgb(217, 3, 104)';

const bulbAnimations = (index: number) => bulbAt(index)
	.then(([bulb]: JQuery<HTMLElement>) => bulb.getAnimations() as CSSAnimation[]);

const ScoreHarness = () => {
	const [score, setScore] = useState<lightsScoreCue | null>(null);
	const cue = (scorer: 'away' | 'home', leadChange: boolean) => setScore(current => ({ id: (current?.id ?? 0) + 1, scorer, leadChange }));
	return (
		<>
			<button type='button' id='awayScores' onClick={() => cue('away', false)}>away</button>
			<button type='button' id='homeTakesLead' onClick={() => cue('home', true)}>home</button>
			<HolidayLights score={score} awayColor={away} homeColor={home} />
		</>
	);
};

const MoodHarness = () => {
	const [mood, setMood] = useState<'break' | 'tied'>('break');
	return (
		<>
			<button type='button' id='tie' onClick={() => setMood('tied')}>tie</button>
			<HolidayLights mood={mood} awayColor={away} homeColor={home} />
		</>
	);
};

describe('the lights following the game', () => {
	beforeEach(() => cy.viewport(320, 560));

	it('rolls a wave out from the scorer\'s end, and holds the colour only when the lead changes hands', () => {
		cy.clock(Date.now(), ['setTimeout', 'clearTimeout']);
		cy.mount(<ScoreHarness />);
		cy.get(currentLayer).should('have.class', 'is-resting');

		cy.get('#awayScores').click();
		cy.get(currentLayer).should('have.class', 'is-scoring');
		bulbAnimations(0).should(([wave]) => {
			expect(wave!.animationName).to.equal('holidayBulbWave');
			expect(Number(wave!.effect!.getTiming().delay), 'the away end runs furthest ahead').to.be.closeTo(-1500 * 8 / 9, 1);
		});
		bulbAnimations(8).should(([wave]) => {
			expect(Number(wave!.effect!.getTiming().delay), 'and the far end trails it').to.equal(0);
		});
		cy.get(currentBulbs).each(([bulb]: JQuery<HTMLElement>) => {
			expect(getComputedStyle(bulb).color, 'the wave runs in the scorer\'s colour').to.equal(awayRgb);
		});
		cy.tick(scoreWaveMs);
		cy.get(currentLayer).should('have.class', 'is-resting');

		cy.get('#homeTakesLead').click();
		cy.get(currentLayer).should('have.class', 'is-scoring');
		bulbAnimations(8).should(([wave]) => {
			expect(Number(wave!.effect!.getTiming().delay), 'the home end leads this one').to.be.closeTo(-1500 * 8 / 9, 1);
		});
		cy.tick(scoreWaveMs);
		cy.get(currentLayer).should('have.class', 'is-leading');
		cy.get(currentBulbs).each(([bulb]: JQuery<HTMLElement>) => {
			expect(getComputedStyle(bulb).color, 'every bulb in the new leader\'s colour').to.equal(homeRgb);
		});
		cy.tick(leadHoldMs);
		cy.get(currentLayer).should('have.class', 'is-resting');
		bulbAt(0).should(([bulb]: JQuery<HTMLElement>) => {
			expect(getComputedStyle(bulb).color, 'back in the December palette').to.equal(firstPaletteRgb);
		});
	});

	it('crossfades from one state to the next, the old one still moving while it fades out', () => {
		cy.mount(<MoodHarness />);
		cy.get('.holiday-lights-layer').should('have.length', 1).and('not.have.class', 'is-entering');
		cy.get('#tie').click();
		cy.get('.holiday-lights-layer.is-leaving').should(([leaving]: JQuery<HTMLElement>) => {
			const [fade] = leaving.getAnimations() as CSSAnimation[];
			expect(fade!.animationName).to.equal('holidayLightsLeave');
			expect(Number(fade!.effect!.getTiming().duration), 'over the deliberate beat').to.equal(700);
			const [wave] = leaving.querySelector('.holiday-bulb')!.getAnimations() as CSSAnimation[];
			expect(wave!.animationName, 'the break wave keeps running under the fade').to.equal('holidayBulbWave');
		});
		cy.get(currentLayer).should('have.class', 'is-tied').and('have.class', 'is-entering')
			.then(([entering]: JQuery<HTMLElement>) => {
				expect((entering.getAnimations()[0] as CSSAnimation).animationName).to.equal('holidayLightsEnter');
			});
		cy.get('.holiday-lights-layer').should('have.length', 1);
		cy.get(currentLayer).should('not.have.class', 'is-entering');
	});

	it('breathes a slow wave in the commercial break pink while the clock is stopped', () => {
		cy.mount(<HolidayLights mood='break' />);
		bulbAnimations(0).should(([wave]) => expect(wave!.animationName).to.equal('holidayBulbWave'));
		bulbAt(4).should(([bulb]: JQuery<HTMLElement>) => expect(getComputedStyle(bulb).color).to.equal('rgb(236, 72, 153)'));
		bulbAnimations(3).should(([wave]) => expect(Number(wave!.effect!.getTiming().delay)).to.be.closeTo(-3000 * 5 / 9, 1));
	});

	it('stretches one whole wave across the string, so every bulb sits at its own brightness', () => {
		cy.mount(<HolidayLights mood='break' />);
		cy.get(currentBulbs).each(([bulb]: JQuery<HTMLElement>) => {
			const [wave] = bulb.getAnimations();
			wave!.pause();
			wave!.currentTime = 0;
		});
		cy.get(currentBulbs).should($bulbs => {
			const levels = [...$bulbs].map(bulb => Number(getComputedStyle(bulb).opacity));
			expect(Math.max(...levels), 'a crest somewhere on the string').to.be.greaterThan(0.9);
			expect(Math.min(...levels), 'and a trough').to.be.lessThan(0.35);
			expect(new Set(levels.map(level => level.toFixed(2))).size, 'no two neighbours share a level').to.be.at.least(5);
		});
	});

	it('trades the two teams\' colours bulb to bulb while the game is tied', () => {
		cy.mount(<HolidayLights mood='tied' awayColor={away} homeColor={home} />);
		cy.get(currentBulbs).each(([bulb]: JQuery<HTMLElement>) => {
			const [tie] = bulb.getAnimations() as CSSAnimation[];
			expect(tie!.animationName).to.equal('holidayBulbTied');
			tie!.pause();
			tie!.currentTime = 0;
		});
		cy.get(currentBulbs).should(([first, second]: JQuery<HTMLElement>) => {
			expect(getComputedStyle(first).color).to.equal(awayRgb);
			expect(getComputedStyle(second!).color).to.equal(homeRgb);
		});
	});

	it('runs the same twinkle three times quicker when it is close and late', () => {
		cy.mount(<HolidayLights mood='crunch' />);
		bulbAnimations(0).should(([twinkle]) => {
			expect(twinkle!.animationName).to.equal('holidayBulbTwinkle');
			expect(Number(twinkle!.effect!.getTiming().duration)).to.equal(1000);
		});
	});

	it('splits the string by team in overtime, each half waving in toward the middle bulb that trades sides', () => {
		cy.mount(<HolidayLights mood='overtime' awayColor={away} homeColor={home} homeFirst />);
		bulbAt(0).should(([bulb]: JQuery<HTMLElement>) => expect(getComputedStyle(bulb).color, 'home on the left here').to.equal(homeRgb));
		bulbAt(8).should(([bulb]: JQuery<HTMLElement>) => expect(getComputedStyle(bulb).color).to.equal(awayRgb));
		const delayOf = (animations: CSSAnimation[]) => Number(animations[0]!.effect!.getTiming().delay);
		bulbAnimations(0).should(animations => {
			expect(animations[0]!.animationName).to.equal('holidayBulbWave');
			expect(delayOf(animations), 'the ends run furthest ahead').to.be.closeTo(-1500 * 4 / 5, 1);
		});
		bulbAnimations(8).should(animations => expect(delayOf(animations), 'both ends together').to.be.closeTo(-1500 * 4 / 5, 1));
		bulbAnimations(4).should(animations => {
			expect(animations.map(animation => animation.animationName)).to.deep.equal(['holidayBulbWave', 'holidayBulbTied']);
			expect(delayOf(animations), 'and the two waves meet in the middle').to.equal(0);
		});
	});

	it('fills and drains on a final, then settles in the winner\'s colour', () => {
		cy.mount(<HolidayLights mood='final' winner='home' awayColor={away} homeColor={home} />);
		bulbAnimations(0).should(animations => {
			expect(animations.map(animation => animation.animationName)).to.deep.equal(['holidayBulbFill', 'holidayBulbTwinkle']);
		});
		bulbAnimations(0).then(([fill]) => { fill!.pause(); fill!.currentTime = 0; });
		bulbAt(0).should(([bulb]: JQuery<HTMLElement>) => expect(getComputedStyle(bulb).color, 'starts in the palette').to.equal(firstPaletteRgb));
		bulbAnimations(0).then(([fill]) => { fill!.finish(); });
		bulbAt(0).should(([bulb]: JQuery<HTMLElement>) => expect(getComputedStyle(bulb).color, 'lands on the winner').to.equal(homeRgb));
	});

	it('keeps the palette on a drawn final', () => {
		cy.mount(<HolidayLights mood='final' winner={null} awayColor={away} homeColor={home} />);
		bulbAnimations(0).then(([fill]) => { fill!.finish(); });
		bulbAt(0).should(([bulb]: JQuery<HTMLElement>) => expect(getComputedStyle(bulb).color).to.equal(firstPaletteRgb));
	});

	it('wipes to the delay yellow and stays there, replaying the wipe every time the screen opens', () => {
		for (let open = 0; open < 2; open++) {
			cy.mount(<HolidayLights key={open} mood='delayed' />);
			bulbAnimations(8).should(([wipe]) => {
				expect(wipe!.animationName).to.equal('holidayBulbDelayWipe');
				expect(wipe!.playState, 'the wipe plays on this open').to.equal('running');
				expect(Number(wipe!.effect!.getTiming().delay), 'sweeping left to right').to.equal(800);
			});
			bulbAnimations(8).then(([wipe]) => { wipe!.pause(); wipe!.currentTime = 0; });
			bulbAt(8).should(([bulb]: JQuery<HTMLElement>) => expect(Number(getComputedStyle(bulb).opacity), 'dark until the wipe arrives').to.be.lessThan(0.2));
			bulbAnimations(8).then(([wipe]) => { wipe!.finish(); });
			bulbAt(8).should(([bulb]: JQuery<HTMLElement>) => expect(getComputedStyle(bulb).color).to.equal('rgb(241, 196, 15)'));
		}
	});

	it('lets a delay or a final hold through a score, and a favourite\'s flash beat every mood', () => {
		cy.mount(<HolidayLights mood='delayed' score={{ id: 1, scorer: 'away', leadChange: true }} />);
		cy.get(currentLayer).should('have.class', 'is-delayed');
		cy.mount(<HolidayLights mood='break' flashColors={['#004C54']} />);
		cy.get(currentLayer).should('have.class', 'is-celebrating');
	});

	it('keeps every mood\'s colour but none of its motion for a reader who asked for less', () => {
		emulateReducedMotion();
		const moods = [['break', 'rgb(236, 72, 153)'], ['delayed', 'rgb(241, 196, 15)'], ['final', homeRgb], ['overtime', awayRgb]] as const;
		for (const [mood, color] of moods) {
			cy.mount(<HolidayLights mood={mood} winner='home' awayColor={away} homeColor={home} />);
			bulbAt(0).should(([bulb]: JQuery<HTMLElement>) => {
				expect(bulb.getAnimations().map(a => `${(a as CSSAnimation).animationName}:${a.playState}`), `${mood} stands still`).to.deep.equal([]);
				expect(getComputedStyle(bulb).color, `${mood} keeps its colour`).to.equal(color);
			});
		}
		for (const mood of ['tied', 'crunch'] as const) {
			cy.mount(<HolidayLights mood={mood} />);
			bulbAt(4).should(([bulb]: JQuery<HTMLElement>) => expect(bulb.getAnimations(), `${mood} stands still`).to.have.length(0));
		}
		cy.then(() => Cypress.automation('remote:debugger:protocol', { command: 'Emulation.setEmulatedMedia', params: { features: [] } }));
	});
});
