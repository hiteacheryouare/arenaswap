import SetupView from '../../../entrypoints/popup/components/setupView';
import { createEmptyRivalries } from '@arenaswap/core';
import { keepCountTogether } from '../../../entrypoints/popup/components/leagueOffseasonLabel';
import { settingsEntries } from '../../../entrypoints/popup/components/settingsCatalog';
import type { UserPreferences } from '@arenaswap/core/types';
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

const defaultPrefs: UserPreferences = {
	sensitivity: 4,
	cooldownSeconds: 45,
	switchDelaySeconds: 0,
	contentAwareSwitching: true,
	enabled: true,
	enabledLeagues: ['nba', 'nfl'],
	favoriteTeamIds: [],
	favoriteTeamBonusPoints: 0,
	rivalTeamIds: [],
	teamPacks: [],
	showUpcomingGames: true,
	keepFinalGames: false,
	groupByLeague: true,
	finishedTabAction: 'keep',
	proTipsEnabled: true,
	notificationsEnabled: false,
	sinceYouLeft: false,
	bossDecoyUrl: '',
	standbyStreamEnabled: false,
	standbyStreamThreshold: 20,
	multiviewEnabled: false,
	multiviewThreshold: 55,
	multiviewGames: 'hot' as const,
	multiviewMaxBoxes: 4,
	bettingEnabled: false,
	temperatureUnit: 'F',
	romerUnlocked: false,
	openRevealEnabled: true,
	theme: 'dark',
	holidayDecorationsEnabled: true,
	holidaySnowEnabled: true,
	holidayLightsEnabled: true,
	holidayLeavesEnabled: true,
	holidayChristmasEnabled: true,
	holidayBuntingEnabled: true,
	holidayFireworksEnabled: true,
	holidayBowlsEnabled: true,
	postseasonBoostPoints: 0,
	rivalryBoostPoints: 0,
	upcomingGamesDays: 7,
	disabledSignals: [],
	scoringMode: 'classic',
	leagueModes: {},
	modeDisabledSignals: {},
	fantasyBlend: 60,
	fantasyScoring: {},
	collegeFilters: {},
};

const defaultProps = {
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
	registry: [],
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
	onToggleHolidayDecorations: () => {},
	onToggleHolidaySnow: () => {},
	onToggleHolidayLights: () => {},
	onToggleHolidayLeaves: () => {},
	onToggleHolidayChristmas: () => {},
	onToggleHolidayBunting: () => {},
	onToggleHolidayFireworks: () => {},
	onToggleHolidayBowls: () => {},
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

const openGroup = (id: string) => cy.get(`#settingsGroup-${id}`).click();

const leagueLabel = (id: string) => cy.get(`#league-${id}`).closest('.league-toggle-row').find('.league-toggle-label');

const measureOffseasonLine = (line: HTMLElement) => {
	const text = line.firstChild!;
	const at = (start: number, end: number) => {
		const range = document.createRange();
		range.setStart(text, start);
		range.setEnd(text, end);
		return range.getBoundingClientRect();
	};
	return { at, open: text.textContent!.indexOf('('), end: text.textContent!.length };
};

// Quirk: React tracks an input's last value on the element itself and swallows a change event whose value
// it thinks it already has, so the value goes in through the native setter the tracker patched.
const dragRangeTo = (selector: string, index: number) => cy.get(selector).then(([el]: JQuery<HTMLElement>) => {
	Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, String(index));
	el.dispatchEvent(new Event('input', { bubbles: true }));
});

describe('setupView index', () => {
	it('heads the page and gives the reader a way back out of it', () => {
		cy.mount(<SetupView {...defaultProps} onClose={cy.stub().as('onClose')} />);
		cy.contains('Settings').should('exist');
		cy.get('.setup-header').click();
		cy.get('@onClose').should('have.been.called');
	});

	it('warns when no leagues are selected, on the index row and on the page, and clears when some are', () => {
		cy.mount(<SetupView {...defaultProps} prefs={{ ...defaultPrefs, enabledLeagues: [] }} />);
		cy.get('#settingsGroup-leagues').find('.settings-index-warn').should('exist');
		openGroup('leagues');
		cy.contains(/no leagues/i).should('exist');
		cy.mount(<SetupView {...defaultProps} />);
		cy.get('#settingsGroup-leagues').find('.settings-index-warn').should('not.exist');
	});

});

describe('setupView navigation', () => {

	it('opens a page, moves focus there and back, never closes settings', () => {
		cy.mount(<SetupView {...defaultProps} onClose={cy.stub().as('onClose')} />);
		cy.contains('.settings-index-desc', en.setup.groupStandbyDesc).should('exist');
		openGroup('standby');
		cy.contains(en.setup.groupStandbyDesc).should('not.exist');
		cy.get('button.setup-header').click();
		cy.get('.settings-index-row').should('exist');
		openGroup('switching');
		cy.get('.settings-index-row').should('not.exist');
		cy.get('#sensitivity-range').should('exist');
		cy.focused().should('have.class', 'setup-header');
		cy.get('button.setup-header').click();
		cy.focused().should('have.id', 'settingsGroup-switching');
		cy.get('@onClose').should('not.have.been.called');
	});

});

const shown = () => cy.get('.popup-container');

describe('setupView page motion', () => {
	it('opens on the index in place, then slides each page in from the side it heads towards', () => {
		let forward = 1;
		cy.mount(<SetupView {...defaultProps} />);
		shown().should('not.have.class', 'popup-slide-in');
		openGroup('display');
		shown().should('have.class', 'popup-slide-in').and('not.have.class', 'is-returning');
		shown().then(([page]) => {
			// Quirk: a page sliding forward leaves the property unset and takes the stylesheet's positive fallback.
			const set = parseFloat(getComputedStyle(page!).getPropertyValue('--popup-slide-from'));
			forward = Number.isNaN(set) ? 1 : set;
			expect(forward).not.to.equal(0);
		});
		cy.get('button.setup-header').click();
		shown().should('have.class', 'is-returning').and('have.css', 'animation-name', 'popupViewSlideIn');
		shown().then(([page]) => {
			const back = parseFloat(getComputedStyle(page!).getPropertyValue('--popup-slide-from'));
			expect(Math.sign(back), 'returning slides in from the opposite side').to.equal(-Math.sign(forward));
		});
	});

	it('comes back from a college league picker towards its page, not the index', () => {
		cy.mount(<SetupView {...defaultProps} prefs={{ ...defaultPrefs, enabledLeagues: ['ncaab'] }} />);
		openGroup('leagues');
		cy.get('.college-league-open').first().click();
		shown().should('not.have.class', 'is-returning');
		cy.get('button.setup-header').click();
		cy.get('.league-toggle-row').should('exist');
		shown().should('have.class', 'is-returning');
	});
});

describe('setupView search', () => {
	it('lands on the setting a result names, and clears the query on the way back', () => {
		cy.mount(<SetupView {...defaultProps} />);
		cy.get('#settingsSearch').type('holiday');
		cy.contains('.settings-index-row', 'Holiday decorations').click();
		cy.focused().should('have.id', 'holidayDecorationsToggle');
		cy.get('button.setup-header').click();
		cy.get('#settingsSearch').should('have.value', '');
		cy.get('.settings-index-row').should('exist');
	});

	it('points every searchable setting at a control that exists on its page', () => {
		const everyModePrefs: UserPreferences = {
			...defaultPrefs,
			standbyStreamEnabled: true,
			showUpcomingGames: true,
			groupByLeague: true,
			enabledLeagues: ['nba', 'nfl', 'nhl'],
			scoringMode: 'custom',
			leagueModes: { nfl: 'fantasy', nhl: 'blowouts' },
		};
		const emptyArea = { get: (defaults: Record<string, unknown>) => Promise.resolve(defaults) };
		(window as unknown as Record<string, unknown>).browser = { storage: { sync: emptyArea, local: emptyArea } };
		settingsEntries.filter(entry => entry.controlId).forEach(entry => {
			cy.mount(<SetupView {...defaultProps} prefs={everyModePrefs} multiviewOn />);
			openGroup(entry.group);
			cy.get(`#${entry.controlId}`).should('exist');
		});
	});

	it('finds a setting by label, synonym and case, ignores group-description spill, shows an empty state', () => {
		cy.mount(<SetupView {...defaultProps} />);
		cy.get('#settingsSearch').type('cooldown');
		cy.contains('.settings-index-row', 'Switch cooldown').should('exist');
		cy.get('.settings-index-row').should('have.length.lessThan', 6);
		cy.get('#settingsSearch').clear().type('COOLDOWN');
		cy.contains('.settings-index-row', 'Switch cooldown').should('exist');
		cy.get('#settingsSearch').clear().type('celsius');
		cy.contains('.settings-index-row', 'Temperature unit').click();
		cy.get('#temperatureUnitToggle').should('exist');
		cy.get('button.setup-header').click();
		cy.get('#settingsSearch').type('intro');
		cy.contains('.settings-index-row', 'Opening animation').should('exist');
		cy.get('#settingsSearch').clear().type('boost');
		cy.contains('.settings-index-row', 'Favorite team boost').should('exist');
		cy.contains('.settings-index-row', 'Postseason boost').should('exist');
		cy.contains('.settings-index-row', 'Closeness').should('not.exist');
		cy.get('#settingsSearch').clear().type('franchise');
		cy.contains('.settings-index-row', 'Teams You Follow').should('exist');
		cy.get('#settingsSearch').clear().type('dark');
		cy.contains('.settings-index-row', 'Theme').should('exist');
		cy.get('#settingsSearch').clear().type('clutter');
		cy.contains('.settings-index-row', en.setup.finishedTabAction).should('exist');
		cy.get('#settingsSearch').clear().type('zzzznope');
		cy.get('.settings-index-row').should('not.exist');
		cy.get('.settings-search-empty').should('exist');
	});

	it('hides sub-settings from search until the feature they belong to is on', () => {
		const rows = [['days ahead', 'Days ahead'], ['standby below', 'Standby below'], ['exciting at', 'Exciting at']];
		cy.mount(<SetupView {...defaultProps} prefs={{ ...defaultPrefs, showUpcomingGames: false, standbyStreamEnabled: false }} />);
		rows.forEach(([query, label]) => {
			cy.get('#settingsSearch').clear().type(query);
			cy.contains('.settings-index-row', label).should('not.exist');
		});
		cy.mount(<SetupView {...defaultProps} prefs={{ ...defaultPrefs, showUpcomingGames: true, standbyStreamEnabled: true }} multiviewOn />);
		rows.forEach(([query, label]) => {
			cy.get('#settingsSearch').clear().type(query);
			cy.contains('.settings-index-row', label).should('exist');
		});
	});

	it('finds the college divisions under march madness and lands on the first college league', () => {
		cy.mount(<SetupView {...defaultProps} />);
		cy.get('#settingsSearch').type('march madness');
		cy.contains('.settings-index-row', 'College divisions and conferences').click();
		cy.focused().should('have.id', 'college-league-ncaab');
	});

});

describe('setupView switching group', () => {
	beforeEach(() => {
		cy.mount(<SetupView {...defaultProps} />);
		openGroup('switching');
	});

	it('keeps the sensitivity label clear of its value at 7 in German', () => {
		cy.viewport(320, 560);
		cy.mount(<SetupView {...defaultProps} prefs={{ ...defaultPrefs, sensitivity: 7 }} />);
		openGroup('switching');
		cy.document().then(doc => doc.fonts.load('600 10px "DM Sans"', 'Abc'));

		cy.get('label[for="sensitivity-range"]').parent().should(([group]: JQuery<HTMLElement>) => {
			const label = group!.querySelector('label')!;
			label.textContent = de.sensitivity.label;
			const value = group!.parentElement!.querySelector('.setting-value-label')!;
			const valueText = de.sensitivity.valueLabel.replace('{label}', 'Ludicrous').replace('{gap}', '5');
			value.textContent = valueText;
			expect(label.textContent, 'the German label is in place').to.equal(de.sensitivity.label);
			expect(value.textContent, 'the German value is in place').to.equal(valueText);
			expect(group!.getBoundingClientRect().right, 'label group ends before the value').to.be.at.most(value.getBoundingClientRect().left);
			expect(value.getBoundingClientRect().right, 'value stays inside the row').to.be.at.most(group!.parentElement!.getBoundingClientRect().right);
		});
	});
});

describe('setupView cooldown slider', () => {

	it('reaches Off at the bottom of the cooldown range and keeps every locale\'s Off on one line', () => {
		const onCooldownChange = cy.spy().as('onCooldownChange');
		cy.mount(<SetupView {...defaultProps} onCooldownChange={onCooldownChange} />);
		openGroup('switching');
		dragRangeTo('#cooldown-range', 0);
		cy.get('@onCooldownChange').should('have.been.calledWith', 0);

		cy.viewport(320, 560);
		cy.mount(<SetupView {...defaultProps} prefs={{ ...defaultPrefs, cooldownSeconds: 0 }} />);
		openGroup('switching');
		cy.get('#cooldown-range').closest('.form-range').parent().find('.setting-value-label').should('have.text', 'Off');
		cy.get('#cooldown-range').closest('.form-range').parent().should('not.contain.text', '0s');

		Object.entries(locales).forEach(([name, locale]) => {
			cy.get('#cooldown-range').closest('.form-range').parent().find('.setting-value-label').should(([el]: JQuery<HTMLElement>) => {
				el.textContent = locale.cooldown.off;
				const row = el.parentElement!;
				expect(el.getBoundingClientRect().height, `off label stays one line in ${name}`).to.be.at.most(22);
				expect(row.getBoundingClientRect().height, `label and value share a line in ${name}`).to.be.at.most(28);
			});
		});
	});
});

describe('setupView display group', () => {
	it('switches and sliders show the stored prefs, and each fires its own handler', () => {
		const spies = {
			onToggleContentAwareSwitching: cy.spy().as('contentAware'),
			onToggleSinceYouLeft: cy.spy().as('sinceYouLeft'),
			onToggleKeepFinalGames: cy.spy().as('keepFinal'),
			onToggleOpenReveal: cy.spy().as('openReveal'),
			onToggleGroupByLeague: cy.spy().as('groupByLeague'),
			onUpcomingGamesDaysChange: cy.spy().as('upcomingDays'),
		};
		cy.mount(<SetupView {...defaultProps} {...spies} prefs={{ ...defaultPrefs, upcomingGamesDays: 10 }} />);
		openGroup('switching');
		cy.get('#contentAwareSwitchingToggle').should('be.checked').click();
		cy.get('@contentAware').should('have.been.calledOnce');
		cy.get('#sinceYouLeftToggle').should('not.be.checked').click();
		cy.get('@sinceYouLeft').should('have.been.calledOnce');
		cy.get('#demoToggle').should('exist').and('not.be.checked');
		cy.get('button.setup-header').click();
		openGroup('display');
		cy.get('#upcomingToggle').should('be.checked');
		cy.get('#upcomingDaysSlider').should('have.value', '10');
		cy.get('#upcomingDaysSlider').then($el => {
			const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!;
			setter.call($el[0], 3);
			$el[0].dispatchEvent(new Event('input', { bubbles: true }));
		});
		cy.get('@upcomingDays').should('have.been.called');
		cy.get('#keepFinalToggle').should('exist').and('not.be.checked').click();
		cy.get('@keepFinal').should('have.been.calledOnce');
		cy.get('#openRevealToggle').should('be.checked').click();
		cy.get('@openReveal').should('have.been.calledOnce');
		cy.get('#groupByLeagueToggle').should('be.checked').click();
		cy.get('@groupByLeague').should('have.been.calledOnce');

		cy.mount(<SetupView {...defaultProps} demoMode prefs={{ ...defaultPrefs, showUpcomingGames: false, keepFinalGames: true, openRevealEnabled: false, groupByLeague: false }} />);
		openGroup('display');
		cy.get('#upcomingToggle').should('not.be.checked');
		cy.get('#upcomingDaysSlider').should('not.exist');
		cy.get('#keepFinalToggle').should('be.checked');
		cy.get('#openRevealToggle').should('not.be.checked');
		cy.get('#groupByLeagueToggle').should('not.be.checked');
		cy.get('button.setup-header').click();
		openGroup('switching');
		cy.get('#demoToggle').should('be.checked');
	});

	it('keeps the Keep-finished and Opening-animation labels beside their switches on one line in every locale', () => {
		cy.mount(<SetupView {...defaultProps} />);
		openGroup('display');
		for (const [toggle, key] of [['keepFinalToggle', 'keepFinalGames'], ['openRevealToggle', 'openReveal']] as const) {
			cy.get(`label[for="${toggle}"]`).then(([label]: JQuery<HTMLElement>) => {
				const oneLine = label.getBoundingClientRect().height;
				for (const [name, locale] of Object.entries(locales)) {
					label.textContent = (locale.setup as unknown as Record<string, string>)[key]!;
					expect(label.getBoundingClientRect().height, `${name} keeps the ${key} label on one line`)
						.to.be.at.most(oneLine + 1);
				}
			});
		}
	});

	it('names each temperature unit: F, C and Rømer', () => {
		cy.mount(<SetupView {...defaultProps} />);
		openGroup('display');
		cy.get('#temperatureUnitToggle').should('contain', '°F');
		cy.mount(<SetupView {...defaultProps} prefs={{ ...defaultPrefs, temperatureUnit: 'C' }} />);
		openGroup('display');
		cy.get('#temperatureUnitToggle').should('contain', '°C');
		cy.mount(<SetupView {...defaultProps} prefs={{ ...defaultPrefs, temperatureUnit: 'Ro', romerUnlocked: true }} />);
		openGroup('display');
		cy.get('#temperatureUnitToggle').should('contain', '°Rø');
	});

});

const clickToggle = (times: number) => {
	for (let i = 0; i < times; i += 1) cy.get('#temperatureUnitToggle').click();
};

describe('setupView Rømer unlock', () => {

	it('unlocks Rømer on exactly the seventh click and says nothing about it', () => {
		const onUnlock = cy.spy().as('onUnlock');
		const onCycle = cy.spy().as('onCycle');
		cy.mount(<SetupView {...defaultProps} onUnlockRomer={onUnlock} onToggleTemperatureUnit={onCycle} />);
		cy.get('#settingsSearch').type('romer');
		cy.get('.settings-index-row').should('not.exist');
		cy.get('.settings-search-empty').should('exist');
		cy.get('#settingsSearch').clear();
		openGroup('display');
		clickToggle(6);
		cy.get('@onUnlock').should('not.have.been.called');
		cy.get('#temperatureUnitToggle').should('not.have.class', 'romer-revealing');
		clickToggle(1);
		cy.get('@onUnlock').should('have.been.calledOnce');
		cy.get('#temperatureUnitToggle').should('have.class', 'romer-revealing');
		cy.get('.game-detail-shell, .popup-container').should('not.contain', 'Rømer');
		cy.get('@onCycle').should('have.callCount', 7);
	});

	it('stops counting clicks once Rømer is already unlocked', () => {
		const onUnlock = cy.spy().as('onUnlock');
		cy.mount(<SetupView {...defaultProps} prefs={{ ...defaultPrefs, romerUnlocked: true }} onUnlockRomer={onUnlock} />);
		openGroup('display');
		clickToggle(9);
		cy.get('@onUnlock').should('not.have.been.called');
	});

});

describe('setupView demo mode', () => {

});

const fits = () => cy.get('.popup-container').should($container => {
	expect($container[0].scrollHeight).to.be.at.most($container[0].clientHeight);
	expect($container[0].scrollWidth).to.be.at.most($container[0].clientWidth);
});

describe('setupView multiview', () => {
	it('leaves Multiview out of a build that does not have it, search included', () => {
		cy.mount(<SetupView {...defaultProps} multiviewAvailable={false} />);
		cy.get('#settingsGroup-multiview').should('not.exist');
		cy.get('#settingsSearch').type('multiview');
		cy.get('.settings-search-empty').should('exist');
	});

	it('only shows its controls while Multiview is on', () => {
		cy.mount(<SetupView {...defaultProps} />);
		openGroup('multiview');
		cy.get('#multiviewToggle').should('exist');
		cy.get('#multiviewThresholdSlider').should('not.exist');
		cy.mount(<SetupView {...defaultProps} multiviewOn />);
		openGroup('multiview');
		cy.get('#multiviewThresholdSlider').should('have.value', '55');
		cy.get('#multiviewMaxBoxesSlider').should('have.attr', 'min', '2').and('have.attr', 'max', '8');
		cy.get('#multiviewGamesSelect').should('exist');
	});

	it('hands back the games choice, the threshold and the box cap', () => {
		const onMultiviewGamesChange = cy.stub().as('games');
		const onMultiviewMaxBoxesChange = cy.stub().as('boxes');
		cy.mount(<SetupView {...defaultProps} multiviewOn onMultiviewGamesChange={onMultiviewGamesChange} onMultiviewMaxBoxesChange={onMultiviewMaxBoxesChange} />);
		openGroup('multiview');
		cy.get('#multiviewGamesSelect').choose('All my games');
		cy.get('@games').should('have.been.calledWith', 'all');
		cy.get('#multiviewMaxBoxesSlider').then($input => {
			const input = $input[0] as HTMLInputElement;
			Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '6');
			input.dispatchEvent(new Event('input', { bubbles: true }));
		});
		cy.get('@boxes').should('have.been.calledWith', 6);
	});

	it('asks to turn on from the toggle once the guide has been seen', () => {
		const onToggleMultiview = cy.stub().as('toggle');
		cy.mount(<SetupView {...defaultProps} onToggleMultiview={onToggleMultiview} />);
		openGroup('multiview');
		cy.get('#multiviewToggle').click({ force: true });
		cy.get('@toggle').should('have.been.calledOnce');
	});

	it('walks the first-run guide: asks only from Allow, and fits both steps', () => {
		const onToggleMultiview = cy.stub().as('toggle');
		const onMultiviewOnboardingDone = cy.stub().as('done');
		cy.mount(<SetupView {...defaultProps} multiviewOnboardingDone={false} onToggleMultiview={onToggleMultiview} onMultiviewOnboardingDone={onMultiviewOnboardingDone} />);
		openGroup('multiview');
		cy.get('#multiviewToggle').click({ force: true });
		cy.get('@toggle').should('not.have.been.called');
		cy.contains('[data-step-title]', 'Multiview');
		cy.document().then(doc => doc.fonts.ready);
		fits();
		cy.contains('button', 'Next').click();
		cy.contains('[data-step-title]', 'Your Browser Will Ask First');
		fits();
		cy.contains('Read and change all your data on all websites');
		cy.get('#multiviewGuideAllow').click();
		cy.get('@toggle').should('have.been.calledOnce');
		cy.get('@done').should('have.been.calledOnce');
		cy.get('#multiviewToggle').should('exist');
	});

	it('leaves Multiview off when the guide is turned down', () => {
		const onToggleMultiview = cy.stub().as('toggle');
		cy.mount(<SetupView {...defaultProps} multiviewOnboardingDone={false} onToggleMultiview={onToggleMultiview} />);
		openGroup('multiview');
		cy.get('#multiviewToggle').click({ force: true });
		cy.contains('button', 'Next').click();
		cy.contains('button', 'Not Now').click();
		cy.get('@toggle').should('not.have.been.called');
		cy.get('#multiviewToggle').should('not.be.checked');
	});

});

describe('setupView standby stream', () => {
	it('shows the standby threshold only while standby is on', () => {
		cy.mount(<SetupView {...defaultProps} />);
		openGroup('standby');
		cy.get('#standbyThresholdSlider').should('not.exist');
		cy.mount(<SetupView {...defaultProps} prefs={{ ...defaultPrefs, standbyStreamEnabled: true }} />);
		openGroup('standby');
		cy.get('#standbyThresholdSlider').should('exist');
	});

	it('offers open tabs, disables ones holding a game, hands the chosen one back', () => {
		cy.mount(
			<SetupView
				{...defaultProps}
				prefs={{ ...defaultPrefs, standbyStreamEnabled: true }}
				openTabs={[{ id: 101, title: 'Red Zone' }, { id: 102, title: 'Gamecast' }]}
				registry={[{ tabId: 102, gameId: 'g1' }]}
				formatTabLabel={(tab: { title?: string }) => tab.title ?? ''}
				onSetStandbyTab={cy.stub().as('onSetStandbyTab')}
			/>,
		);
		openGroup('standby');

		cy.get('#standbyTabSelect').click();
		cy.contains('.menu-item', 'Gamecast').should('have.class', 'disabled').and('be.disabled').and('contain.text', 'has a game');
		cy.contains('.menu-item', 'Red Zone').should('not.have.class', 'disabled').and('not.contain.text', 'has a game').click();
		cy.get('@onSetStandbyTab').should('have.been.calledWith', 101);
	});

	it('shows the standby tab by title from another window, and the placeholder once it closed', () => {
		cy.mount(
			<SetupView
				{...defaultProps}
				prefs={{ ...defaultPrefs, standbyStreamEnabled: true }}
				openTabs={[{ id: 101, title: 'Red Zone' }]}
				standbyStreamTabId={205}
				standbyTabElsewhere={{ id: 205, title: 'Game Pass' } as any}
				formatTabLabel={(tab: { title?: string }) => tab.title ?? ''}
			/>,
		);
		openGroup('standby');
		cy.get('#standbyTabSelect').should('contain.text', 'Game Pass').and('not.contain.text', 'Select a tab');

		cy.mount(
			<SetupView
				{...defaultProps}
				prefs={{ ...defaultPrefs, standbyStreamEnabled: true }}
				openTabs={[{ id: 101, title: 'Red Zone' }]}
				standbyStreamTabId={205}
				formatTabLabel={(tab: { title?: string }) => tab.title ?? ''}
			/>,
		);
		openGroup('standby');
		cy.get('#standbyTabSelect').should('contain.text', 'Select a tab');
	});

	it('shows the standby guide once, and never again to someone who has read it', () => {
		cy.mount(<SetupView
			{...defaultProps}
			standbyOnboardingDone={false}
			prefs={{ ...defaultPrefs, standbyStreamEnabled: false }}
		/>);
		openGroup('standby');
		cy.contains('Something to watch when no game is exciting.').should('not.exist');

		cy.get('#standbyStreamToggle').check({ force: true });

		cy.contains('Something to watch when no game is exciting.').should('be.visible');
		cy.get('.flow-stepper .stepper-item.is-current').should('be.visible');
		cy.contains('Step 1 of 2').should('exist');

		cy.mount(<SetupView
			{...defaultProps}
			standbyOnboardingDone={true}
			prefs={{ ...defaultPrefs, standbyStreamEnabled: false }}
		/>);
		openGroup('standby');
		cy.get('#standbyStreamToggle').check({ force: true });
		cy.contains('Something to watch when no game is exciting.').should('not.exist');
	});

});

describe('setupView scoring group', () => {

	it('shows signal switches on and hands back the one switched off', () => {
		const spy = cy.spy().as('onToggleSignal');
		cy.mount(<SetupView {...defaultProps} onToggleSignal={spy} />);
		openGroup('scoring');
		cy.get('#signal-closeness').should('be.checked');
		cy.get('#signal-momentum').should('exist');
		cy.get('#signal-comeback').should('exist');
		cy.get('#signal-momentum').uncheck({ force: true });
		cy.get('@onToggleSignal').should('have.been.calledWith', 'momentum');
	});

	it('locks the last enabled signal', () => {
		cy.mount(<SetupView
			{...defaultProps}
			prefs={{ ...defaultPrefs, disabledSignals: ['lateGame', 'momentum', 'leadChanges', 'comeback'] }}
		/>);
		openGroup('scoring');
		cy.get('#signal-closeness').should('be.disabled');
	});

});

const middle = (rect: DOMRect) => rect.top + rect.height / 2;

const customPrefs: UserPreferences = {
	...defaultPrefs,
	enabledLeagues: ['nba', 'nfl', 'epl'],
	scoringMode: 'custom',
	leagueModes: { nba: 'blowouts', nfl: 'fantasy' },
};

const expectNoSideways = () => cy.get('.popup-container').should(([el]: JQuery<HTMLElement>) => {
	expect(el.scrollWidth, 'nothing pokes out sideways').to.be.at.most(el.clientWidth);
});

describe('setupView scoring mode', () => {
	beforeEach(() => cy.viewport(320, 560));

	it('opens on Classic, offers all four modes, reports the pick', () => {
		const spy = cy.spy().as('onScoringModeChange');
		cy.mount(<SetupView {...defaultProps} onScoringModeChange={spy} />);
		openGroup('scoring');
		cy.get('#scoringModeSelect').should('contain.text', 'Classic');
		cy.get('#scoringModeSelect').click();
		cy.get('.menu.show .menu-item').should('have.length', 4).first().should('contain.text', 'Classic');
		cy.contains('.menu.show .menu-item', 'Blowouts').click();
		cy.get('@onScoringModeChange').should('have.been.calledOnceWith', 'blowouts');
	});

	it('shows Blowouts with Classic\'s switches and hands a Blowouts switch back with its mode', () => {
		const spy = cy.spy().as('onToggleModeSignal');
		cy.mount(<SetupView {...defaultProps} prefs={{ ...defaultPrefs, scoringMode: 'blowouts' }} onToggleModeSignal={spy} />);
		openGroup('scoring');
		cy.get('#signal-closeness').should('be.checked');
		['blowoutMargin', 'sustained', 'timing', 'pileOn'].forEach(id => cy.get(`#signal-blowouts-${id}`).should('be.checked'));
		cy.get('.mode-signals-heading').should('have.length', 2);
		cy.get('#fantasyBlendSlider').should('not.exist');
		cy.get('#signal-blowouts-pileOn').uncheck({ force: true });
		cy.get('@onToggleModeSignal').should('have.been.calledOnceWith', 'blowouts', 'pileOn');
	});

	it('locks a mode\'s last signal and says why, without touching another mode\'s', () => {
		cy.mount(<SetupView {...defaultProps} prefs={{ ...customPrefs, modeDisabledSignals: { fantasy: ['situation', 'production'] } }} />);
		openGroup('scoring');
		cy.get('#signal-fantasy-exposure').should('be.disabled').and('have.attr', 'aria-describedby', 'signalLastActiveNote-fantasy');
		cy.get('#signalLastActiveNote-fantasy').should('exist');
		cy.get('#signal-blowouts-pileOn').should('not.be.disabled');
		cy.get('#signalLastActiveNote').should('not.exist');
	});

	it('Custom: heads each mode, gives each league its own picker, refuses Fantasy with no players', () => {
		const spy = cy.spy().as('onLeagueModeChange');
		cy.mount(<SetupView {...defaultProps} prefs={customPrefs} onLeagueModeChange={spy} />);
		openGroup('scoring');
		cy.get('.mode-signals-heading').should('have.length', 3);
		cy.get('#signal-closeness').should('exist');
		cy.get('#signal-fantasy-situation').should('exist');
		cy.get('.league-mode-row .league-order-label').then($labels => {
			expect([...$labels].map(label => label.textContent)).to.deep.equal(['NBA', 'NFL', 'English Premier League']);
		});
		cy.get('#leagueMode-nba').should('contain.text', 'Blowouts');
		cy.get('#leagueMode-nfl').should('contain.text', 'Fantasy');
		cy.get('#leagueMode-epl').should('contain.text', 'Classic');
		cy.contains(en.setup.modeFantasyLeagues).should('not.exist');
		cy.get('#scoringModeSelectLabel').parent().find('.setting-tooltip-btn').focus();
		cy.get('.tooltip').should('contain.text', en.setup.modeFantasyLeagues);
		cy.get('#leagueMode-epl').click();
		cy.contains('.menu.show .menu-item', 'Fantasy').should('be.disabled');
		cy.contains('.menu.show .menu-item', 'Blowouts').click();
		cy.get('@onLeagueModeChange').should('have.been.calledOnceWith', 'epl', 'blowouts');
	});

	it('lines each league\'s mark, name and picker up on one row, inside the popup', () => {
		cy.mount(<SetupView {...defaultProps} prefs={customPrefs} />);
		openGroup('scoring');
		cy.get('.league-mode-row').each(([row]: JQuery<HTMLElement>) => {
			const logo = row.querySelector('.league-toggle-logo')!.getBoundingClientRect();
			const label = row.querySelector('.league-order-label')!.getBoundingClientRect();
			const picker = row.querySelector('.form-control-caret')!.getBoundingClientRect();
			const box = row.getBoundingClientRect();
			expect(Math.abs(middle(logo) - middle(picker)), 'mark and picker share a centre line').to.be.at.most(1.5);
			expect(Math.abs(middle(label) - middle(picker)), 'name and picker share a centre line').to.be.at.most(1.5);
			expect(label.right, 'name stops before the picker').to.be.at.most(picker.left);
			expect(picker.right, 'picker stays inside its tile').to.be.at.most(box.right);
		});
		cy.get('#leagueMode-nba').should(([picker]: JQuery<HTMLElement>) => {
			expect(picker.scrollWidth, 'the longest mode name fits its picker').to.be.at.most(picker.clientWidth);
		});
		expectNoSideways();
	});

	it('shows Fantasy\'s blend and pages only while Fantasy is in use', () => {
		const spy = cy.spy().as('onFantasyBlendChange');
		cy.mount(<SetupView {...defaultProps} prefs={{ ...defaultPrefs, scoringMode: 'fantasy' }} onFantasyBlendChange={spy} fantasyRoster={[]} />);
		openGroup('scoring');
		cy.get('#fantasyBlendSlider').should('have.value', '60');
		cy.contains('.setting-value-label', '60%').should('exist');
		dragRangeTo('#fantasyBlendSlider', 80);
		cy.get('@onFantasyBlendChange').should('have.been.calledWith', 80);
		cy.get('#fantasyRosterOpen').should('contain.text', en.setup.fantasyRosterEmpty);
		cy.get('#fantasyRulesOpen').should('contain.text', en.setup.fantasyRulesDefault);
		expectNoSideways();
	});

	it('keeps the blend\'s name, its info button and its value on one line', () => {
		cy.mount(<SetupView {...defaultProps} prefs={{ ...defaultPrefs, scoringMode: 'fantasy', fantasyBlend: 100 }} />);
		openGroup('scoring');
		cy.get('label[for="fantasyBlendSlider"]').should(([label]: JQuery<HTMLElement>) => {
			const row = label.closest('.justify-content-between')!;
			const value = row.querySelector('.setting-value-label')!.getBoundingClientRect();
			const name = label.getBoundingClientRect();
			expect(name.height, 'the name stays on one line').to.be.at.most(parseFloat(getComputedStyle(label).lineHeight) + 1);
			expect(name.right, 'the name stops before the value').to.be.lessThan(value.left);
		});
	});

	it('counts the roster and the changed rules on the rows that open them', () => {
		const roster = [
			{ league: 'nba' as const, athleteId: '1', name: 'A', teamId: '1', position: 'player' as const },
			{ league: 'nfl' as const, athleteId: '2', name: 'B', teamId: '2', position: 'QB' as const },
		];
		cy.mount(<SetupView {...defaultProps} prefs={{ ...defaultPrefs, scoringMode: 'fantasy', fantasyScoring: { football: { receptions: 0.5 } } }} fantasyRoster={roster} />);
		openGroup('scoring');
		cy.get('#fantasyRosterOpen').should('contain.text', '2 players');
		cy.get('#fantasyRulesOpen').should('contain.text', '1 rule changed');
	});

	it('opens the scoring rules on the first league\'s sport and the roster page, and comes back to each row', () => {
		cy.window().then(win => {
			cy.stub(win, 'fetch').resolves({ ok: true, json: () => Promise.resolve({ sports: [{ leagues: [{ teams: [] }] }] }) } as unknown as Response);
		});
		cy.mount(<SetupView {...defaultProps} prefs={{ ...defaultPrefs, scoringMode: 'fantasy', enabledLeagues: ['nhl', 'nba'] }} />);
		openGroup('scoring');
		cy.get('#fantasyRulesOpen').click();
		cy.get('#fantasySportSelect').should('contain.text', 'Hockey');
		cy.get('#fantasyRule-hockey-goals').should('have.value', '3');
		cy.get('button.setup-header').should('contain.text', en.setup.fantasyRules).click();
		cy.focused().should('have.id', 'fantasyRulesOpen');
		cy.get('#fantasyRosterOpen').click();
		cy.get('#fantasyPlayerSearch').should('exist');
		cy.contains(en.fantasy.rosterEmpty).should('exist');
		cy.get('button.setup-header').click();
		cy.focused().should('have.id', 'fantasyRosterOpen');
	});

	it('finds the mode picker by its words, and offers a mode\'s controls only while in use', () => {
		cy.mount(<SetupView {...defaultProps} />);
		['blowouts', 'mode'].forEach(word => {
			cy.get('#settingsSearch').clear().type(word);
			cy.contains('.settings-index-row', en.setup.scoringMode).should('exist');
		});
		cy.contains('.settings-index-row', en.setup.scoringMode).click();
		cy.focused().should('have.id', 'scoringModeSelect');

		cy.mount(<SetupView {...defaultProps} />);
		cy.get('#settingsSearch').type('roster');
		cy.contains('.settings-index-row', en.setup.fantasyRoster).should('not.exist');

		cy.mount(<SetupView {...defaultProps} prefs={{ ...defaultPrefs, scoringMode: 'fantasy' }} />);
		cy.get('#settingsSearch').type('roster');
		cy.contains('.settings-index-row', en.setup.fantasyRoster).click();
		cy.focused().should('have.id', 'fantasyRosterOpen');
	});

});

const stubTeamsFetch = (entries: [string, string][] = [['1', 'Atlanta Hawks']]) => cy.window().then(win => {
	cy.stub(win, 'fetch').resolves({
		ok: true,
		json: () => Promise.resolve({
			sports: [{ leagues: [{ teams: entries.map(([id, displayName]) => ({ team: { id, displayName, abbreviation: 'ABC' } })) }] }],
		}),
	} as unknown as Response);
});

describe('setupView favorites group', () => {

	it('keeps the search box in view once the list is scrolled', () => {
		stubTeamsFetch(Array.from({ length: 60 }, (_, i) => [String(i), `Team ${i}`]));
		cy.viewport(320, 560);
		cy.mount(<SetupView {...defaultProps} />);
		openGroup('favorites');
		cy.contains('Team 59').should('exist');

		cy.get('.popup-container .overflow-auto').scrollTo('bottom');
		cy.get('.popup-container .overflow-auto').should(([el]: JQuery<HTMLElement>) => {
			expect(el.scrollTop, 'the list itself scrolled').to.be.greaterThan(0);
		});
		cy.get('input[type=search]').should(([el]: JQuery<HTMLElement>) => {
			const box = el.getBoundingClientRect();
			expect(box.top, 'search box did not scroll off the top').to.be.at.least(0);
			expect(box.bottom, 'search box is still on screen').to.be.at.most(560);
		});
	});

	it('keeps every locale\'s group name on one line in the index', () => {
		cy.viewport(320, 560);
		cy.mount(<SetupView {...defaultProps} />);

		Object.entries(locales).forEach(([name, locale]) => {
			cy.get('#settingsGroup-favorites .settings-index-name').should(([el]: JQuery<HTMLElement>) => {
				el.textContent = locale.setup.groupFavorites;
				expect(el.getBoundingClientRect().height, `group name stays one line in ${name}`).to.be.at.most(22);
			});
		});
	});

	const daysAgo = (days: number) => Date.now() - days * 24 * 60 * 60 * 1000;
	const hawksAtCeltics = (gameId: string, days: number) => [
		{ team: 'nba:1', gameId, sport: 'basketball' as const, at: daysAgo(days) },
		{ team: 'nba:2', gameId, sport: 'basketball' as const, at: daysAgo(days) },
	];
	const threeNights = { watches: [...hawksAtCeltics('g1', 9), ...hawksAtCeltics('g2', 5), ...hawksAtCeltics('g3', 1)], passed: {} };
	const hawksAndCeltics: [string, string][] = [['1', 'Atlanta Hawks'], ['2', 'Boston Celtics']];

	it('suggests the teams a fan keeps watching, follows the ones left checked and passes on the rest', () => {
		stubTeamsFetch(hawksAndCeltics);
		cy.viewport(320, 560);
		cy.mount(<SetupView
			{...defaultProps}
			watchedTeams={threeNights}
			onToggleFavoriteTeam={cy.stub().as('follow')}
			onPassTeams={cy.stub().as('pass')}
		/>);
		openGroup('favorites');
		cy.get('[data-testid=watched-teams-banner]').should('contain.text', en.watchedTeams.bannerTitle).and('contain.text', en.watchedTeams.bannerCopy.n.replace('$1', '2'));
		cy.contains('[data-testid=watched-teams-banner] button', en.watchedTeams.bannerAction).click();

		cy.contains('.setup-header', en.watchedTeams.header).should('exist');
		cy.get('.suggest-row').should('have.length', 2).find('input:checked').should('have.length', 2);
		cy.contains('.suggest-row', 'Boston Celtics').click();
		cy.contains('button', en.watchedTeams.follow['1']).click();

		cy.get('@follow').should('have.been.calledOnceWith', 'nba', '1');
		cy.get('@pass').should('have.been.calledOnceWith', ['nba:2']);
		cy.get('[role=tab]').should('exist');
	});

	it('says when the suggested teams did not load, and lists them on Retry', () => {
		cy.window().then(win => cy.stub(win, 'fetch').rejects(new Error('offline')));
		cy.mount(<SetupView {...defaultProps} watchedTeams={threeNights} />);
		openGroup('favorites');
		cy.contains('[data-testid=watched-teams-banner] button', en.watchedTeams.bannerAction).click();
		cy.contains(en.teamPicker.loadError).should('exist');
		cy.get('.suggest-row').should('not.exist');

		cy.window().then(win => (win.fetch as unknown as sinon.SinonStub).restore());
		stubTeamsFetch(hawksAndCeltics);
		cy.contains('button', en.teamPicker.retry).click();
		cy.get('.suggest-row').should('have.length', 2);
	});

	it('leaves the Rivals tab alone, and closing the banner passes on every team in it', () => {
		stubTeamsFetch(hawksAndCeltics);
		cy.mount(<SetupView {...defaultProps} watchedTeams={threeNights} onPassTeams={cy.stub().as('pass')} />);
		openGroup('favorites');
		cy.contains('[role=tab]', en.teamPicker.rivalsTab).click();
		cy.get('[data-testid=watched-teams-banner]').should('not.exist');
		cy.contains('[role=tab]', en.teamPicker.favoritesTab).click();
		cy.get('[data-testid=watched-teams-banner] .btn-close').click();
		cy.get('@pass').should('have.been.calledOnce').its('firstCall.args.0').should('have.members', ['nba:1', 'nba:2']);
	});

	it('shows nothing for teams already followed or watched only twice', () => {
		stubTeamsFetch(hawksAndCeltics);
		const twoNights = { watches: [...hawksAtCeltics('g1', 9), ...hawksAtCeltics('g2', 5)], passed: {} };
		cy.mount(<SetupView {...defaultProps} watchedTeams={twoNights} />);
		openGroup('favorites');
		cy.contains('Atlanta Hawks').should('exist');
		cy.get('[data-testid=watched-teams-banner]').should('not.exist');
		cy.mount(<SetupView {...defaultProps} watchedTeams={threeNights} prefs={{ ...defaultPrefs, favoriteTeamIds: ['nba:1', 'nba:2'] }} />);
		openGroup('favorites');
		cy.contains('Atlanta Hawks').should('exist');
		cy.get('[data-testid=watched-teams-banner]').should('not.exist');
	});

	it('keeps the banner action and the follow button on one line in every locale', () => {
		stubTeamsFetch(hawksAndCeltics);
		cy.viewport(320, 560);
		cy.mount(<SetupView {...defaultProps} watchedTeams={threeNights} />);
		openGroup('favorites');
		cy.get('[data-testid=watched-teams-banner] .popup-notice-action').then(([action]: JQuery<HTMLElement>) => {
			const lineHeight = action.getBoundingClientRect().height;
			Object.entries(locales).forEach(([name, locale]) => {
				action.firstChild!.textContent = locale.watchedTeams.bannerAction;
				expect(action.getBoundingClientRect().height, `banner action stays one line in ${name}`).to.be.at.most(lineHeight + 1);
			});
		});
		cy.get('[data-testid=watched-teams-banner] .popup-notice-action').click();
		cy.contains('button', en.watchedTeams.follow.n.replace('$1', '2')).then(([button]: JQuery<HTMLElement>) => {
			const oneLine = button.getBoundingClientRect().height;
			Object.entries(locales).forEach(([name, locale]) => {
				button.textContent = locale.watchedTeams.follow.n.replace('$1', '12');
				expect(button.getBoundingClientRect().height, `follow button stays one line in ${name}`).to.be.at.most(oneLine + 1);
			});
		});
	});

});

describe('setupView leagues group', () => {
	beforeEach(() => {
		(window as unknown as Record<string, unknown>).browser = { i18n: { getUILanguage: () => 'en-US' } };
	});

	it('keeps every locale\'s select-all and clear labels on one line beside the sport name', () => {
		cy.viewport(320, 560);
		cy.mount(<SetupView {...defaultProps} />);
		openGroup('leagues');

		Object.entries(locales).forEach(([name, locale]) => {
			[locale.setup.selectAll, locale.setup.selectNone].forEach(label => {
				cy.get('.league-toggle-group').first().find('button').should(([button]: JQuery<HTMLElement>) => {
					button.textContent = label;
					const row = button.parentElement!;
					const heading = row.firstElementChild!.getBoundingClientRect();
					expect(button.getBoundingClientRect().height, `"${label}" stays one line in ${name}`).to.be.at.most(24);
					expect(button.getBoundingClientRect().left, `"${label}" clears the sport name in ${name}`).to.be.greaterThan(heading.right);
				});
			});
		});
	});

	it('shows the display order list for each league, reorders, and hides it for one league or a shared list', () => {
		const onReorderLeague = cy.spy().as('onReorderLeague');
		cy.mount(<SetupView {...defaultProps} onReorderLeague={onReorderLeague} />);
		openGroup('display');
		cy.contains(/display order/i).should('exist');
		cy.get('.league-order-row').should('have.length', 2);
		cy.get('#league-order-down-nba').click();
		cy.get('@onReorderLeague').should('have.been.calledWith', 0, 1);

		cy.mount(<SetupView {...defaultProps} prefs={{ ...defaultPrefs, enabledLeagues: ['nba'] }} />);
		openGroup('display');
		cy.contains(/display order/i).should('not.exist');
		cy.get('.league-order-row').should('not.exist');

		cy.mount(<SetupView {...defaultProps} prefs={{ ...defaultPrefs, groupByLeague: false }} />);
		openGroup('display');
		cy.get('#groupByLeagueToggle').should('not.be.checked');
		cy.contains(/display order/i).should('not.exist');
		cy.get('.league-order-row').should('not.exist');
	});

	it('marks the leagues between seasons, with the date they come back when it is known', () => {
		const dayMs = 24 * 60 * 60 * 1000;
		const today = new Date();
		const tipOff = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate() + 30, 7);
		const tipOffLabel = new Date(tipOff).toLocaleDateString([], { month: 'short', day: 'numeric', timeZone: 'UTC' });
		const leagueSchedules = {
			nba: { startsAt: Date.now() - 10 * dayMs, endsAt: Date.now() + 100 * dayMs },
			ncaab: { startsAt: tipOff, endsAt: tipOff + 120 * dayMs },
			cbase: {},
		};
		cy.mount(<SetupView {...defaultProps} leagueSchedules={leagueSchedules} />);
		openGroup('leagues');
		leagueLabel('ncaab').should('contain.text', keepCountTogether(`Back ${tipOffLabel} (30 days)`));
		leagueLabel('cbase').should('contain.text', 'Offseason');
		leagueLabel('nba').should('not.contain.text', 'Offseason').and('not.contain.text', 'Back');
		leagueLabel('nfl').should('not.contain.text', 'Offseason');
	});

	it('drops the count to its own line whole when the two do not fit together', () => {
		const tipOff = Date.UTC(new Date().getFullYear() + 1, 10, 30, 7);
		cy.mount(<SetupView {...defaultProps} leagueSchedules={{ ncaab: { startsAt: tipOff, endsAt: tipOff + 1 } }} />);
		openGroup('leagues');
		leagueLabel('ncaab').find('.league-offseason').then(([line]: JQuery<HTMLElement>) => {
			const { at, open } = measureOffseasonLine(line);
			line.style.width = `${Math.ceil(at(0, open).width) + 1}px`;
		});
		leagueLabel('ncaab').find('.league-offseason').should(([line]: JQuery<HTMLElement>) => {
			const { at, open, end } = measureOffseasonLine(line);
			expect(at(open, open + 1).top, 'the count starts a new line').to.be.greaterThan(at(0, 1).top);
			expect(at(open, end).height, 'the count stays on one line').to.be.lessThan(at(0, 1).height * 1.5);
			expect(at(0, open).height, 'the date stays on one line').to.be.lessThan(at(0, 1).height * 1.5);
		});
	});

	it('fits the date and the count each on a line of their own in every locale', () => {
		cy.mount(<SetupView {...defaultProps} leagueSchedules={{ cbase: {} }} />);
		openGroup('leagues');
		leagueLabel('cbase').find('.league-offseason').should(([line]: JQuery<HTMLElement>) => {
			const style = getComputedStyle(line);
			const ruler = document.createElement('span');
			ruler.style.position = 'absolute';
			ruler.style.visibility = 'hidden';
			ruler.style.whiteSpace = 'nowrap';
			ruler.style.font = style.font;
			ruler.style.letterSpacing = style.letterSpacing;
			line.ownerDocument.body.appendChild(ruler);
			try {
				for (const [name, locale] of Object.entries(locales)) {
					const setup = locale.setup as unknown as Record<string, string>;
					const days = (locale.setup.leagueReturnsDays as { n: string }).n.replace('$1', '30');
					const date = new Date(Date.UTC(2026, 10, 30)).toLocaleDateString(name.replace('_', '-'), { month: 'short', day: 'numeric', timeZone: 'UTC' });
					const [lead, count] = setup.leagueReturns!.replace('{date}', date).replace('{days}', days).split(/ ?(?=[(（])/);
					expect(count, `${name} has a count to break before`).to.be.a('string');
					for (const text of [setup.leagueOffseason!, lead!, count!]) {
						ruler.textContent = text;
						expect(ruler.getBoundingClientRect().width, `${name} "${text}" fits`).to.be.at.most(line.clientWidth);
					}
				}
			} finally {
				ruler.remove();
			}
		});
	});
});

describe('the theme setting', () => {
	const openDisplay = (prefs: UserPreferences = defaultPrefs, props = {}) => {
		cy.viewport(320, 560);
		cy.mount(<SetupView {...defaultProps} {...props} prefs={prefs} />);
		openGroup('display');
	};

	it('theme picker: opens on the stored choice, lists three, reports the pick and closes', () => {
		const spy = cy.spy().as('onThemeChange');
		openDisplay(defaultPrefs, { onThemeChange: spy });
		cy.get('#themeSelect').should('contain.text', 'Dark');
		cy.get('#themeSelect').click();
		cy.get('.menu.show .menu-item').should('have.length', 3);
		cy.get('.menu.show [aria-current="true"]').should('have.length', 1).and('contain.text', 'Dark');
		cy.contains('.menu.show .menu-item', 'Light').click();
		cy.get('@onThemeChange').should('have.been.calledOnceWith', 'light');
		cy.get('.menu.show').should('not.exist');
		openDisplay({ ...defaultPrefs, theme: 'system' });
		cy.get('#themeSelect').should('contain.text', 'Match my system');
	});

	it('cannot be opened before the prefs have loaded', () => {
		cy.viewport(320, 560);
		cy.mount(<SetupView {...defaultProps} prefsLoaded={false} />);
		openGroup('display');
		cy.get('#themeSelect').should('be.disabled');
	});

});

const finishedTabTooltip = () => cy.get('#finishedTabSelectLabel').parent().find('.setting-tooltip-btn');

describe('what happens to a tab once its game finishes', () => {
	const optionKeys = ['finishedTabKeep', 'finishedTabFree', 'finishedTabClose'] as const;

	const openSwitching = (prefs: UserPreferences = defaultPrefs, props = {}) => {
		cy.viewport(320, 560);
		cy.mount(<SetupView {...defaultProps} {...props} prefs={prefs} />);
		openGroup('switching');
	};

	it('finished-tab select: default, stored choice, reports the pick', () => {
		const spy = cy.spy().as('onFinishedTabActionChange');
		openSwitching(defaultPrefs, { onFinishedTabActionChange: spy });
		cy.get('#finishedTabSelect').should('contain.text', 'Leave the tab alone');
		cy.get('#finishedTabSelect').parent().find('.menu-item').should('have.length', 3);
		cy.get('#finishedTabSelect').choose('Free it from ArenaSwap');
		cy.get('@onFinishedTabActionChange').should('have.been.calledOnceWith', 'free');
		openSwitching({ ...defaultPrefs, finishedTabAction: 'close' });
		cy.get('#finishedTabSelect').should('contain.text', 'Close the tab');
	});

	it('finished-tab tooltip grows with what the setting does', () => {
		openSwitching();
		finishedTabTooltip().focus();
		cy.get('.tooltip').should('contain.text', en.setup.finishedTabChannelExplainer)
			.and('not.contain.text', en.setup.finishedTabActiveExplainer);
		openSwitching({ ...defaultPrefs, finishedTabAction: 'free' });
		cy.contains(en.setup.finishedTabActiveExplainer).should('not.exist');
		finishedTabTooltip().focus();
		cy.get('.tooltip').should('contain.text', en.setup.finishedTabActiveExplainer)
			.and('not.contain.text', en.setup.finishedTabCloseExplainer);
		openSwitching({ ...defaultPrefs, finishedTabAction: 'close' });
		finishedTabTooltip().focus();
		cy.get('.tooltip').should('contain.text', en.setup.finishedTabActiveExplainer)
			.and('contain.text', en.setup.finishedTabCloseExplainer);
	});

	it('finished-tab select and label fit in every locale', () => {
		openSwitching();
		cy.get('#finishedTabSelect').should(([select]: JQuery<HTMLElement>) => {
			const style = getComputedStyle(select);
			const available = select.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
			expect(available, 'the select has a measurable width').to.be.greaterThan(100);

			const ruler = document.createElement('span');
			ruler.style.position = 'absolute';
			ruler.style.visibility = 'hidden';
			ruler.style.whiteSpace = 'nowrap';
			ruler.style.font = style.font;
			ruler.style.fontFamily = style.fontFamily;
			ruler.style.fontSize = style.fontSize;
			ruler.style.fontWeight = style.fontWeight;
			ruler.style.letterSpacing = style.letterSpacing;
			select.ownerDocument.body.appendChild(ruler);

			try {
				for (const [name, locale] of Object.entries(locales)) {
					const setup = locale.setup as unknown as Record<string, string>;
					for (const key of optionKeys) {
						ruler.textContent = setup[key]!;
						expect(ruler.getBoundingClientRect().width, `${name} ${key} fits`).to.be.at.most(available);
					}
				}
			} finally {
				ruler.remove();
			}
		});
		cy.get('label[for="finishedTabSelect"]').then(([label]: JQuery<HTMLElement>) => {
			const oneLine = label.getBoundingClientRect().height;
			for (const [name, locale] of Object.entries(locales)) {
				label.textContent = (locale.setup as unknown as Record<string, string>).finishedTabAction!;
				expect(label.getBoundingClientRect().height, `${name} keeps the label on one line`)
					.to.be.at.most(oneLine + 1);
			}
		});
	});

});
