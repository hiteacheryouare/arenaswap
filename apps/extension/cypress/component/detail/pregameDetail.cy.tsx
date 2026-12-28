import GameDetailView from '../../../entrypoints/popup/components/gameDetailView';
import type { Game, SportType } from '@arenaswap/core/types';
import { bodyTextContrast, contrastRatio } from '../../support/contrast';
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

const shot = (id: string) => `https://a.espncdn.com/i/headshots/mlb/players/full/${id}.png`;

const transparentPixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

const rgbOf = (hex: string) => {
	const [red, green, blue] = [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16));
	return `rgb(${red}, ${green}, ${blue})`;
};

const locales = { de, en, es, fil, fr, it: itLocale, ja, ko, pt_BR: ptBR, pt_PT: ptPT, zh_CN: zhCN, zh_TW: zhTW };

const preGame: Game = {
	id: 'mock-3',
	league: 'nfl',
	sportType: 'football',
	status: 'pre',
	period: 0,
	clockSeconds: 0,
	startTime: new Date(Date.now() + 3 * 3600_000).toISOString(),
	venueName: 'Arrowhead Stadium',
	broadcasts: ['CBS'],
	odds: { details: 'KC -3.5', overUnder: 47.5, provider: { name: 'ESPN BET' } },
	homeTeam: { id: '1', name: 'Kansas City Chiefs', abbreviation: 'KC', score: 0, color: '#E31837', alternateColor: '#FFB81C' },
	awayTeam: { id: '3', name: 'Buffalo Bills', abbreviation: 'BUF', score: 0, color: '#00338D', alternateColor: '#C60C30' },
};

const openTabs = [
	{ id: 2, title: 'CBS Sports', url: 'https://cbssports.com' },
	{ id: 3, title: 'NFL.com', url: 'https://nfl.com' },
] as never;

interface MountOptions {
	favorites?: string[];
	onToggleFavoriteTeam?: (leagueId: string, teamId: string) => void;
}

const mountPre = (game: Game, options: MountOptions = {}) => {
	cy.mount(
		<GameDetailView
			game={game}
			excitementResult={undefined}
			scoreHistory={[]}
			powerScoreHistory={[]}
			proTipsEnabled={false}
			gameBoosts={{ [game.id]: 10 }}
			bettingPrefs={{ bettingEnabled: true }}
			weatherPrefs={{ temperatureUnit: 'F' }}
			decorationPrefs={{ holidayDecorationsEnabled: false, holidaySnowEnabled: false, holidayLightsEnabled: false, holidayLeavesEnabled: false, holidayChristmasEnabled: false, holidayBuntingEnabled: false, holidayFireworksEnabled: false, holidayBowlsEnabled: false }}
			favoriteTeamIds={new Set(options.favorites ?? [])}
			openTabs={openTabs}
			registry={[{ tabId: 2, gameId: game.id }]}
			onToggleFavoriteTeam={options.onToggleFavoriteTeam ?? (() => {})}
			onRegistryChange={() => {}}
			formatTabLabel={(tab: { title?: string }) => tab.title ?? ''}
			onSetGameBoost={() => {}}
			onBack={() => {}}
		/>,
	);
};

describe('pre-game detail screen', () => {
	beforeEach(() => {
		cy.viewport(320, 560);
	});

it('drops the PowerScore breakdown before the start and keeps it once live, on the same hero surface', () => {
		mountPre(preGame);
		cy.get('.powerscore-breakdown').should('not.exist');
		cy.get('.gd-poster').should(([poster]: JQuery<HTMLElement>) => {
			const background = getComputedStyle(poster).backgroundImage;
			expect(background, 'horizontal, not diagonal').to.contain('linear-gradient(to right');
			const away = background.indexOf(rgbOf(preGame.awayTeam.color!));
			const home = background.indexOf(rgbOf(preGame.homeTeam.color!));
			expect(away, 'the away colour is drawn').to.be.greaterThan(-1);
			expect(home, 'the home colour is drawn').to.be.greaterThan(-1);
			expect(away, 'away colour leads').to.be.lessThan(home);
		});

		mountPre({ ...preGame, status: 'in', period: 2, clockSeconds: 300 });
		cy.get('.powerscore-breakdown').should('exist');
		cy.get('.gd-poster').should('exist');
		cy.get('.gd-hero-live').should('exist');
		cy.get('.game-detail-matchup').should('exist');
		cy.get('.gd-poster-teams').should('not.exist');
	});

	it('carries a favourite star per team, reflecting current state', () => {
		mountPre(preGame, { favorites: ['nfl:1'] });
		cy.get('.gd-poster-star').should('have.length', 2);
		cy.get('.gd-poster-team').eq(0).find('.gd-poster-star').should('have.attr', 'data-favorited', 'false');
		cy.get('.gd-poster-team').eq(1).find('.gd-poster-star').should('have.attr', 'data-favorited', 'true');
		cy.get('.gd-poster-team').eq(1).find('.bi-star-fill').should('exist');

		const toggled: string[] = [];
		mountPre(preGame, { onToggleFavoriteTeam: (_league, teamId) => toggled.push(teamId) });
		cy.get('.gd-poster-team').eq(0).find('.gd-poster-star').click();
		cy.wrap(toggled).should('deep.equal', ['3']);

		const tapped: string[] = [];
		mountPre(preGame, { onToggleFavoriteTeam: (_league, teamId) => tapped.push(teamId) });
		cy.get('.gd-poster-team').eq(0).find('.gd-poster-star').then($star => {
			const box = $star[0]!.getBoundingClientRect();
			const x = box.right + 4;
			const y = box.top + (box.height / 2);
			expect(document.elementFromPoint(x, y)?.closest('.gd-poster-star')).to.equal($star[0]);
			cy.wrap($star).click(box.width + 4, box.height / 2);
		});
		cy.wrap(tapped).should('deep.equal', ['3']);
	});

	it('offers the tab picker and the boost, and no favourites row', () => {
		mountPre(preGame);
		cy.get('.gd-setup .game-card-tab-assign .form-control-caret').should('exist');
		cy.get('.gd-setup .powerscore-boost-input').should('have.value', '10');
		cy.get('.gd-setup').should('not.contain.text', 'avorite');
	});

	it('names what the countdown is counting down to, per sport', () => {
		const cases: [SportType, string][] = [
			['basketball', 'Tip-Off'],
			['football', 'Kickoff'],
			['soccer', 'Kickoff'],
			['hockey', 'Puck Drop'],
			['baseball', 'First Pitch'],
			['softball', 'First Pitch'],
		];
		for (const [sportType, phrase] of cases) {
			mountPre({ ...preGame, sportType });
			cy.get('.gd-setup-heading').should('contain.text', phrase);
		}

		mountPre({ ...preGame, sportType: undefined as unknown as SportType });
		cy.get('.gd-setup-heading').should('contain.text', 'Game Time');
	});

	it('surfaces a delay on the poster', () => {
		mountPre({ ...preGame, delayed: true, delayDescription: 'Postponed' });
		cy.get('.gd-poster-status').should('contain.text', 'Postponed');

		mountPre(preGame);
		cy.get('.gd-poster-status').should('not.exist');
	});

	it('names a postseason game under the countdown, and a regular-season game not at all', () => {
		mountPre(preGame);
		cy.get('.gd-hero-title').should('not.exist');

		mountPre({ ...preGame, isPostseason: true, postseasonLabel: 'AFC Championship' });
		cy.get('.gd-hero-title').should('have.text', 'AFC Championship').then($title => {
			cy.get('.gd-countdown').then($countdown => {
				expect($title[0]!.getBoundingClientRect().top).to.be.at.least($countdown[0]!.getBoundingClientRect().bottom - 1);
			});
		});
	});

	describe('probable starters and team leaders', () => {
		const pitchers: Game = {
			...preGame,
			id: 'mlb-pre',
			league: 'mlb',
			sportType: 'baseball',
			homeTeam: {
				...preGame.homeTeam,
				name: 'New York Mets',
				abbreviation: 'NYM',
				record: '76-58',
				probableStarter: { name: 'D. Peterson', winLoss: '7-7', era: '5.17', headshot: shot('40921') },
				leaders: [
					{ category: 'homeruns', fallbackLabel: 'HR', player: 'J. Soto', value: '33', headshot: shot('36969') },
					{ category: 'rbis', fallbackLabel: 'RBI', player: 'P. Alonso', value: '83' },
				],
			},
			awayTeam: {
				...preGame.awayTeam,
				name: 'Detroit Tigers',
				abbreviation: 'DET',
				record: '70-64',
				probableStarter: { name: 'T. Skubal', winLoss: '13-4', era: '2.21', headshot: shot('39909') },
				leaders: [
					{ category: 'homeruns', fallbackLabel: 'HR', player: 'K. Carpenter', value: '28' },
					{ category: 'rbis', fallbackLabel: 'RBI', player: 'S. Torkelson', value: '100' },
				],
			},
		};

		const football: Game = {
			...preGame,
			id: 'nfl-pre',
			sportType: 'football',
			homeTeam: {
				...preGame.homeTeam,
				abbreviation: 'BUF',
				record: '2-0',
				leaders: [
					{ category: 'passing', fallbackLabel: 'PASS', player: 'K. Allen', value: '10/12, 128 YDS, 1 TD' },
					{ category: 'rushing', fallbackLabel: 'RUSH', player: 'J. Cook', value: '14 CAR, 56 YDS' },
				],
			},
			awayTeam: {
				...preGame.awayTeam,
				abbreviation: 'PIT',
				record: '1-1',
				leaders: [
					{ category: 'passing', fallbackLabel: 'PASS', player: 'A. Rodgers', value: '14/23, 141 YDS, 1 INT' },
					{ category: 'rushing', fallbackLabel: 'RUSH', player: 'J. Warren', value: '9 CAR, 41 YDS, 1 TD' },
				],
			},
		};

		const goalies: Game = {
			...preGame,
			id: 'nhl-pre',
			league: 'nhl',
			sportType: 'hockey',
			homeTeam: {
				...preGame.homeTeam,
				record: '24-16-4',
				probableStarter: { name: 'J. Swayman', status: 'confirmed' },
			},
			awayTeam: {
				...preGame.awayTeam,
				record: '22-18-5',
				probableStarter: { name: 'S. Montembeault', status: 'expected' },
			},
		};

		it('shows both pitchers with their record and ERA', () => {
			mountPre(pitchers);
			cy.get('.gd-pregame-stats .gd-pregame-starter-name').should('have.length', 2);
			cy.get('.gd-pregame-starter-name').eq(0).should('have.text', 'T. Skubal');
			cy.get('.gd-pregame-starter-name').eq(1).should('have.text', 'D. Peterson');
			cy.get('.gd-pregame-stat-value').eq(0).should('have.text', '13-4');
			cy.get('.gd-pregame-stat-value').eq(1).should('have.text', '2.21');

			cy.get('.gd-pregame-stat').should('have.length', 4);
			cy.get('.gd-pregame-stat-label').eq(0).should('have.text', 'W-L');
			cy.get('.gd-pregame-stat-label').eq(1).should('have.text', 'ERA');
			cy.get('.gd-pregame-stat-value').eq(0).then(([el]: JQuery<HTMLElement>) => {
				expect(getComputedStyle(el).fontFamily.toLowerCase()).to.not.include('lekton');
			});
			cy.get('.gd-pregame-leader-value').eq(0).then(([el]: JQuery<HTMLElement>) => {
				expect(getComputedStyle(el).fontFamily.toLowerCase()).to.not.include('lekton');
			});
			cy.get('.gd-pregame-stats').then(([card]: JQuery<HTMLElement>) => {
				const box = card.getBoundingClientRect();
				const midline = box.left + box.width / 2;
				cy.get('.gd-pregame-starter').eq(0).then(([away]: JQuery<HTMLElement>) => {
					expect(away.getBoundingClientRect().right).to.be.at.most(midline + 1);
				});
				cy.get('.gd-pregame-starter').eq(1).then(([home]: JQuery<HTMLElement>) => {
					expect(home.getBoundingClientRect().left).to.be.at.least(midline - 1);
				});
			});
			cy.get('.gd-pregame-starter-shot img').should('have.length', 2);
			cy.get('.gd-pregame-starter-shot img').eq(0).should('have.attr', 'src').and('include', '39909');
			cy.get('.gd-pregame-leader-shot').should('have.length', 4);

			mountPre({ ...pitchers, homeTeam: { ...pitchers.homeTeam, probableStarter: undefined } });
			cy.get('.gd-pregame-starter-name').should('have.length', 1);
			cy.get('.gd-pregame-starters').then(([row]: JQuery<HTMLElement>) => {
				const columns = getComputedStyle(row).gridTemplateColumns.split(' ').map(parseFloat);
				expect(columns).to.have.length(2);
				expect(Math.abs(columns[0]! - columns[1]!)).to.be.at.most(1);
			});
		});

		it('falls back to the unlabelled ESPN line when there are no separate stats', () => {
			mountPre({
				...pitchers,
				homeTeam: { ...pitchers.homeTeam, probableStarter: { name: 'D. Peterson', line: '(7-7, 5.17)' } },
				awayTeam: { ...pitchers.awayTeam, probableStarter: undefined },
			});
			cy.get('.gd-pregame-starter-line').should('have.text', '(7-7, 5.17)');
			cy.get('.gd-pregame-stat').should('not.exist');

			mountPre(goalies);
			cy.contains('.gd-setup-heading', 'Probable Goalies').should('exist');
			cy.get('.gd-pregame-starter-line').should('not.exist');
			cy.get('.gd-pregame-stat').should('not.exist');
			cy.get('.gd-pregame-starter-status').eq(0).should('have.text', 'Expected');
			cy.get('.gd-pregame-starter-status').eq(1).should('have.text', 'Confirmed');
		});

		it('falls back to team-coloured initials when there is no headshot', () => {
			mountPre(pitchers);
			cy.get('.gd-pregame-leader-row').eq(0).within(() => {
				cy.get('img').should('not.exist');
				cy.get('.crest-initials').should('have.text', 'KC');
			});
			cy.get('.gd-pregame-leader-row').eq(0).then(([withFallback]: JQuery<HTMLElement>) => {
				cy.get('.gd-pregame-leader-row').eq(1).then(([withImage]: JQuery<HTMLElement>) => {
					const a = withFallback.getBoundingClientRect();
					const bBox = withImage.getBoundingClientRect();
					expect(Math.abs(a.height - bBox.height), 'placeholder row matches image row height').to.be.at.most(1);
					expect(Math.abs(a.left - bBox.left), 'and its left edge').to.be.at.most(1);
				});
			});

			const loaded = {
				...pitchers,
				awayTeam: {
					...pitchers.awayTeam,
					probableStarter: { name: 'T. Skubal', winLoss: '13-4', era: '2.21', headshot: transparentPixel },
					leaders: [{ category: 'homeruns', fallbackLabel: 'HR', player: 'K. Carpenter', value: '28', headshot: transparentPixel }],
				},
				homeTeam: {
					...pitchers.homeTeam,
					probableStarter: { name: 'D. Peterson', winLoss: '7-7', era: '5.17', headshot: transparentPixel },
					leaders: [{ category: 'homeruns', fallbackLabel: 'HR', player: 'J. Soto', value: '33', headshot: transparentPixel }],
				},
			};
			mountPre(loaded);
			cy.get('.gd-pregame-starter-shot .crest').should('have.attr', 'data-crest-state', 'loaded');
			cy.get('.gd-pregame-stats .crest-initials').should('have.length', 4);
			cy.get('.gd-pregame-stats .crest-initials').each(($el: JQuery<HTMLElement>) => {
				expect(getComputedStyle($el[0]!).display, 'placeholder is out of the layout').to.equal('none');
			});
			cy.get('.gd-pregame-starter-shot').eq(0).then(([away]: JQuery<HTMLElement>) => {
				const disc = getComputedStyle(away).backgroundColor;
				expect(disc, 'disc is painted, not the plain card').to.not.equal('rgba(0, 0, 0, 0)');
				expect(disc, 'and not the unparseable-colour grey').to.not.equal('rgb(229, 231, 235)');
				cy.get('.gd-pregame-starter-shot').eq(1).then(([home]: JQuery<HTMLElement>) => {
					expect(getComputedStyle(home).backgroundColor, 'each side gets its own colour').to.not.equal(disc);
				});
			});

			mountPre(goalies);
			cy.get('.gd-pregame-starter-shot .crest').should('have.attr', 'data-crest-state', 'missing');
			cy.get('.gd-pregame-starter-shot .crest-initials').each(($el: JQuery<HTMLElement>) => {
				expect(getComputedStyle($el[0]!).display).to.not.equal('none');
			});

			const gold = {
				...goalies,
				homeTeam: { ...goalies.homeTeam, color: '#FFB81C', alternateColor: '#FFB81C' },
				awayTeam: { ...goalies.awayTeam, color: '#0C2340', alternateColor: '#0C2340' },
			};
			mountPre(gold);
			for (const side of [0, 1]) {
				cy.get('.gd-pregame-starter-shot').eq(side).then(([disc]: JQuery<HTMLElement>) => {
					const initials = disc.querySelector('.crest-initials') as HTMLElement;
					expect(contrastRatio(getComputedStyle(initials).color, getComputedStyle(disc).backgroundColor), `initials on side ${side}`).to.be.at.least(bodyTextContrast);
				});
			}
		});

		it('renders one row per team per category, grouped under the category', () => {
			mountPre(pitchers);
			cy.contains('.gd-setup-heading', 'Team Leaders').should('exist');
			cy.get('.gd-pregame-category').should('have.length', 2);
			cy.get('.gd-pregame-category').eq(0).should('have.text', 'HR');
			cy.get('.gd-pregame-leader-row').should('have.length', 4);
			cy.get('.gd-pregame-leader-value').eq(0).should('have.text', '28');
			cy.get('.gd-pregame-leader-value').eq(1).should('have.text', '33');
			cy.get('.gd-pregame-leader-player').eq(0).should('have.attr', 'title', 'K. Carpenter');

			cy.get('.gd-pregame-leader-shot').eq(0).then(([first]: JQuery<HTMLElement>) => {
				expect(getComputedStyle(first).backgroundColor).to.not.equal('rgba(0, 0, 0, 0)');
				cy.get('.gd-pregame-leader-shot').eq(1).then(([second]: JQuery<HTMLElement>) => {
					expect(getComputedStyle(second).backgroundColor)
						.to.not.equal(getComputedStyle(first).backgroundColor);
				});
			});
			cy.get('.gd-pregame-leader-row').eq(0).should('have.attr', 'style').and('include', 'linear-gradient');
			cy.get('.gd-pregame-leader-team').eq(0).should('have.text', 'DET');
			cy.get('.gd-pregame-leader-team').eq(1).should('have.text', 'NYM');
			cy.get('.gd-pregame-leader-row').eq(0).then(([away]: JQuery<HTMLElement>) => {
				cy.get('.gd-pregame-leader-row').eq(1).then(([home]: JQuery<HTMLElement>) => {
					expect(getComputedStyle(away).backgroundImage).to.not.equal(getComputedStyle(home).backgroundImage);
				});
			});
		});

		it('never truncates a football stat value', () => {
			mountPre(football);
			cy.get('.gd-pregame-leader-value').each(($el: JQuery<HTMLElement>) => {
				const [el] = $el;
				expect(el!.scrollWidth, `${el!.textContent} renders whole`).to.be.at.most(el!.clientWidth + 1);
			});
			cy.get('.gd-pregame-leader-value').eq(0).should('have.text', '14/23, 141 YDS, 1 INT');
		});

		it('labels a category by sport, not by ESPN name alone', () => {
			const hockeyPoints = {
				...goalies,
				homeTeam: { ...goalies.homeTeam, leaders: [{ category: 'points', fallbackLabel: 'Points', player: 'D. Pastrnak', value: '69' }] },
			};
			mountPre(hockeyPoints);
			cy.get('.gd-pregame-category').last().should('have.text', 'PTS');

			const unknown = {
				...pitchers,
				homeTeam: { ...pitchers.homeTeam, leaders: [{ category: 'stolenbases', fallbackLabel: 'SB', player: 'F. Lindor', value: '29' }] },
				awayTeam: { ...pitchers.awayTeam, leaders: [] },
			};
			mountPre(unknown);
			cy.get('.gd-pregame-category').last().should('have.text', 'SB');

			mountPre(preGame);
			cy.get('.gd-pregame-stats').should('not.exist');
			cy.get('.gd-setup').should('exist');
		});

		it('prefers the scoreboard record over a summary fetch on the poster', () => {
			mountPre(pitchers);
			cy.get('.gd-poster-record').eq(0).should('have.text', '70-64');
			cy.get('.gd-poster-record').eq(1).should('have.text', '76-58');
		});

		it('keeps every locale heading, pitcher label and category label on one line', () => {
			mountPre(preGame);
			cy.get('.gd-setup-heading').then(([heading]: JQuery<HTMLElement>) => {
				const style = getComputedStyle(heading);
				const oneLine = parseFloat(style.lineHeight) + parseFloat(style.paddingBottom) + 1;
				for (const [name, locale] of Object.entries(locales)) {
					const detail = locale.detail as unknown as Record<string, string>;
					const headingKeys = [
						'getReadyTipOff', 'getReadyKickoff', 'getReadyPuckDrop', 'getReadyFirstPitch', 'getReadyGametime',
						'probablePitchers', 'probableGoalies', 'teamLeaders',
					];
					for (const key of headingKeys) {
						heading.textContent = detail[key] ?? '';
						expect(heading.getBoundingClientRect().height, `${name}.${key} stays on one line`)
							.to.be.at.most(oneLine);
					}
				}
			});

			mountPre(pitchers);
			cy.get('.gd-pregame-starter').eq(0).then(([column]: JQuery<HTMLElement>) => {
				const budget = column.getBoundingClientRect().width;
				const row = column.querySelector<HTMLElement>('.gd-pregame-starter-stats')!;
				const labels = row.querySelectorAll<HTMLElement>('.gd-pregame-stat-label');
				const [recordLabel, eraLabel] = labels;
				const baseHeight = recordLabel!.getBoundingClientRect().height;
				for (const [name, locale] of Object.entries(locales)) {
					const detail = locale.detail as unknown as Record<string, string>;
					recordLabel!.textContent = detail.pitcherRecordLabel ?? '';
					eraLabel!.textContent = detail.pitcherEraLabel ?? '';
					expect(row.scrollWidth, `${name} pitcher labels fit the row`).to.be.at.most(Math.ceil(budget));
					for (const label of labels) {
						expect(label.getBoundingClientRect().height, `${name} label stays on one line`)
							.to.be.at.most(baseHeight + 1);
					}
				}
			});

			mountPre(pitchers);
			cy.get('.gd-pregame-category').eq(0).then(([label]: JQuery<HTMLElement>) => {
				const oneLine = parseFloat(getComputedStyle(label).lineHeight) + 1;
				const keys = [
					'leaderAvg', 'leaderHomeRuns', 'leaderRbis', 'leaderPoints', 'leaderRebounds',
					'leaderAssists', 'leaderGoals', 'leaderHockeyAssists', 'leaderHockeyPoints',
					'leaderPointsPerGame', 'leaderReboundsPerGame', 'leaderAssistsPerGame',
					'leaderPassing', 'leaderRushing', 'leaderReceiving',
				];
				for (const [name, locale] of Object.entries(locales)) {
					const detail = locale.detail as unknown as Record<string, string>;
					for (const key of keys) {
						label.textContent = detail[key] ?? '';
						expect(label.getBoundingClientRect().height, `${name}.${key} stays on one line`)
							.to.be.at.most(oneLine);
					}
				}
			});
		});
	});
});
