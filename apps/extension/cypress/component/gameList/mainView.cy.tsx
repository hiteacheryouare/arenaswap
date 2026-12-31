import { useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import MainView from '../../../entrypoints/popup/components/mainView';
import { revealCutTotalMs } from '../../../entrypoints/popup/cardReveal';
import type { MissingTab, UserPreferences } from '@arenaswap/core/types';

const defaultPrefs: UserPreferences = {
	enabled: true,
	enabledLeagues: ['nba'],
	sensitivity: 4,
	cooldownSeconds: 45,
	switchDelaySeconds: 0,
	contentAwareSwitching: true,
	showUpcomingGames: true,
	keepFinalGames: false,
	groupByLeague: true,
	finishedTabAction: 'keep' as const,
	proTipsEnabled: true,
	notificationsEnabled: false,
	sinceYouLeft: false,
	bossDecoyUrl: '',
	favoriteTeamBonusPoints: 0,
	rivalTeamIds: [],
	teamPacks: [],
	favoriteTeamIds: [],
	standbyStreamEnabled: false,
	standbyStreamThreshold: 20,
	multiviewEnabled: false,
	multiviewThreshold: 65,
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
	upcomingGamesDays: 14,
	disabledSignals: [],
	scoringMode: 'classic',
	leagueModes: {},
	modeDisabledSignals: {},
	fantasyBlend: 60,
	fantasyScoring: {},
	collegeFilters: {},
};

const makeGame = (
	id: string,
	status: 'in' | 'pre' | 'post' = 'in',
	overrides: Partial<{ league: 'nba' | 'wnba'; startTime: string }> = {},
) => ({
	id,
	status,
	league: overrides.league ?? ('nba' as const),
	sportType: 'basketball' as const,
	startTime: overrides.startTime,
	period: 2,
	clockSeconds: 300,
	homeTeam: { id: 'h', name: 'Home', abbreviation: 'HOM', score: 50 },
	awayTeam: { id: 'a', name: 'Away', abbreviation: 'AWY', score: 48 },
});

const defaultProps = {
	prefs: defaultPrefs,
	prefsLoaded: true,
	isLoading: false,
	hasError: false,
	games: [] as ReturnType<typeof makeGame>[],
	scores: [],
	leagueLogos: {},
	registry: [],
	favoriteTeamIds: new Set<string>(),
	gameBoosts: {},
	openTabs: [],
	onStandbyStream: false,
	onOpenGameDetail: () => {},
	onOpenSetup: () => {},
	onRefresh: () => {},
	showReviewPrompt: false,
	onToggleEnabled: () => {},
	onDismissReviewPrompt: () => {},
	missingTabs: [] as MissingTab[],
	onReopenMissingTabs: () => {},
	onDismissMissingTabs: () => {},
	onLeaveReview: () => {},
	releaseNotesVersion: null,
	onDismissReleaseNotes: () => {},
	onReadReleaseNotes: () => {},
	onToggleFavoriteTeam: () => {},
	onRegistryChange: () => {},
	onStartWalkthrough: () => {},
	onOpenGuide: () => {},
	formatTabLabel: () => 'Tab',
	suggestionCount: 0,
	onReviewSuggestions: () => {},
	onDismissSuggestions: () => {},
	scrollOffsetRef: { current: 0 },
	selectedDayKey: null,
	onSelectDay: () => {},
};

const StatefulMainView = ({ games, prefs = defaultPrefs }: { games: ReturnType<typeof makeGame>[]; prefs?: UserPreferences }) => {
	const scrollOffsetRef = useRef(0);
	const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
	return (
		<MainView
			{...defaultProps}
			prefs={prefs}
			games={games}
			scrollOffsetRef={scrollOffsetRef}
			selectedDayKey={selectedDayKey}
			onSelectDay={setSelectedDayKey}
		/>
	);
};

const score = (gameId: string, total: number) => ({ gameId, total } as never);

const ResortingMainView = () => {
	const scrollOffsetRef = useRef(0);
	const [flipped, setFlipped] = useState(false);
	const [revealing, setRevealing] = useState(true);
	return (
		<>
			<button type='button' data-testid='fake-score-push' onClick={() => setFlipped(true)}>Push</button>
			<button type='button' data-testid='fake-reveal-end' onClick={() => setRevealing(false)}>End</button>
			<MainView
				{...defaultProps}
				games={[makeGame('slow'), makeGame('fast')]}
				scores={flipped
					? [score('slow', 10), score('fast', 90)]
					: [score('slow', 90), score('fast', 10)]}
				scrollOffsetRef={scrollOffsetRef}
				selectedDayKey={null}
				onSelectDay={() => {}}
				revealMode={revealing ? 'full' : 'none'}
			/>
		</>
	);
};

const NavigatingMainView = ({ games }: { games: ReturnType<typeof makeGame>[] }) => {
	const scrollOffsetRef = useRef(0);
	const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
	const [view, setView] = useState<'main' | 'detail'>('main');
	return (
		<div key={view}>
			{view === 'main' && (
				<>
					<button type='button' data-testid='fake-open-detail' onClick={() => setView('detail')}>Open</button>
					<MainView
						{...defaultProps}
						games={games}
						scrollOffsetRef={scrollOffsetRef}
						selectedDayKey={selectedDayKey}
						onSelectDay={setSelectedDayKey}
					/>
				</>
			)}
			{view === 'detail' && (
				<button type='button' data-testid='fake-back' onClick={() => setView('main')}>Back</button>
			)}
		</div>
	);
};

const channelsOf = (color: string): number[] => (
	(color.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number)
);

const relativeLuminance = (color: string): number => {
	const [red, green, blue] = channelsOf(color).map(value => {
		const channel = value / 255;
		return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
	});
	return (0.2126 * red!) + (0.7152 * green!) + (0.0722 * blue!);
};

const contrastRatio = (a: string, b: string): number => {
	const [high, low] = [relativeLuminance(a), relativeLuminance(b)].toSorted((x, y) => y - x);
	return (high! + 0.05) / (low! + 0.05);
};

describe('mainView standby banner', () => {
	it('reads on its own plate and sits between the popup and its own ink', () => {
		cy.viewport(320, 480);
		cy.mount(<MainView {...defaultProps} onStandbyStream={true} />);
		cy.get('[data-testid="standby-banner"]').then($banner => {
			const style = getComputedStyle($banner[0]!);
			const popup = getComputedStyle(document.body).backgroundColor;
			const plate = relativeLuminance(style.backgroundColor);
			expect(
				contrastRatio(style.color, style.backgroundColor),
				`${style.color} on ${style.backgroundColor}`,
			).to.be.at.least(4.5);
			expect(plate, 'plate above the popup').to.be.greaterThan(relativeLuminance(popup));
			expect(plate, 'plate below its own ink').to.be.lessThan(relativeLuminance(style.color));
		});
	});
});

describe('mainView held switch notice', () => {
	it('names its game and goes away with it', () => {
		cy.mount(<MainView {...defaultProps} games={[makeGame('g1'), makeGame('g2')]} heldSwitch={{ gameId: 'g2', sport: 'basketball' }} />);
		cy.get('[data-testid="held-switch-banner"]').should('have.attr', 'role', 'status').and('contain.text', 'Switching to AWY vs HOM at the next dead ball');

		cy.mount(<MainView {...defaultProps} games={[makeGame('g1')]} heldSwitch={null} />);
		cy.get('[data-testid="held-switch-banner"]').should('not.exist');
		cy.mount(<MainView {...defaultProps} games={[makeGame('g1')]} heldSwitch={{ gameId: 'gone', sport: 'hockey' }} />);
		cy.get('[data-testid="held-switch-banner"]').should('not.exist');
	});
});

// Quirk: React builds pointerenter out of pointerover, so that is the event a resting pointer sends.
describe('mainView hover prefetch', () => {
	it('starts the detail screen\'s request once the pointer rests on a card', () => {
		cy.intercept({ url: /\/summary\?event=401000002/ }, { body: {} }).as('summary');
		cy.intercept({ url: /\/standings\?level=3/ }, { body: {} }).as('standings');
		cy.mount(<StatefulMainView games={[makeGame('401000002')]} />);
		cy.get('[data-glide-key="401000002"]').trigger('pointerover', { force: true });
		cy.wait(['@summary', '@standings']);
	});
});

describe('mainView review prompt', () => {
	it('only shows on a settled list and waits behind two more important banners', () => {
		cy.mount(<MainView {...defaultProps} showReviewPrompt={true} />);
		cy.get('[data-testid="review-prompt"]').should('exist');

		cy.mount(<MainView {...defaultProps} isLoading={true} showReviewPrompt={true} />);
		cy.get('.popup-loading-spinner').should('exist');
		cy.get('[data-testid="review-prompt"]').should('not.exist');

		cy.mount(<MainView {...defaultProps} hasError={true} showReviewPrompt={true} />);
		cy.get('.popup-error-banner').should('exist');
		cy.get('[data-testid="review-prompt"]').should('not.exist');

		cy.mount(<MainView {...defaultProps} showReviewPrompt={true} suggestionCount={2} />);
		cy.contains('.popup-notice', /look like games/i).should('exist');
		cy.get('[data-testid="review-prompt"]').should('exist');

		cy.mount(<MainView {...defaultProps} showReviewPrompt={true} suggestionCount={2} releaseNotesVersion='3.1' />);
		cy.contains('.popup-notice', /look like games/i).should('exist');
		cy.get('[data-testid="release-notes-banner"]').should('exist');
		cy.get('[data-testid="review-prompt"]').should('not.exist');
	});
});

describe('mainView banner slots', () => {
	const WithClosableSuggestions = () => {
		const [suggestionCount, setSuggestionCount] = useState(2);
		return (
			<MainView
				{...defaultProps}
				games={[makeGame('g1')]}
				suggestionCount={suggestionCount}
				onDismissSuggestions={() => setSuggestionCount(0)}
				releaseNotesVersion='3.1'
				showReviewPrompt={true}
			/>
		);
	};

	it('leaves a closed banner\'s slot empty for the rest of the open', () => {
		cy.mount(<WithClosableSuggestions />);
		cy.get('[data-testid="review-prompt"]').should('not.exist');
		cy.contains('.popup-notice', /look like games/i).find('.btn-close').click();
		cy.contains('.popup-notice', /look like games/i).should('not.exist');
		cy.get('[data-testid="release-notes-banner"]').should('exist');
		cy.get('[data-testid="review-prompt"]').should('not.exist');
		cy.get('[data-testid="pro-tip"]').should('not.exist');
	});

	it('cuts the pro tip first and keeps status lines outside the limit', () => {
		cy.mount(<MainView {...defaultProps} games={[makeGame('g1')]} releaseNotesVersion='3.1' showReviewPrompt={true} onStandbyStream={true} />);
		cy.get('[data-testid="release-notes-banner"]').should('exist');
		cy.get('[data-testid="review-prompt"]').should('exist');
		cy.get('[data-testid="standby-banner"]').should('exist');
		cy.get('[data-testid="pro-tip"]').should('not.exist');

		cy.mount(<MainView {...defaultProps} games={[makeGame('g1')]} releaseNotesVersion='3.1' />);
		cy.get('[data-testid="pro-tip"]').should('exist');
	});
});

describe('mainView release notes pointer', () => {
	it('names the new version and sits alongside suggestions and the review prompt', () => {
		cy.mount(<MainView {...defaultProps} releaseNotesVersion='3.1' showReviewPrompt={true} />);
		cy.contains('[data-testid="release-notes-banner"]', 'Updated to ArenaSwap 3.1').should('exist');
		cy.get('[data-testid="review-prompt"]').should('exist');

		cy.mount(<MainView {...defaultProps} releaseNotesVersion='3.1' suggestionCount={2} />);
		cy.get('[data-testid="release-notes-banner"]').should('exist');

		cy.mount(<MainView {...defaultProps} isLoading={true} releaseNotesVersion='3.1' />);
		cy.get('[data-testid="release-notes-banner"]').should('not.exist');
	});

	it('hands the link and the close button back to the popup', () => {
		const onReadReleaseNotes = cy.stub().as('read');
		const onDismissReleaseNotes = cy.stub().as('dismiss');
		cy.mount(<MainView {...defaultProps} releaseNotesVersion='3.1' onReadReleaseNotes={onReadReleaseNotes} onDismissReleaseNotes={onDismissReleaseNotes} />);
		cy.contains('button', 'Read the release notes').click();
		cy.get('@read').should('have.been.calledOnce');
		cy.get('button[aria-label="Dismiss update notice"]').click();
		cy.get('@dismiss').should('have.been.calledOnce');
	});
});

describe('mainView pro tips', () => {
	it('follow the setting', () => {
		cy.mount(<MainView {...defaultProps} games={[makeGame('g1')]} />);
		cy.get('[data-testid="pro-tip"]').should('exist');

		cy.mount(<MainView {...defaultProps} prefs={{ ...defaultPrefs, proTipsEnabled: false }} games={[makeGame('g1')]} />);
		cy.get('[data-testid="pro-tip"]').should('not.exist');
	});
});

describe('mainView loading and error states', () => {
	it('shows exactly one state', () => {
		cy.mount(<MainView {...defaultProps} isLoading={true} />);
		cy.get('[role="status"]').should('exist');

		cy.mount(<MainView {...defaultProps} hasError={true} />);
		cy.get('[role="alert"]').should('exist');
		cy.contains(/couldn't load games/i).should('exist');

		cy.mount(<MainView {...defaultProps} />);
		cy.get('[role="status"]').should('not.exist');
		cy.get('[role="alert"]').should('not.exist');

		cy.mount(<MainView {...defaultProps} prefs={{ ...defaultPrefs, enabledLeagues: [] }} />);
		cy.get('[data-testid="empty-no-leagues"]').should('exist');
		cy.get('[data-testid="empty-no-games"]').should('not.exist');

		cy.mount(<MainView {...defaultProps} />);
		cy.get('[data-testid="empty-no-games"]').should('exist');
		cy.get('[data-testid="empty-no-leagues"]').should('not.exist');

		cy.mount(<MainView {...defaultProps} hasError={true} />);
		cy.get('.popup-error-banner').should('exist');
		cy.get('[data-testid="empty-no-games"]').should('not.exist');

		cy.mount(<MainView {...defaultProps} games={[makeGame('g1')]} />);
		cy.get('[data-testid="empty-no-games"]').should('not.exist');
		cy.get('[data-testid="empty-no-leagues"]').should('not.exist');
	});
});

const sectionTitleOf = (gameId: string) => cy
	.get(`[data-testid="game-card-${gameId}"]`)
	.closest('.mt-3')
	.find('.popup-section-title');

const bloomOf = (element: Element) => element.getAnimations().find(animation => (animation as CSSAnimation).animationName === 'popupGlowBloom');

const scrollListTo = (top: number) => cy.get('.popup-container').then(([container]: JQuery<HTMLElement>) => {
	container.scrollTop = top;
	expect(container.scrollTop, 'the list is tall enough to scroll').to.equal(top);
});

const expectGlowOut = (out: string) => cy.get('.popup-container').should(([container]: JQuery<HTMLElement>) => {
	const glow = container.querySelector<HTMLElement>('.popup-glow')!;
	const header = container.querySelector<HTMLElement>('.popup-header')!;
	expect(glow.style.getPropertyValue('--glow-out')).to.equal(out);
	expect(header.style.getPropertyValue('--glow-out')).to.equal(out);
	expect(glow.getBoundingClientRect().top).to.be.closeTo(container.getBoundingClientRect().top, 1);
});

describe('mainView header glow', () => {
	it('takes its glow from the right game', () => {
		const colored = (id: string, away: string, home: string) => ({
			...makeGame(id),
			awayTeam: { id: `${id}-a`, name: 'Away', abbreviation: 'AWY', score: 48, color: away },
			homeTeam: { id: `${id}-h`, name: 'Home', abbreviation: 'HOM', score: 50, color: home },
		});
		cy.mount(
			<MainView
				{...defaultProps}
				games={[colored('cold', '#111111', '#222222'), colored('hot', '#00471B', '#860038')]}
				scores={[score('cold', 30), score('hot', 91)]}
			/>,
		);
		cy.get('.popup-container').should(([container]: JQuery<HTMLElement>) => {
			expect(container.style.getPropertyValue('--glow-left').toLowerCase()).to.equal('#00471b');
			expect(container.style.getPropertyValue('--glow-right').toLowerCase()).to.equal('#860038');
		});
		cy.get('.popup-glow').should(([glow]: JQuery<HTMLElement>) => {
			expect(getComputedStyle(glow).getPropertyValue('--glow-left')).to.equal('rgb(0, 71, 27)');
			expect(getComputedStyle(glow).backgroundImage).to.contain('radial-gradient');
		});
		cy.get('.popup-header').should(([header]: JQuery<HTMLElement>) => {
			const glow = document.querySelector('.popup-glow')!.getBoundingClientRect();
			const box = header.getBoundingClientRect();
			expect(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)).to.not.equal(document.querySelector('.popup-glow'));
			expect(glow.top).to.be.closeTo(box.top, 1);
		});

		const match = {
			...makeGame('match'),
			league: 'bundesliga' as const,
			sportType: 'soccer' as const,
			awayTeam: { id: 'm05', name: 'Mainz', abbreviation: 'M05', score: 0, color: '#C3141E' },
			homeTeam: { id: 'elv', name: 'Elversberg', abbreviation: 'ELV', score: 3, color: '#000000' },
		};
		cy.mount(<MainView {...defaultProps} games={[match]} scores={[score('match', 17)]} />);
		cy.get('.popup-container').should(([container]: JQuery<HTMLElement>) => {
			expect(container.style.getPropertyValue('--glow-left').toLowerCase()).to.equal('#000000');
			expect(container.style.getPropertyValue('--glow-right').toLowerCase()).to.equal('#c3141e');
		});

		const favorite = { ...makeGame('fav'), homeTeam: { id: 'fav', name: 'Home', abbreviation: 'FAV', score: 50, color: '#041E42' } };
		const thriller = { ...makeGame('thriller'), homeTeam: { id: 'thr', name: 'Home', abbreviation: 'THR', score: 50, color: '#CE1126' } };
		cy.mount(
			<MainView
				{...defaultProps}
				games={[thriller, favorite]}
				scores={[score('thriller', 95), score('fav', 5)]}
				favoriteTeamIds={new Set(['nba:fav'])}
			/>,
		);
		cy.get('.popup-container').should(([container]: JQuery<HTMLElement>) => {
			expect(container.style.getPropertyValue('--glow-right').toLowerCase()).to.equal('#041e42');
		});

		cy.mount(<MainView {...defaultProps} games={[makeGame('later', 'pre', { startTime: dayAt(0) })]} />);
		cy.get('.popup-glow').should(([glow]: JQuery<HTMLElement>) => {
			expect(getComputedStyle(glow).getPropertyValue('--glow-left')).to.equal('rgba(0, 0, 0, 0)');
			expect(getComputedStyle(glow).getPropertyValue('--glow-right')).to.equal('rgba(0, 0, 0, 0)');
		});
	});

	it('eases from one pair of colours to the next', () => {
		const tinted = (away: string) => ({
			...makeGame('top'),
			awayTeam: { id: 'top-a', name: 'Away', abbreviation: 'AWY', score: 48, color: away },
			homeTeam: { id: 'top-h', name: 'Home', abbreviation: 'HOM', score: 50, color: '#860038' },
		});
		cy.mount(<SteppingMainView frames={[{ games: [tinted('#0000ff')] }, { games: [tinted('#ff0000')] }]} />);
		cy.get('.popup-glow').should(([glow]: JQuery<HTMLElement>) => {
			expect(getComputedStyle(glow).getPropertyValue('--glow-left')).to.equal('rgb(0, 0, 255)');
		});
		cy.get('[data-testid="fake-next"]').click();
		cy.get('.popup-container').should(([container]: JQuery<HTMLElement>) => {
			const transition = container.getAnimations().find(animation => (animation as CSSTransition).transitionProperty === '--glow-left');
			expect(transition, 'a running transition on --glow-left').to.not.equal(undefined);
			transition!.pause();
			transition!.currentTime = 350;
			const midway = getComputedStyle(container.querySelector('.popup-glow')!).getPropertyValue('--glow-left');
			expect(midway).to.not.equal('rgb(0, 0, 255)');
			expect(midway).to.not.equal('rgb(255, 0, 0)');
		});
	});

	it('blooms with a reveal, and not without one', () => {
		cy.mount(<MainView {...defaultProps} games={[makeGame('top')]} scores={[score('top', 80)]} revealMode='quick' revealCut='headToHead' />);
		cy.get('.popup-container').should('have.class', 'is-glow-blooming');
		cy.get('.popup-glow').should(([glow]: JQuery<HTMLElement>) => {
			const bloom = bloomOf(glow);
			expect(bloom, 'the bloom').to.not.equal(undefined);
			expect(bloom!.effect!.getTiming().delay).to.equal(revealCutTotalMs('quick', 'headToHead'));
			bloom!.pause();
			bloom!.currentTime = 0;
			expect(getComputedStyle(glow).getPropertyValue('--glow-bloom')).to.equal('0');
		});
		cy.get('.popup-header').should(([header]: JQuery<HTMLElement>) => {
			expect(bloomOf(header), 'the header copy blooms too').to.not.equal(undefined);
		});

		cy.mount(<MainView {...defaultProps} games={[makeGame('top')]} scores={[score('top', 80)]} />);
		cy.get('.popup-container').should('not.have.class', 'is-glow-blooming');
		cy.get('.popup-glow').should(([glow]: JQuery<HTMLElement>) => {
			expect(bloomOf(glow)).to.equal(undefined);
			expect(getComputedStyle(glow).getPropertyValue('--glow-bloom')).to.equal('1');
		});

		cy.mount(<SkippingMainView />);
		cy.get('.popup-glow').should(([glow]: JQuery<HTMLElement>) => {
			expect(bloomOf(glow), 'the bloom before the skip').to.not.equal(undefined);
		});
		cy.get('[data-testid="fake-skip"]').click();
		cy.get('.popup-glow').should(([glow]: JQuery<HTMLElement>) => {
			expect(bloomOf(glow)).to.equal(undefined);
			expect(getComputedStyle(glow).getPropertyValue('--glow-bloom')).to.equal('1');
		});
	});
	const SkippingMainView = () => {
		const [skipping, setSkipping] = useState(false);
		return (
			<>
				<button type='button' data-testid='fake-skip' onClick={() => setSkipping(true)}>Skip</button>
				<MainView {...defaultProps} games={[makeGame('top')]} scores={[score('top', 80)]} revealMode='quick' revealCut='headToHead' revealSkipping={skipping} />
			</>
		);
	};

	it('stays pinned behind the header and fades out over the first 120px of scroll', () => {
		cy.mount(<StatefulMainView games={[makeGame('top')]} />);
		cy.get('.popup-container').then(([container]: JQuery<HTMLElement>) => {
			const spacer = document.createElement('div');
			spacer.style.height = '2000px';
			spacer.style.flexShrink = '0';
			container.append(spacer);
		});
		expectGlowOut('0');
		scrollListTo(60);
		expectGlowOut('0.5');
		scrollListTo(400);
		expectGlowOut('1');
		scrollListTo(0);
		expectGlowOut('0');
	});
});

describe('mainView game sections', () => {
	it('Active Tabs and Live Games sections follow the registry', () => {
		cy.mount(
			<MainView
				{...defaultProps}
				games={[makeGame('assigned'), makeGame('loose')]}
				registry={[{ gameId: 'assigned', tabId: 1 }]}
			/>,
		);

		sectionTitleOf('assigned').should('have.text', 'Active Tabs');
		sectionTitleOf('loose').should('have.text', 'Live Games');

		cy.mount(<MainView {...defaultProps} games={[makeGame('g1')]} />);
		sectionTitleOf('g1').should('have.text', 'Live Games');

		cy.mount(<MainView {...defaultProps} games={[makeGame('g1')]} registry={[{ gameId: 'g1', tabId: 1 }]} />);
		sectionTitleOf('g1').should('have.text', 'Active Tabs');

		cy.mount(<MainView {...defaultProps} games={[makeGame('g1')]} />);
		cy.contains('.popup-section-title', 'Active Tabs').should('not.exist');
	});

	it('orders live league sections by the league order', () => {
		const nba = makeGame('live-nba');
		const wnba = makeGame('live-wnba', 'in', { league: 'wnba' });
		cy.mount(<MainView {...defaultProps} prefs={{ ...defaultPrefs, enabledLeagues: ['nba', 'wnba'] }} games={[wnba, nba]} />);
		cy.get('[data-testid^="game-card-"]').then($cards => {
			expect($cards[0]).to.have.attr('data-testid', 'game-card-live-nba');
			expect($cards[1]).to.have.attr('data-testid', 'game-card-live-wnba');
		});

		cy.mount(<MainView {...defaultProps} prefs={{ ...defaultPrefs, enabledLeagues: ['wnba', 'nba'] }} games={[nba, wnba]} />);
		cy.get('[data-testid^="game-card-"]').then($cards => {
			expect($cards[0]).to.have.attr('data-testid', 'game-card-live-wnba');
			expect($cards[1]).to.have.attr('data-testid', 'game-card-live-nba');
		});
	});
});

const cardOrder = () => cy.get('[data-testid^="game-card-"]').then($cards => $cards.toArray().map(card => card.dataset.testid));

const tomorrowAt = (hour: number) => {
	const date = new Date();
	date.setHours(hour, 0, 0, 0);
	date.setDate(date.getDate() + 1);
	return date.toISOString();
};

describe('mainView mixed list', () => {
	const mixedPrefs = { ...defaultPrefs, groupByLeague: false, enabledLeagues: ['nba', 'wnba'] as UserPreferences['enabledLeagues'] };

	it('ranks live games by PowerScore with favorites pinned, under no league headers', () => {
		cy.mount(
			<MainView
				{...defaultProps}
				prefs={mixedPrefs}
				games={[makeGame('nba-dull'), makeGame('wnba-thriller', 'in', { league: 'wnba' }), makeGame('nba-close')]}
				scores={[score('nba-dull', 20), score('wnba-thriller', 90), score('nba-close', 60)]}
			/>,
		);
		cardOrder().should('deep.equal', ['game-card-wnba-thriller', 'game-card-nba-close', 'game-card-nba-dull']);
		cy.get('.popup-section-label').should('not.exist');

		const favorite = { ...makeGame('wnba-fav', 'in', { league: 'wnba' }), homeTeam: { id: 'fav', name: 'Home', abbreviation: 'FAV', score: 50 } };
		cy.mount(
			<MainView
				{...defaultProps}
				prefs={mixedPrefs}
				games={[makeGame('nba-thriller'), favorite]}
				scores={[score('nba-thriller', 95), score('wnba-fav', 5)]}
				favoriteTeamIds={new Set(['wnba:fav'])}
			/>,
		);
		cardOrder().should('deep.equal', ['game-card-wnba-fav', 'game-card-nba-thriller']);
	});

	it('lists a day of upcoming games by start time, whatever the league', () => {
		cy.mount(
			<StatefulMainView
				prefs={mixedPrefs}
				games={[
					makeGame('nba-late', 'pre', { startTime: tomorrowAt(21) }),
					makeGame('wnba-early', 'pre', { league: 'wnba', startTime: tomorrowAt(13) }),
					makeGame('nba-middle', 'pre', { startTime: tomorrowAt(17) }),
				]}
			/>,
		);
		cardOrder().should('deep.equal', ['game-card-wnba-early', 'game-card-nba-middle', 'game-card-nba-late']);
	});

	it('names the league on the header when grouped and on every card when mixed', () => {
		cy.mount(<MainView {...defaultProps} games={[makeGame('g1')]} />);
		cy.contains('.popup-section-label', 'NBA').should('exist');
		cy.get('.game-card-league').should('not.exist');

		cy.mount(<MainView {...defaultProps} prefs={mixedPrefs} games={[makeGame('live'), makeGame('later', 'pre', { league: 'wnba', startTime: dayAt(1) })]} />);
		cy.get('[data-testid="game-card-live"] .game-card-league').should('have.text', 'NBA');
		cy.get('[data-testid="game-card-later"] .game-card-league').should('have.text', 'WNBA');
	});
});

const dayAt = (offsetDays: number) => {
	const date = new Date();
	date.setDate(date.getDate() + offsetDays);
	date.setHours(12, 0, 0, 0);
	return date.toISOString();
};

describe('mainView up next day pager', () => {
	it('pages Up Next by day', () => {
		const todayGame = makeGame('today-wnba', 'pre', { league: 'wnba', startTime: new Date(new Date().setHours(23, 0, 0, 0)).toISOString() });
		const tomorrowGame = makeGame('tomorrow-nba', 'pre', { league: 'nba', startTime: tomorrowAt(20) });
		cy.mount(<StatefulMainView games={[tomorrowGame, todayGame]} />);
		cy.get('[data-testid="game-card-today-wnba"]').should('exist');
		cy.get('[data-testid="game-card-tomorrow-nba"]').should('not.exist');
		cy.get('[data-testid="upcoming-day-next"]').click();
		cy.get('[data-testid="game-card-tomorrow-nba"]').should('exist');
		cy.get('[data-testid="game-card-today-wnba"]').should('not.exist');

		const today = Array.from({ length: 12 }, (_, i) => makeGame(`today-${i}`, 'pre', { startTime: dayAt(0) }));
		cy.mount(<MainView {...defaultProps} games={[...today, makeGame('tomorrow-0', 'pre', { startTime: dayAt(1) })]} />);
		cy.get('[data-testid^="game-card-today-"]').should('have.length', 12);
		cy.get('[data-testid="game-card-tomorrow-0"]').should('not.exist');

		cy.mount(<StatefulMainView games={[
			makeGame('today-0', 'pre', { startTime: dayAt(0) }),
			makeGame('tomorrow-0', 'pre', { startTime: dayAt(1) }),
		]} />);
		cy.get('[data-testid="upcoming-day-label"]').should('have.text', 'Today');
		cy.get('[data-testid="upcoming-day-next"]').click();
		cy.get('[data-testid="upcoming-day-label"]').should('have.text', 'Tomorrow');
		cy.get('[data-testid="game-card-tomorrow-0"]').should('exist');
		cy.get('[data-testid="game-card-today-0"]').should('not.exist');
		cy.get('[data-testid="upcoming-day-previous"]').click();
		cy.get('[data-testid="upcoming-day-label"]').should('have.text', 'Today');
		cy.get('[data-testid="game-card-today-0"]').should('exist');

		cy.mount(<MainView {...defaultProps} games={[makeGame('today-0', 'pre', { startTime: dayAt(0) })]} />);
		cy.get('[data-testid="upcoming-day-pager"]').should('exist');
		cy.get('[data-testid="upcoming-day-label"]').should('have.text', 'Today');

		cy.mount(<MainView {...defaultProps} prefs={{ ...defaultPrefs, showUpcomingGames: false }} games={[makeGame('today-0', 'pre', { startTime: dayAt(0) }), makeGame('upcoming-1', 'pre')]} />);
		cy.get('[data-testid="upcoming-day-pager"]').should('not.exist');
		cy.get('[data-testid="game-card-upcoming-1"]').should('not.exist');
	});

	it('holds the day page across a trip out of the list', () => {
		cy.mount(<NavigatingMainView games={[
			makeGame('today-0', 'pre', { startTime: dayAt(0) }),
			makeGame('tomorrow-0', 'pre', { startTime: dayAt(1) }),
		]} />);
		cy.get('[data-testid="upcoming-day-next"]').click();
		cy.get('[data-testid="upcoming-day-label"]').should('have.text', 'Tomorrow');

		cy.get('[data-testid="fake-open-detail"]').click();
		cy.get('[data-testid="upcoming-day-pager"]').should('not.exist');
		cy.get('[data-testid="fake-back"]').click();

		cy.get('[data-testid="upcoming-day-label"]').should('have.text', 'Tomorrow');
		cy.get('[data-testid="game-card-tomorrow-0"]').should('exist');
	});

	it('holds the cards in place while a score push lands under the reveal', () => {
		cy.mount(<ResortingMainView />);
		cardOrder().should('deep.equal', ['game-card-slow', 'game-card-fast']);

		cy.get('[data-testid="fake-score-push"]').click();

		cy.get('[data-testid="game-card-fast"]').closest('.game-card-reveal').should($card => {
			expect(parseFloat($card.css('--reveal-delay')), 'the pushed card waits its turn').to.be.greaterThan(0);
		});
		cardOrder().should('deep.equal', ['game-card-slow', 'game-card-fast']);
		cy.get('[data-testid="game-card-slow"]').closest('.game-card-reveal').should('have.css', '--reveal-delay', '0ms');

		cy.get('[data-testid="fake-reveal-end"]').click();
		cardOrder().should('deep.equal', ['game-card-fast', 'game-card-slow']);
	});
});

const SteppingMainView = ({ frames }: { frames: Partial<ComponentProps<typeof MainView>>[] }) => {
	const [step, setStep] = useState(0);
	return (
		<>
			<style>{'[data-testid^="game-card-"] { height: 120px; }'}</style>
			<button type='button' data-testid='fake-next' onClick={() => setStep(current => current + 1)}>Next</button>
			<MainView {...defaultProps} {...frames[step]} />
		</>
	);
};

const glideOf = (gameId: string) => cy.get(`[data-testid="game-card-${gameId}"]`).closest('[data-glide-key]');
const topOf = (gameId: string) => glideOf(gameId).then($glide => $glide[0]!.getBoundingClientRect().top);
const scrubGlides = (ms: number) => cy.document().then(doc => doc.getAnimations().forEach(animation => {
	animation.pause();
	animation.currentTime = ms;
}));

const swapFrames = [
	{ games: [makeGame('slow'), makeGame('fast')], scores: [score('slow', 90), score('fast', 10)] },
	{ games: [makeGame('slow'), makeGame('fast')], scores: [score('slow', 10), score('fast', 90)] },
];

describe('mainView reorder glide', () => {
	it('glides cards when the order changes, and re-aims mid-glide', () => {
		cy.mount(<SteppingMainView frames={swapFrames} />);
		topOf('slow').then(slowTop => topOf('fast').then(fastTop => {
			cy.get('[data-testid="fake-next"]').click();
			cardOrder().should('deep.equal', ['game-card-fast', 'game-card-slow']);

			scrubGlides(0);
			topOf('fast').should('be.closeTo', fastTop, 0.5);
			topOf('slow').should('be.closeTo', slowTop, 0.5);

			scrubGlides(40);
			topOf('fast').should('be.within', slowTop + 10, fastTop - 10);

			cy.document().then(doc => doc.getAnimations().forEach(animation => animation.finish()));
			topOf('fast').should('be.closeTo', slowTop, 0.5);
			topOf('slow').should('be.closeTo', fastTop, 0.5);
		}));

		cy.mount(<SteppingMainView frames={[...swapFrames, swapFrames[0]!]} />);
		cy.get('[data-testid="fake-next"]').click();
		cardOrder().should('deep.equal', ['game-card-fast', 'game-card-slow']);
		scrubGlides(120);

		topOf('fast').then(caughtTop => {
			cy.get('[data-testid="fake-next"]').click();
			cardOrder().should('deep.equal', ['game-card-slow', 'game-card-fast']);
			scrubGlides(0);
			topOf('fast').should('be.closeTo', caughtTop, 0.5);
		});
	});

	it('carries a card across from Live Games to Active Tabs', () => {
		const games = [makeGame('top'), makeGame('picked')];
		const scores = [score('top', 90), score('picked', 10)];
		cy.mount(<SteppingMainView frames={[{ games, scores }, { games, scores, registry: [{ gameId: 'picked', tabId: 1 }] }]} />);
		topOf('picked').then(pickedTop => {
			cy.get('[data-testid="fake-next"]').click();
			sectionTitleOf('picked').should('have.text', 'Active Tabs');

			scrubGlides(0);
			topOf('picked').should('be.closeTo', pickedTop, 0.5);
		});
	});

	it('lets a game that just started push the list down without gliding it', () => {
		cy.mount(<SteppingMainView frames={[
			{ games: [makeGame('a'), makeGame('b')], scores: [score('a', 60), score('b', 40)] },
			{ games: [makeGame('new'), makeGame('a'), makeGame('b')], scores: [score('new', 90), score('a', 60), score('b', 40)] },
		]} />);
		cy.get('[data-testid="fake-next"]').click();
		cardOrder().should('deep.equal', ['game-card-new', 'game-card-a', 'game-card-b']);
		cy.get('[data-glide-key]').each($glide => expect($glide[0]!.getAnimations()).to.have.length(0));
	});

	it('jumps straight to the new order under reduced motion', () => {
		cy.mount(<SteppingMainView frames={swapFrames} />);
		cy.window().then(win => {
			const realMatchMedia = win.matchMedia.bind(win);
			cy.stub(win, 'matchMedia').callsFake((query: string) => (
				query.includes('prefers-reduced-motion') ? { ...realMatchMedia(query), matches: true } : realMatchMedia(query)
			));
		});
		cy.get('[data-testid="fake-next"]').click();
		cardOrder().should('deep.equal', ['game-card-fast', 'game-card-slow']);
		cy.get('[data-glide-key]').each($glide => expect($glide[0]!.getAnimations()).to.have.length(0));
	});
});
const emulateReducedMotion = (on: boolean) => Cypress.automation('remote:debugger:protocol', {
	command: 'Emulation.setEmulatedMedia',
	params: { features: on ? [{ name: 'prefers-reduced-motion', value: 'reduce' }] : [] },
});

const tabAssignedFrames = [
	{ games: [makeGame('top'), makeGame('picked')] },
	{ games: [makeGame('top'), makeGame('picked')], registry: [{ gameId: 'picked', tabId: 1 }] },
];
const headingTitle = (title: string) => cy.contains('.popup-section-title', title);
const barAnimationOf = (title: string) => headingTitle(title).then($title => getComputedStyle($title[0]!, '::before').animationName);

describe('mainView section headings arriving', () => {
	afterEach(() => {
		cy.wrap(emulateReducedMotion(false));
	});

	it('holds still on open, then draws the bar and slides the title in when Active Tabs shows up', () => {
		cy.mount(<SteppingMainView frames={tabAssignedFrames} />);
		headingTitle('Live Games').should('exist');
		cy.get('.section-arriving').should('not.exist');
		cy.get('.popup-section-title-text').should('have.css', 'animation-name', 'none');

		cy.get('[data-testid="fake-next"]').click();
		barAnimationOf('Active Tabs').should('equal', 'sectionArriveBar');
		headingTitle('Active Tabs').find('.popup-section-title-text')
			.should('have.css', 'animation-name', 'sectionArriveTitle')
			.and($title => {
				expect(parseFloat($title.css('animation-delay')), 'the title waits for the bar').to.be.greaterThan(0);
			});
		headingTitle('Live Games').find('.popup-section-title-text').should('have.css', 'animation-name', 'none');
		cy.get('.section-arriving').should('exist');

		cy.document().then(doc => doc.getAnimations().forEach(animation => animation.finish()));
		cy.get('.section-arriving').should('not.exist');
		headingTitle('Active Tabs').should('not.have.css', 'border-left-color', 'rgba(0, 0, 0, 0)');
	});

	it('only fades the title in under reduced motion', () => {
		cy.wrap(emulateReducedMotion(true));
		cy.mount(<SteppingMainView frames={tabAssignedFrames} />);
		cy.get('[data-testid="fake-next"]').click();

		barAnimationOf('Active Tabs').should('equal', 'none');
		headingTitle('Active Tabs').find('.popup-section-title-text').should('have.css', 'animation-name', 'sectionArriveFade');
	});
});
