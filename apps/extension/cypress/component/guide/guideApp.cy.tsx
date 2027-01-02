import type { BackgroundState, Game, GuideSlate, LeagueId, UserPreferences } from '@arenaswap/core/types';
import { createDefaultUserPreferences } from '@arenaswap/core/constants';
import en from '../../../locales/en.json';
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
	let delivered: GuideSlate | null = null;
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
		permissions: { contains: () => Promise.resolve(false) },
		runtime: {
			sendMessage: (message: { type: string;[key: string]: unknown }) => {
				sentMessages.push(message);
				if (message.type === 'GET_STATE') return Promise.resolve(state);
				if (message.type !== 'GET_GUIDE_SLATE') return Promise.resolve(undefined);
				if (fault === 'rejects') return Promise.reject(new Error('Could not establish connection.'));
				if (fault === 'refused') return Promise.resolve({ ...slateOf([]), refused: true });
				if (!deferSlate) return Promise.resolve(slate);
				if (delivered) return Promise.resolve(delivered);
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
		deliver: (next: Game[]) => {
			slate = slateOf(next);
			delivered = slate;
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
	it('waits with a spinner until the background answers, then draws the day or says it is quiet', () => {
		mountGuide({ deferSlate: true });

		cy.get('.popup-loading-spinner').should('be.visible');
		cy.get('.popup-loading-text').invoke('text').should('not.be.empty');
		cy.get('.popup-no-games-wrap').should('not.exist');
		cy.get('.guide-bar').should('not.exist');
		cy.get('#guideBandToggle').should('not.exist');

		cy.get<guideHandle>('@guide').then(guide => guide.deliver([eagles, niners]));

		cy.get('.popup-loading-spinner').should('not.exist');
		cy.get('.guide-bar').should('have.length', 2);

		cy.then(() => mountGuide({ deferSlate: true })).as('second');
		cy.get('.popup-loading-spinner').should('be.visible');

		cy.get<guideHandle>('@second').then(guide => guide.deliver([]));

		cy.get('.popup-no-games-wrap').should('be.visible');
		cy.get('.popup-loading-spinner').should('not.exist');
	});

	it('shows the error banner for a failed slate and draws the grid after Retry', () => {
		mountGuide({ slateFault: 'refused' });

		cy.get('.popup-error-banner').should('be.visible');
		cy.get('.popup-no-games-wrap').should('not.exist');
		cy.get('.popup-loading-spinner').should('not.exist');
		cy.get('#guideBandToggle').should('not.exist');

		cy.get<guideHandle>('@guide').then(guide => guide.recover([eagles, niners]));
		cy.get('.popup-error-banner button').click();

		cy.get('.guide-bar').should('have.length', 2);
		cy.get('.popup-error-banner').should('not.exist');
		cy.get<guideHandle>('@guide').should(guide => {
			const asks = guide.sentMessages.filter(message => message.type === 'GET_GUIDE_SLATE');
			expect(asks.at(-1)).to.deep.include({ force: true });
			expect(asks.slice(0, -1).some(message => message.force)).to.equal(false);
		});

		cy.then(() => { mountGuide({ slateFault: 'rejects' }); });

		cy.get('.popup-error-banner').should('be.visible');
		cy.get('.popup-loading-spinner').should('not.exist');
		cy.get('.popup-no-games-wrap').should('not.exist');
	});

	it('keeps what was drawn when a later refresh fails', () => {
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

		cy.then(() => mountGuide()).as('second');
		cy.get('.guide-bar').should('have.length', 2);

		cy.get<guideHandle>('@second').then(guide => {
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

	it('draws only the selected day and pages to the next day the slate reaches', () => {
		mountGuide();
		cy.document().its('title').should('equal', `${en.main.guideButton} · ArenaSwap`);
		cy.get('.guide-bar').should('have.length', 2);
		cy.contains('.guide-league-label', 'NBA').should('not.exist');

		cy.get('.guide-day-pager button').last().click();

		cy.get('.guide-bar').should('have.length', 1);
		cy.contains('.guide-league-label', 'NBA').should('exist');

		cy.then(() => { mountGuide({ games: [sixers], atMs: tomorrow }); });
		cy.get('.guide-bar').should('have.length', 1);
		cy.get('.popup-no-games-wrap').should('not.exist');
	});

	it('opens the drawer on the clicked game, plays it out on Escape and hands focus back', () => {
		mountGuide();
		openFirstGame();
		cy.get('.guide-drawer').contains('Philadelphia Eagles').should('exist');
		cy.get('dialog.guide-drawer').should('have.attr', 'open');
		cy.get('dialog.guide-drawer').should('have.attr', 'aria-label', 'Dallas Cowboys @ Philadelphia Eagles');
		cy.get('dialog.guide-drawer').should(([drawer]: JQuery<HTMLElement>) => expect(drawer.matches(':modal')).to.equal(false));
		cy.focused().should('have.class', 'game-detail-back-button');

		cy.get('.guide-drawer input[type="number"]').first().setInputValue(25);
		cy.get<guideHandle>('@guide').should(guide => {
			expect(guide.sentMessages).to.deep.include({ type: 'SET_GAME_BOOST', gameId: 'nfl-eagles', boost: 25 });
		});

		cy.get('body').trigger('keydown', { key: 'Escape' });
		cy.get('.guide-drawer[data-closing="true"]').should('have.length', 1);
		cy.get('.guide-bar-content').eq(1).click();

		cy.get('.guide-drawer').should('exist').and('not.have.attr', 'data-closing');
		cy.get('.guide-drawer').contains('nfl-niners Home').should('exist');

		cy.get('.guide-drawer .game-detail-back-button').click();
		cy.get('.guide-drawer').should('not.exist');
		cy.focused().should('have.class', 'guide-bar');
	});

	it('leaves the drawer open when Escape is for a dialog on top of it', () => {
		mountGuide();
		openFirstGame();
		cy.document().then(document => {
			const dialog = document.createElement('dialog');
			dialog.id = 'onTop';
			document.querySelector('.guide-drawer')!.append(dialog);
			dialog.showModal();
		});
		cy.get('#onTop').trigger('keydown', { key: 'Escape' });
		cy.get('.guide-drawer').should('not.have.attr', 'data-closing');

		cy.get<HTMLDialogElement>('#onTop').then(([dialog]) => dialog.close());
		cy.get('body').trigger('keydown', { key: 'Escape' });
		cy.get('.guide-drawer').should('not.exist');
	});

	it('closes the drawer immediately under reduced motion, where no animation will ever end', () => {
		cy.wrap(Cypress.automation('remote:debugger:protocol', {
			command: 'Emulation.setEmulatedMedia',
			params: { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] },
		}));

		mountGuide();
		openFirstGame();

		cy.get('body').trigger('keydown', { key: 'Escape' });
		cy.get('.guide-drawer').should('not.exist');

		cy.then(() => Cypress.automation('remote:debugger:protocol', {
			command: 'Emulation.setEmulatedMedia',
			params: { features: [] },
		}));
	});

	it('drops the best-window summary from the header when the band is switched off', () => {
		mountGuide();
		cy.get('.guide-band-summary').should('exist');
		cy.get('.guide-band').should('exist');

		cy.get('#guideBandToggle').uncheck({ force: true });

		cy.get('.guide-band-summary').should('not.exist');
		cy.get('.guide-band').should('not.exist');
	});

	it('shows the live game its real PowerScore in the drawer', () => {
		mountGuide({ state: { games: [eagles], scores: [makeScore(eagles.id, 71)] } });
		openFirstGame();
		cy.get('.guide-drawer .powerscore-breakdown-row-total').should('contain.text', '71 / 100');
	});

	it('offers no tab picker on a scheduled game and saves a star pressed on its poster', () => {
		mountGuide();
		cy.get("[data-game-id='nfl-niners'] .guide-bar-content").click();
		cy.get('.guide-drawer .gd-setup').should('exist');
		cy.get('.guide-drawer select').should('not.exist');
		cy.get('.guide-drawer .game-detail-back-button').should('contain.text', 'Close').find('.bi-x-lg').should('exist');

		cy.get('.guide-drawer .gd-poster-star').first().click();

		cy.get('.guide-drawer .gd-poster-star').first().should('have.attr', 'data-favorited', 'true');
		cy.get<guideHandle>('@guide').should(guide => {
			expect(guide.storedPrefs()?.favoriteTeamIds).to.deep.equal(['nfl:nfl-niners-a']);
			expect(guide.sentMessages.some(message => message.type === 'UPDATE_PREFS')).to.equal(true);
		});
	});

	it('follows a preference saved in the popup without being reloaded', () => {
		mountGuide();
		cy.get("[data-game-id='nfl-eagles'] .bi-star-fill").should('not.exist');

		cy.get<guideHandle>('@guide').then(guide => guide.savePrefsElsewhere({ ...createDefaultUserPreferences(), favoriteTeamIds: ['nfl:21'] }));

		cy.get("[data-game-id='nfl-eagles'] .bi-star-fill").should('exist');
	});

	it('fills the tab with a short day and stops the bars at twice their size on a light one', () => {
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

		cy.then(() => { mountGuide({ games: [eagles, niners], size: [1000, 900] }); });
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
