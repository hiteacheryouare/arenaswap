import type { BackgroundState, Game, GuideSlate, LeagueId, UserPreferences } from '@arenaswap/core/types';
import { createDefaultUserPreferences } from '@arenaswap/core/constants';
import App from '../../../entrypoints/guide/app';
import { makeGame, makeScore } from '../../support/fixtures';
import '../../../assets/guide.scss';

const now = new Date('2026-09-13T20:00:00Z').getTime();
const tomorrow = new Date('2026-09-14T20:00:00Z').getTime();

const game = (id: string, league: LeagueId, startTime: string, overrides: Partial<Game> = {}): Game => makeGame(id, {
	league,
	sportType: league === 'nfl' ? 'football' : 'basketball',
	status: 'pre',
	startTime,
	homeTeam: { id: `${id}-h`, name: `${id} Home`, abbreviation: 'HOM', score: 0, color: '#002244' },
	awayTeam: { id: `${id}-a`, name: `${id} Away`, abbreviation: 'AWY', score: 0, color: '#0B162A' },
	...overrides,
});

const eagles = game('nfl-eagles', 'nfl', '2026-09-13T17:00:00Z', {
	status: 'in',
	period: 3,
	clockSeconds: 420,
	homeTeam: { id: '21', name: 'Philadelphia Eagles', abbreviation: 'PHI', score: 17, color: '#004C54' },
	awayTeam: { id: '6', name: 'Dallas Cowboys', abbreviation: 'DAL', score: 14, color: '#041E42' },
});
const niners = game('nfl-niners', 'nfl', '2026-09-13T20:25:00Z');
const sixers = game('nba-sixers', 'nba', '2026-09-14T23:00:00Z');

const shortDay = [
	game('nba-early', 'nba', '2026-09-13T17:00:00Z'),
	game('nba-late', 'nba', '2026-09-13T19:30:00Z'),
	game('nhl-one', 'nhl', '2026-09-13T17:00:00Z'),
	game('nhl-two', 'nhl', '2026-09-13T17:00:00Z'),
	game('nfl-night', 'nfl', '2026-09-13T18:00:00Z'),
];

const slateOf = (games: Game[]): GuideSlate => ({ games, leagueLogos: {}, monoLogos: {}, gameBoosts: {}, endTimes: {} });

interface MountOptions {
	deferSlate?: boolean;
	games?: Game[];
	slateFault?: 'rejects' | 'refused';
	atMs?: number;
	state?: Partial<BackgroundState>;
	size?: [number, number];
}

interface guideHandle {
	deliver: (games: Game[]) => void;
	recover: (games: Game[]) => void;
	fail: () => void;
	pushScoresUpdated: () => void;
	savePrefsElsewhere: (prefs: UserPreferences) => void;
	storedPrefs: () => UserPreferences | null;
	sentMessages: { type: string;[key: string]: unknown }[];
	slateRequests: () => number;
}

const mountGuide = ({ deferSlate = false, games = [eagles, niners, sixers], slateFault, atMs = now, state, size = [1280, 800] }: MountOptions = {}) => {
	cy.clock(atMs, ['Date', 'setInterval', 'clearInterval']);
	cy.viewport(...size);

	const sentMessages: { type: string;[key: string]: unknown }[] = [];
	const listeners: ((message: unknown) => void)[] = [];
	let releaseSlate: ((slate: GuideSlate) => void) | null = null;
	let slate = slateOf(games);
	let fault = slateFault;
	const stored: Record<'local' | 'sync', Record<string, unknown>> = {
		sync: { prefs: createDefaultUserPreferences(), prefsUpdatedAt: 0 },
		local: { prefs: null, prefsUpdatedAt: 0 },
	};
	const storageListeners: Record<'local' | 'sync', ((changes: Record<string, unknown>) => void)[]> = { local: [], sync: [] };
	const storageArea = (area: 'local' | 'sync') => ({
		get: () => Promise.resolve({ ...stored[area] }),
		set: (values: Record<string, unknown>) => {
			Object.assign(stored[area], values);
			const changes = Object.fromEntries(Object.entries(values).map(([key, newValue]) => [key, { newValue }]));
			storageListeners[area].forEach(listener => listener(changes));
			return Promise.resolve();
		},
		onChanged: {
			addListener: (listener: (changes: Record<string, unknown>) => void) => { storageListeners[area].push(listener); },
			removeListener: (listener: (changes: Record<string, unknown>) => void) => {
				const index = storageListeners[area].indexOf(listener);
				if (index >= 0) storageListeners[area].splice(index, 1);
			},
		},
	});
	const areas = { sync: storageArea('sync'), local: storageArea('local') };

	const win = window as unknown as Record<string, unknown>;
	win.browser = {
		runtime: {
			sendMessage: (message: { type: string;[key: string]: unknown }) => {
				sentMessages.push(message);
				if (message.type === 'GET_STATE') return Promise.resolve(state);
				if (message.type !== 'GET_GUIDE_SLATE') return Promise.resolve(undefined);
				if (fault === 'rejects') return Promise.reject(new Error('Could not establish connection.'));
				if (fault === 'refused') return Promise.resolve({ ...slateOf([]), refused: true });
				if (!deferSlate) return Promise.resolve(slate);
				return new Promise<GuideSlate>(resolve => { releaseSlate = resolve; });
			},
			onMessage: {
				addListener: (listener: (message: unknown) => void) => { listeners.push(listener); },
				removeListener: (listener: (message: unknown) => void) => {
					const index = listeners.indexOf(listener);
					if (index >= 0) listeners.splice(index, 1);
				},
			},
		},
		i18n: { getUILanguage: () => 'en-US' },
		storage: areas,
	};

	cy.mount(<App />);

	return cy.wrap<guideHandle>({
		deliver: (delivered: Game[]) => {
			slate = slateOf(delivered);
			releaseSlate?.(slate);
			releaseSlate = null;
		},
		recover: (recovered: Game[]) => {
			fault = undefined;
			slate = slateOf(recovered);
		},
		fail: () => { fault = 'rejects'; },
		pushScoresUpdated: () => { listeners.forEach(listener => listener({ type: 'SCORES_UPDATED' })); },
		savePrefsElsewhere: (prefs: UserPreferences) => { void areas.local.set({ prefs, prefsUpdatedAt: Date.now() + 1 }); },
		storedPrefs: () => (stored.local.prefs as UserPreferences | null),
		sentMessages,
		slateRequests: () => sentMessages.filter(message => message.type === 'GET_GUIDE_SLATE').length,
	}, { log: false }).as('guide');
};

const openFirstGame = () => {
	cy.get('.guide-bar-content').first().click();
	cy.get('.guide-drawer').should('exist');
};

describe('the guide page', () => {
	it('says it is still loading rather than reporting a quiet day it has not heard about', () => {
		mountGuide({ deferSlate: true });

		cy.get('.popup-loading-spinner').should('be.visible');
		cy.get('.popup-no-games-wrap').should('not.exist');
		cy.get('.guide-bar').should('not.exist');

		cy.get<guideHandle>('@guide').then(guide => guide.deliver([eagles, niners]));

		cy.get('.popup-loading-spinner').should('not.exist');
		cy.get('.guide-bar').should('have.length', 2);
	});

	it('says the day is empty only once the background has answered with nothing', () => {
		mountGuide({ deferSlate: true });
		cy.get('.popup-loading-spinner').should('be.visible');

		cy.get<guideHandle>('@guide').then(guide => guide.deliver([]));

		cy.get('.popup-no-games-wrap').should('be.visible');
		cy.get('.popup-loading-spinner').should('not.exist');
	});

	it('shows the error banner, not a quiet day, when our sources refused to answer', () => {
		mountGuide({ slateFault: 'refused' });

		cy.get('.popup-error-banner').should('be.visible').and('contain.text', 'Couldn\'t load games');
		cy.get('.popup-no-games-wrap').should('not.exist');
		cy.get('.popup-loading-spinner').should('not.exist');
		cy.get('#guideBandToggle').should('not.exist');
	});

	it('clears the spinner and shows the error when the background never answers', () => {
		mountGuide({ slateFault: 'rejects' });

		cy.get('.popup-error-banner').should('be.visible');
		cy.get('.popup-loading-spinner').should('not.exist');
		cy.get('.popup-no-games-wrap').should('not.exist');
	});

	it('draws the grid after Retry once our sources are back', () => {
		mountGuide({ slateFault: 'refused' });
		cy.get('.popup-error-banner').should('be.visible');

		cy.get<guideHandle>('@guide').then(guide => guide.recover([eagles, niners]));
		cy.get('.popup-error-banner button').click();

		cy.get('.guide-bar').should('have.length', 2);
		cy.get('.popup-error-banner').should('not.exist');
		cy.get<guideHandle>('@guide').should(guide => {
			const asks = guide.sentMessages.filter(message => message.type === 'GET_GUIDE_SLATE');
			expect(asks.at(-1)).to.deep.include({ force: true });
			expect(asks.slice(0, -1).some(message => message.force)).to.equal(false);
		});
	});

	it('keeps saying the day is quiet when a later refresh fails', () => {
		mountGuide({ games: [] });
		cy.get('.popup-no-games-wrap').should('be.visible');

		cy.get<guideHandle>('@guide').then(guide => {
			guide.fail();
			const before = guide.slateRequests();
			guide.pushScoresUpdated();
			cy.wrap(null).should(() => {
				expect(guide.slateRequests()).to.be.greaterThan(before);
			});
		});

		cy.get('.popup-no-games-wrap').should('be.visible');
		cy.get('.popup-error-banner').should('not.exist');
	});

	it('keeps drawing the grid when a later refresh fails', () => {
		mountGuide();
		cy.get('.guide-bar').should('have.length', 2);

		cy.get<guideHandle>('@guide').then(guide => {
			guide.fail();
			const before = guide.slateRequests();
			guide.pushScoresUpdated();
			cy.wrap(null).should(() => {
				expect(guide.slateRequests()).to.be.greaterThan(before);
			});
		});

		cy.get('.guide-bar').should('have.length', 2);
		cy.get('.popup-error-banner').should('not.exist');
	});

	it('draws only the selected day, not the whole slate', () => {
		mountGuide();
		cy.get('.guide-bar').should('have.length', 2);
		cy.contains('.guide-league-label', 'NBA').should('not.exist');
	});

	it('pages forward to a day the slate reaches and shows that day instead', () => {
		mountGuide();
		cy.get('.guide-bar').should('have.length', 2);

		cy.get('.guide-day-pager button').last().click();

		cy.get('.guide-bar').should('have.length', 1);
		cy.contains('.guide-league-label', 'NBA').should('exist');
	});

	it('re-asks the background for the slate when a poll lands', () => {
		mountGuide();
		cy.get('.guide-bar').should('have.length', 2);

		cy.get<guideHandle>('@guide').then(guide => {
			const before = guide.slateRequests();
			guide.pushScoresUpdated();
			cy.wrap(null).should(() => {
				expect(guide.slateRequests()).to.be.greaterThan(before);
			});
		});
	});

	it('opens the detail drawer on the game that was clicked', () => {
		mountGuide();
		openFirstGame();
		cy.get('.guide-drawer').contains('Philadelphia Eagles').should('exist');
	});

	it('opens the drawer as a dialog named for its game, with focus moved inside', () => {
		mountGuide();
		openFirstGame();
		cy.get('dialog.guide-drawer').should('have.attr', 'open');
		cy.get('dialog.guide-drawer').should('have.attr', 'aria-label', 'Dallas Cowboys @ Philadelphia Eagles');
		cy.get('dialog.guide-drawer').should(([drawer]: JQuery<HTMLElement>) => expect(drawer.matches(':modal')).to.equal(false));
		cy.focused().should('have.class', 'game-detail-back-button');
	});

	it('hands focus back to the game it was opened from', () => {
		mountGuide();
		openFirstGame();
		cy.get('.guide-drawer .game-detail-back-button').click();
		cy.get('.guide-drawer').should('not.exist');
		cy.focused().should('have.class', 'guide-bar');
	});

	it('plays the drawer out on Escape rather than snatching it away', () => {
		mountGuide();
		openFirstGame();

		cy.get('body').trigger('keydown', { key: 'Escape' }).then(() => {
			expect(Cypress.$('.guide-drawer[data-closing="true"]')).to.have.length(1);
		});

		cy.get('.guide-drawer').should('not.exist');
	});

	it('closes the drawer immediately under reduced motion, where no animation will ever end', () => {
		cy.wrap(Cypress.automation('remote:debugger:protocol', {
			command: 'Emulation.setEmulatedMedia',
			params: { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] },
		}));

		mountGuide();
		openFirstGame();

		cy.get('body').trigger('keydown', { key: 'Escape' }).then(() => {
			expect(Cypress.$('.guide-drawer')).to.have.length(0);
		});

		cy.then(() => Cypress.automation('remote:debugger:protocol', {
			command: 'Emulation.setEmulatedMedia',
			params: { features: [] },
		}));
	});

	it('keeps the drawer open when a second game is picked mid-exit', () => {
		mountGuide();
		openFirstGame();
		cy.get('.guide-drawer').contains('Philadelphia Eagles').should('exist');

		cy.get('body').trigger('keydown', { key: 'Escape' });
		cy.get('.guide-drawer[data-closing="true"]').should('exist');
		cy.get('.guide-bar-content').eq(1).click();

		cy.get('.guide-drawer').should('exist').and('not.have.attr', 'data-closing');
		cy.get('.guide-drawer').contains('nfl-niners Home').should('exist');
	});

	it('sends a real boost to the background when one is set from the drawer', () => {
		mountGuide();
		openFirstGame();

		cy.get('.guide-drawer input[type="number"]').first().setInputValue(25);

		cy.get<guideHandle>('@guide').should(guide => {
			expect(guide.sentMessages).to.deep.include({ type: 'SET_GAME_BOOST', gameId: 'nfl-eagles', boost: 25 });
		});
	});

	it('names the page in the tab strip in the language the reader is using', () => {
		mountGuide();
		cy.document().its('title').should('equal', 'Guide \u00b7 ArenaSwap');
	});

	it('drops the best-window summary from the header when the band is switched off', () => {
		mountGuide();
		cy.get('.guide-band-summary').should('exist');

		cy.get('#guideBandToggle').uncheck({ force: true });

		cy.get('.guide-band-summary').should('not.exist');
		cy.get('.guide-band').should('not.exist');
	});

	it('shows the live game its real PowerScore in the drawer', () => {
		mountGuide({ state: { games: [eagles], scores: [makeScore(eagles.id, 71)] } });
		openFirstGame();
		cy.get('.guide-drawer .powerscore-breakdown-row-total').should('contain.text', '71 / 100');
	});

	it('waits with a spinner and a line rather than a control that does nothing', () => {
		mountGuide({ deferSlate: true });
		cy.get('.popup-loading-text').invoke('text').should('not.be.empty');
		cy.get('#guideBandToggle').should('not.exist');
	});

	it('offers no tab picker on a scheduled game, and closes rather than going back', () => {
		mountGuide();
		cy.get("[data-game-id='nfl-niners'] .guide-bar-content").click();
		cy.get('.guide-drawer .gd-setup').should('exist');
		cy.get('.guide-drawer select').should('not.exist');
		cy.get('.guide-drawer .game-detail-back-button').should('contain.text', 'Close').find('.bi-x-lg').should('exist');
	});

	it('follows a preference saved in the popup without being reloaded', () => {
		mountGuide();
		cy.get("[data-game-id='nfl-eagles'] .bi-star-fill").should('not.exist');

		cy.get<guideHandle>('@guide').then(guide => guide.savePrefsElsewhere({ ...createDefaultUserPreferences(), favoriteTeamIds: ['nfl:21'] }));

		cy.get("[data-game-id='nfl-eagles'] .bi-star-fill").should('exist');
	});

	it('saves a star pressed on the drawer poster and tells the background', () => {
		mountGuide();
		cy.get("[data-game-id='nfl-niners'] .guide-bar-content").click();
		cy.get('.guide-drawer .gd-poster-star').first().click();

		cy.get('.guide-drawer .gd-poster-star').first().should('have.attr', 'data-favorited', 'true');
		cy.get<guideHandle>('@guide').should(guide => {
			expect(guide.storedPrefs()?.favoriteTeamIds).to.deep.equal(['nfl:nfl-niners-a']);
			expect(guide.sentMessages.some(message => message.type === 'UPDATE_PREFS')).to.equal(true);
		});
	});

	it('still draws the grid when the slate comes back with no day it can anchor to now', () => {
		mountGuide({ games: [sixers], atMs: tomorrow });
		cy.get('.guide-bar').should('have.length', 1);
		cy.get('.popup-no-games-wrap').should('not.exist');
	});
	it('stretches a short day to fill the tab across and down', () => {
		mountGuide({ games: shortDay, size: [1600, 900] });
		cy.get('.guide-scroller').should(([scroller]: JQuery<HTMLElement>) => {
			const canvas = scroller!.querySelector('.guide-canvas')!.getBoundingClientRect();
			expect(scroller!.scrollWidth, 'nothing to scroll sideways').to.be.at.most(scroller!.clientWidth);
			expect(scroller!.scrollHeight, 'nothing to scroll down').to.be.at.most(scroller!.clientHeight);
			expect(canvas.width, 'the hours reach the right edge').to.be.closeTo(scroller!.clientWidth, 1);
			expect(canvas.height, 'the rows reach the bottom').to.be.closeTo(scroller!.clientHeight, 2);
		});
		cy.get('.guide-bar').first().should(([bar]: JQuery<HTMLElement>) => {
			expect(bar!.getBoundingClientRect().height, 'bars grow with their rows').to.be.closeTo(22 * 2, 0.5);
			expect(parseFloat(getComputedStyle(bar!).fontSize), 'text grows too').to.be.closeTo(0.72 * 16 * 2, 0.5);
		});
	});

	it('stops the bars at twice their size on a light day, centred in rows that still fill the tab', () => {
		mountGuide({ games: [eagles, niners], size: [1000, 900] });
		cy.get('.guide-bar').should('have.length', 2).each(($bar: JQuery<HTMLElement>) => {
			const row = $bar[0]!.closest('.guide-row')!.getBoundingClientRect();
			const bar = $bar[0]!.getBoundingClientRect();
			expect(row.height, 'the rows still fill the height').to.be.greaterThan(30 * 5);
			expect(bar.height).to.be.closeTo(22 * 2, 0.5);
			expect(parseFloat(getComputedStyle($bar[0]!).fontSize)).to.be.closeTo(0.72 * 16 * 2, 0.5);
			expect(bar.top - row.top, 'centred in its row').to.be.closeTo(row.bottom - bar.bottom, 1);
		});
	});

	it('holds the grid at its size while the drawer is open beside it', () => {
		mountGuide({ games: shortDay, size: [1600, 900] });
		cy.get('.guide-bar-shape').first().then(([shape]: JQuery<HTMLElement>) => {
			const before = shape!.getBoundingClientRect().width;
			cy.get('.guide-bar-content').first().click();
			cy.get('.guide-drawer').should('exist');
			cy.get('.guide-bar-shape').first().should(([after]: JQuery<HTMLElement>) => {
				expect(after!.getBoundingClientRect().width).to.be.closeTo(before, 0.5);
			});
		});
	});
});
