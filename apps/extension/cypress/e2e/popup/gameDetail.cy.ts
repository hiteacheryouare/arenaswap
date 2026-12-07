import { bullsHeat, liveState, makeGame, makeScore, onboardedPrefs, openTabs, sixersThunder } from '../../support/fixtures';

const onboarded = { local: { onboardingCompleted: true }, sync: { prefs: onboardedPrefs() } };
const openDetail = (abbreviation: string) => cy.contains('.game-card', abbreviation).click();

describe('game detail drill-down', () => {
	beforeEach(() => cy.openPopup({ ...onboarded, state: liveState(), tabs: openTabs }));

	it('opens the detail view from a card and comes back', () => {
		openDetail(sixersThunder.awayTeam.abbreviation);

		cy.get('.game-detail-shell').should('exist');
		cy.contains('.game-detail-team-name', sixersThunder.homeTeam.name).should('be.visible');
		cy.contains('.game-detail-team-name', sixersThunder.awayTeam.name).should('be.visible');

		cy.get('.game-detail-back-button').click();
		cy.contains('.popup-section-title', 'Live Games').should('be.visible');
	});

	it('shows the score and the PowerScore breakdown for the game that was clicked', () => {
		openDetail(sixersThunder.awayTeam.abbreviation);

		cy.get('.game-detail-score-value').first().should('have.text', String(sixersThunder.awayTeam.score));
		cy.get('.game-detail-score-value').last().should('have.text', String(sixersThunder.homeTeam.score));

		cy.contains('.powerscore-breakdown-heading', 'PowerScore Breakdown').should('exist');
		cy.get('.powerscore-breakdown-row-total').should('contain.text', '82 / 100');
		for (const signal of ['Closeness', 'Late-game', 'Momentum', 'Lead changes', 'Comeback']) {
			cy.contains('.powerscore-signal-name', signal).should('exist');
		}
	});

	it('opens the other card independently', () => {
		openDetail(bullsHeat.awayTeam.abbreviation);

		cy.contains('.game-detail-team-name', bullsHeat.homeTeam.name).should('be.visible');
		cy.get('.powerscore-breakdown-row-total').should('contain.text', '19 / 100');
	});

	it('does not open detail when the tab picker is used', () => {
		cy.contains('.game-card', sixersThunder.homeTeam.abbreviation)
			.find('.game-card-tab-assign .form-control-caret')
			.choose(openTabs[0].title);

		cy.get('.game-detail-shell').should('not.exist');
	});

	it('tracks a live score push while the detail view is open', () => {
		openDetail(sixersThunder.awayTeam.abbreviation);
		cy.get('.powerscore-breakdown-row-total').should('contain.text', '82 / 100');

		const current = liveState();
		cy.pushScores({
			games: [{ ...sixersThunder, homeTeam: { ...sixersThunder.homeTeam, score: 111 } }, bullsHeat],
			scores: [makeScore(sixersThunder.id, 95), current.scores[1]],
		});

		cy.get('.game-detail-score-value').last().should('have.text', '111');
		cy.get('.powerscore-breakdown-row-total').should('contain.text', '95 / 100');
	});

	it('boosts a game from the detail view and reports it to the background', () => {
		openDetail(sixersThunder.awayTeam.abbreviation);

		cy.get(`#boost-detail-${sixersThunder.id}`).setInputValue(12);

		cy.background().its('state.gameBoosts').should('deep.equal', { [sixersThunder.id]: 12 });
		cy.background().its('sent').should('deep.include', {
			type: 'SET_GAME_BOOST', gameId: sixersThunder.id, boost: 12,
		});
	});

	it('falls back gracefully when the game leaves the state', () => {
		openDetail(sixersThunder.awayTeam.abbreviation);
		cy.get('.game-detail-shell').should('exist');

		cy.pushScores({ games: [bullsHeat], scores: [makeScore(bullsHeat.id, 19)] });

		cy.get('.game-detail-shell').should('not.exist');
		cy.contains('.popup-section-title', 'Live Games').should('be.visible');
	});
});

const crowdedSlate = () => {
	const games = Array.from({ length: 8 }, (_, index) => makeGame(`nba-filler-${index}`, {
		homeTeam: { id: `h${index}`, name: `Home ${index}`, abbreviation: `H${index}`, score: 90 + index },
		awayTeam: { id: `a${index}`, name: `Away ${index}`, abbreviation: `A${index}`, score: 88 + index },
	}));
	return {
		...liveState(),
		games,
		scores: games.map((game, index) => makeScore(game.id, 80 - index)),
	};
};

describe('returning from a game detail screen', () => {
	beforeEach(() => cy.openPopup({ ...onboarded, state: crowdedSlate(), tabs: openTabs }));

	// Quirk: Bootstrap Icons lands during the
	// popup's first moments and shortens each card by two pixels, and Chrome's scroll anchoring then
	// nudges the offset to compensate -- which reads as the restore being a few pixels out.
	// `document.fonts.ready` is not enough on its own: it resolves before a face nothing has painted
	// yet is ever requested.
	beforeEach(() => cy.document().then(doc => Promise.all(
		Array.from(doc.fonts, face => face.load()),
	).then(() => doc.fonts.ready)));

	it('lands you back where you were scrolled to', () => {
		cy.get('.popup-container').scrollTo(0, 600);
		cy.get('.popup-container').should('have.prop', 'scrollTop', 600);

		// Quirk: Cypress scrolls a click target into view before clicking,
		// which would move the list out from under the offset the test is about to check.
		cy.contains('.game-card', 'A4').click({ scrollBehavior: false });
		cy.get('.game-detail-shell').should('exist');
		cy.get('.game-detail-back-button').click();

		// Quirk: `cy.get` resolves once and
		// `should` retries against that same element, so querying too early pins the assertion to the
		// detached container -- which reports scrollTop 0 for the whole retry window.
		cy.contains('.popup-section-title', 'Live Games').should('exist');
		cy.get('.popup-container').should('have.prop', 'scrollTop', 600);
	});

	it('lands you back where you were after a trip through settings', () => {
		cy.get('.popup-container').scrollTo(0, 600);
		cy.get('.popup-container').should('have.prop', 'scrollTop', 600);
		cy.get('button.popup-settings-button[aria-label="Settings"]').click({ force: true, scrollBehavior: false });
		cy.get('.settings-index-row').should('exist');
		cy.get('button.setup-header').click();

		cy.contains('.popup-section-title', 'Live Games').should('exist');
		cy.get('.popup-container').should('have.prop', 'scrollTop', 600);
	});

	it('still opens at the top on a fresh popup', () => {
		cy.get('.popup-container').should('have.prop', 'scrollTop', 0);
	});
});

describe('card ↔ detail morph', () => {
	const allParts = ['surface', 'away-crest', 'home-crest', 'away-score', 'home-score', 'status'];

	const holdViewTransitions = () => cy.document().then(doc => {
		const style = doc.createElement('style');
		style.textContent = '::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation-play-state: paused !important; }';
		doc.head.append(style);
	});

	const transitionPseudo = (animation: Animation) => (animation.effect as KeyframeEffect | null)?.pseudoElement ?? '';

	const morphedParts = (doc: Document, gameId: string) => doc.getAnimations()
		.map(transitionPseudo)
		.map(pseudo => pseudo.match(new RegExp(`^::view-transition-group\\(game-${gameId}-(.+)\\)$`))?.[1])
		.filter(part => part !== undefined);

	const expectMorph = (parts: string[]) => cy.document().should(doc => {
		expect(morphedParts(doc, sixersThunder.id)).to.have.members(parts);
	});

	const transitionAnimations = (doc: Document) => doc.getAnimations()
		.filter(animation => transitionPseudo(animation).startsWith('::view-transition'));

	const finishMorph = () => cy.document()
		.should(doc => expect(transitionAnimations(doc)).not.to.be.empty)
		.then(doc => {
			for (const animation of transitionAnimations(doc)) animation.finish();
		});

	beforeEach(() => {
		cy.openPopup({ ...onboarded, state: liveState(), tabs: openTabs });
		holdViewTransitions();
	});

	it('flies the card, logos, scores and clock into the detail page', () => {
		openDetail(sixersThunder.awayTeam.abbreviation);
		expectMorph(allParts);
		finishMorph();
		cy.get('.game-detail-shell').should('exist');
	});

	it('flies them back into the card', () => {
		openDetail(sixersThunder.awayTeam.abbreviation);
		finishMorph();
		cy.get('.game-detail-shell').should('exist');

		cy.get('.game-detail-back-button').click();
		expectMorph(allParts);
		finishMorph();
		cy.contains('.popup-section-title', 'Live Games').should('be.visible');
	});

	it('flies back from the top bar when the detail page is scrolled down', () => {
		openDetail(sixersThunder.awayTeam.abbreviation);
		finishMorph();
		cy.document().then(doc => {
			const roomToScroll = doc.createElement('style');
			roomToScroll.textContent = '.game-detail-shell::after { content: \'\'; display: block; height: 800px; }';
			doc.head.append(roomToScroll);
		});
		cy.get('.game-detail-shell').scrollTo('bottom');
		cy.get('.gd-bar-compact').should('have.class', 'is-visible');

		cy.get('.game-detail-back-button').click();
		expectMorph(allParts.filter(part => part !== 'surface'));
		finishMorph();
		cy.contains('.popup-section-title', 'Live Games').should('be.visible');
	});
});

describe('card ↔ detail morph landing', () => {
	it('hands the list over already settled, so a scrolled-away card is aimed at where it lands', () => {
		cy.openPopup({ ...onboarded, state: { ...liveState(), games: [...liveState().games, ...['a', 'b', 'c', 'd'].map(id => makeGame(`extra-${id}`))] }, tabs: openTabs });
		cy.get('.popup-container').scrollTo(0, 500);
		cy.get('.game-card').eq(3).click({ scrollBehavior: false });
		cy.get('.game-detail-shell').should('exist');

		cy.document().then(doc => {
			const handedOver: number[] = [];
			const startViewTransition = doc.startViewTransition.bind(doc);
			cy.stub(doc, 'startViewTransition').callsFake((update: ViewTransitionUpdateCallback) => {
				const transition = startViewTransition(update);
				void transition.updateCallbackDone.then(() => {
					handedOver.push(doc.querySelector<HTMLElement>('.popup-header')?.offsetHeight ?? 0);
				});
				return transition;
			});
			cy.get('.game-detail-back-button').click();
			cy.wrap(handedOver).should('have.length', 1);
			cy.get('.popup-header').should($header => expect($header[0].offsetHeight).to.equal(handedOver[0]));
		});
	});
});
