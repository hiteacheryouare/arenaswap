import { liveState, onboardedPrefs } from '../../support/fixtures';

const onboarded = { local: { onboardingCompleted: true }, sync: { prefs: onboardedPrefs() } };
const openSettings = () => cy.get('button.popup-settings-button[aria-label="Settings"]').click();
const openGroup = (id: string) => cy.get(`#settingsGroup-${id}`).click();

describe('settings round-trip', () => {
	beforeEach(() => cy.openPopup({ ...onboarded, state: liveState() }));

	it('reaches the settings index from the games list and back again', () => {
		openSettings();
		cy.get('.settings-index-row').should('have.length', 7);

		cy.get('button.setup-header').click();
		cy.contains('.popup-section-title', 'Live Games').should('be.visible');
	});

	it('drills into a group and returns to the index', () => {
		openSettings();
		openGroup('switching');
		cy.get('#sensitivity-range').should('exist');

		cy.get('button.setup-header').click();
		cy.get('.settings-index-row').should('have.length', 7);
	});

	it('persists a sensitivity change to storage and the background', () => {
		openSettings();
		openGroup('switching');
		cy.get('#sensitivity-range').setInputValue(7);

		cy.contains('.setting-value-label', 'Ludicrous Speed').should('be.visible');
		cy.background().should(background => {
			expect(background.prefs?.sensitivity).to.equal(7);
			expect(background.storage.sync.has('prefs')).to.equal(true);
			expect(background.storage.local.has('prefs')).to.equal(true);
		});
	});

	it('says settings were saved only when something changed', () => {
		openSettings();
		openGroup('switching');
		cy.get('button.setup-header').click();
		cy.get('button.setup-header').click();
		cy.get('.toast').should('not.exist');

		openSettings();
		openGroup('switching');
		cy.get('#sensitivity-range').setInputValue(2);
		cy.get('button.setup-header').click();
		cy.get('button.setup-header').click();
		cy.contains('.toast', 'Settings saved').should('be.visible');
	});

	it('survives a close and reopen with the stored prefs', () => {
		openSettings();
		openGroup('display');
		cy.get('#upcomingToggle').should('be.checked').uncheck({ force: true });

		cy.background().its('prefs').then(prefs => {
			cy.openPopup({ ...onboarded, state: liveState(), sync: { prefs } });
			openSettings();
			openGroup('display');
			cy.get('#upcomingToggle').should('not.be.checked');
		});
	});

	it('stops the opening animation from the next open onwards', () => {
		cy.get('.game-card-reveal-stage').should('exist');

		openSettings();
		openGroup('display');
		cy.get('#openRevealToggle').should('be.checked').uncheck({ force: true });

		cy.background().its('prefs').then(prefs => {
			cy.openPopup({ ...onboarded, state: liveState(), sync: { prefs } });
			cy.contains('.popup-section-title', 'Live Games').should('be.visible');
			cy.get('.game-card-reveal-stage').should('not.exist');
		});
	});

	it('groups games by league, then reorders leagues and reports the new order', () => {
		openSettings();
		openGroup('display');
		cy.get('.league-order-row').should('not.exist');
		cy.get('#groupByLeagueToggle').should('not.be.checked').check({ force: true });
		cy.background().its('prefs.groupByLeague').should('equal', true);

		cy.get('.league-order-row').first().find('.league-order-label').should('have.text', 'NBA');

		cy.get('#league-order-down-nba').click();

		cy.get('.league-order-row').first().find('.league-order-label').should('have.text', 'NFL');
		cy.background().its('prefs.enabledLeagues').should('deep.equal', ['nfl', 'nba']);
	});

	it('warns when every league is switched off', () => {
		openSettings();
		openGroup('leagues');
		cy.get('#league-nba').uncheck({ force: true });
		cy.get('#league-nfl').uncheck({ force: true });

		cy.contains('.setup-no-leagues-warn', /No leagues picked/).scrollIntoView().should('be.visible');
		cy.get('button.setup-header').click();
		cy.get('#settingsGroup-leagues').find('.settings-index-warn').should('exist');
	});

	it('keeps the last PowerScore signal from being switched off', () => {
		openSettings();
		openGroup('scoring');
		for (const signal of ['closeness', 'lateGame', 'momentum', 'leadChanges']) {
			cy.get(`#signal-${signal}`).uncheck({ force: true });
		}

		cy.get('#signal-comeback').should('be.disabled');
		cy.background().its('prefs.disabledSignals').should('have.length', 4);
	});

	it('finds a control through the settings search', () => {
		openSettings();
		cy.get('#settingsSearch').type('cooldown');

		cy.get('.settings-index-row').should('have.length', 1);
		cy.contains('.settings-index-row', 'Switching').click();
		cy.get('#cooldown-range').should('exist');
	});
});

const html = () => cy.document().its('documentElement');
const themeLabels: Record<string, string> = { dark: 'Dark', light: 'Light', system: 'Match my system' };
const chooseTheme = (value: string) => {
	cy.get('#themeSelect').click();
	cy.contains('.menu.show .menu-item', themeLabels[value]!).click();
};
const pickTheme = (value: string) => {
	openSettings();
	openGroup('display');
	chooseTheme(value);
};

describe('the theme setting', () => {
	const lightScheme = { matches: false, listeners: new Set<() => void>() };
	const flipScheme = (prefersLight: boolean) => {
		lightScheme.matches = prefersLight;
		lightScheme.listeners.forEach(listener => listener());
	};

	beforeEach(() => {
		lightScheme.matches = false;
		lightScheme.listeners.clear();
		cy.on('window:before:load', win => {
			const real = win.matchMedia.bind(win);
			cy.stub(win, 'matchMedia').callsFake((query: string) => (query === '(prefers-color-scheme: light)'
				? {
					get matches() { return lightScheme.matches; },
					addEventListener: (_type: string, listener: () => void) => lightScheme.listeners.add(listener),
					removeEventListener: (_type: string, listener: () => void) => lightScheme.listeners.delete(listener),
				}
				: real(query)));
		});
	});

	it('opens dark for somebody who has never touched it', () => {
		cy.openPopup({ ...onboarded, state: liveState() });
		html().should('have.attr', 'data-bs-theme', 'dark');
	});

	it('switches to light, saves it, and leaves a copy for the next open', () => {
		cy.openPopup({ ...onboarded, state: liveState() });
		pickTheme('light');

		html().should('have.attr', 'data-bs-theme', 'light');
		cy.background().should(background => expect(background.prefs?.theme).to.equal('light'));
		cy.window().then(win => expect(win.localStorage.getItem('arenaswap.theme')).to.equal('light'));
		cy.get('body').should('have.css', 'background-color', 'rgb(255, 255, 255)');
	});

	it('follows the system, including when it changes while the popup is open', () => {
		cy.openPopup({ ...onboarded, state: liveState() });
		pickTheme('system');
		html().should('have.attr', 'data-bs-theme', 'dark');

		cy.then(() => flipScheme(true));
		html().should('have.attr', 'data-bs-theme', 'light');

		cy.then(() => flipScheme(false));
		html().should('have.attr', 'data-bs-theme', 'dark');
	});

	it('opens a stored light theme without ever passing through dark', () => {
		const seen: (string | undefined)[] = [];
		cy.on('window:before:load', win => {
			win.localStorage.setItem('arenaswap.theme', 'light');
			new win.MutationObserver(() => seen.push(win.document.documentElement.dataset.bsTheme))
				.observe(win.document.documentElement, { attributes: true, attributeFilter: ['data-bs-theme'] });
		});
		cy.openPopup({ ...onboarded, sync: { prefs: onboardedPrefs({ theme: 'light' }) }, state: liveState() });

		cy.get('.game-card').should('have.length.greaterThan', 0);
		cy.then(() => expect(seen).to.not.be.empty.and.not.include('dark'));
	});

	it('keeps first-run dark even when a light copy is stored', () => {
		cy.on('window:before:load', win => win.localStorage.setItem('arenaswap.theme', 'light'));
		cy.openPopup({ state: liveState() });

		cy.get('.onb-logo-wrap img').should('have.attr', 'src', '/images/full_logo_white_on_transparent.svg');
		html().should('have.attr', 'data-bs-theme', 'dark');
	});

	it('takes the tour in light when the setting says so', () => {
		cy.openPopup({ ...onboarded, sync: { prefs: onboardedPrefs({ theme: 'light' }) }, state: liveState() });
		cy.get('button.popup-settings-button[aria-label="Tour"]').click();

		cy.get('.walkthrough-skip').should('be.visible');
		cy.get('.walkthrough-header-frame svg.arenaswap-logo').should('be.visible');
		cy.get('.popup-container').should('have.css', 'background-color', 'rgb(255, 255, 255)');
		html().should('have.attr', 'data-bs-theme', 'light');
	});

	it('stops listening to the system once a fixed theme is picked', () => {
		cy.openPopup({ ...onboarded, state: liveState() });
		pickTheme('system');
		chooseTheme('dark');

		cy.then(() => flipScheme(true));
		html().should('have.attr', 'data-bs-theme', 'dark');
	});
});

describe('profiles', () => {
	beforeEach(() => cy.openPopup({ ...onboarded, state: liveState() }));

	const newFreshProfile = (name: string) => {
		openSettings();
		openGroup('backup');
		cy.get('#profileNew').click();
		cy.get('#profileName').clear().type(name);
		cy.get('#profileFresh').click();
		cy.contains('Step 1 of 2').should('be.visible');
		cy.contains('Which sports do you watch?').should('be.visible');
	};

	it('starts a fresh profile at the league picker and lands on its games', () => {
		newFreshProfile('Weekend');
		cy.contains('button', 'Next').click();
		cy.contains('Step 2 of 2', { timeout: 15_000 }).should('be.visible');
		cy.contains('button', 'Done').click();

		cy.contains('.toast', 'Switched to Weekend.').should('be.visible');
		cy.contains('.popup-section-title', 'Live Games').should('be.visible');
		cy.background().should(background => {
			expect(background.prefs?.enabledLeagues).to.have.members(['nba', 'nfl', 'nhl', 'mlb']);
			expect(background.storage.sync.get('activeProfile')).to.have.property('name', 'Weekend');
		});
	});

	it('backs out of a fresh profile by deleting it and putting the old setup back', () => {
		newFreshProfile('Weekend');
		cy.contains('button', 'Back').click();
		openGroup('backup');
		cy.get('#profileSwitch-main').should('have.attr', 'aria-current', 'true');
		cy.contains('[id^="profileSwitch-"]', 'Weekend').should('not.exist');
		cy.background().its('prefs.enabledLeagues').should('deep.equal', onboardedPrefs().enabledLeagues);
	});
});
