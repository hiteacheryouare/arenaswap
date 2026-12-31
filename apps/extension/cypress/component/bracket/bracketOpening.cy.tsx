import { useState } from 'react';
import type { Game } from '@arenaswap/core/types';
import BracketView, { BracketScreen } from '../../../entrypoints/popup/components/bracket/bracketView';
import {
	cfpBracket,
	cfpFiestaId,
	cfpRoseId,
	fiestaLiveGame,
	fiestaPreGame,
	mmBracket,
	mmFirstFourGameId,
	mmFirstFourId,
	mmStJohnsKansasId,
	nbaBracket,
	nbaNuggetsWolvesId,
	nuggetsWolvesGame,
	roseGame,
	stJohnsKansasGame,
} from '../../fixtures/brackets';
import { mountBracket } from '../../fixtures/mountBracket';

const expectShown = (labels: string[]) => cy.get('.bk-label.is-in').should($labels => {
	expect([...$labels].map(label => label.textContent)).to.deep.equal(labels);
});
const card = (matchupId: string) => cy.get(`[data-matchup="${matchupId}"]`);

describe('opening the bracket', () => {
	it('opens a single-section bracket on the game’s round and the next, with no region strip', () => {
		mountBracket({ bracket: cfpBracket, origin: fiestaPreGame });
		cy.get('.gd-tabs').should('not.exist');
		expectShown(['QF', 'SF']);
		cy.get('.bk-title').should('have.text', 'College Football Playoff');
		cy.get('.bk-heading .bk-league-crest img').should('have.attr', 'src').and('contain', 'ncaa');
	});

	it('opens on the last two rounds when the game is the final', () => {
		mountBracket({ bracket: cfpBracket, origin: fiestaPreGame, focusGameId: 'cfp-title' });
		expectShown(['SF', 'F']);
	});

	it('scrolls the game’s matchup into view below the round control', () => {
		mountBracket({ bracket: nbaBracket, origin: nuggetsWolvesGame, focusGameId: nbaNuggetsWolvesId });
		expectShown(['Rd 1', 'Semis']);
		cy.get('.bk-view').its('0.scrollTop').should('be.greaterThan', 0);
		cy.get('.bk-rounds').then($rounds => {
			const coveredTo = $rounds[0]!.getBoundingClientRect().bottom;
			card('nba-r1-6').should($card => {
				const box = $card[0]!.getBoundingClientRect();
				expect(box.top, 'below the sticky round control').to.be.at.least(coveredTo);
				expect(box.bottom, 'above the popup’s bottom edge').to.be.at.most(560);
			});
		});
	});

	it('leaves the scroll alone when the matchup is already in view', () => {
		mountBracket({ bracket: cfpBracket, origin: roseGame, focusGameId: cfpRoseId });
		cy.get('.bk-view').its('0.scrollTop').should('equal', 0);
	});

	it('fades the title into the bar once the heading scrolls away', () => {
		mountBracket({ bracket: nbaBracket, origin: nuggetsWolvesGame, focusGameId: 'nba-r1-0' });
		cy.get('.game-detail-header .gd-bar-compact').should('not.have.class', 'is-visible').and('have.attr', 'aria-hidden', 'true');
		cy.get('.bk-view').scrollTo(0, 300);
		cy.get('.game-detail-header .gd-bar-compact').should('have.class', 'is-visible').and('contain.text', 'NBA Playoffs');
	});

	it('closes from the bar’s Close button', () => {
		mountBracket({ bracket: cfpBracket, origin: fiestaPreGame });
		cy.get('.game-detail-header .game-detail-back-button').should('contain.text', 'Close').click();
		cy.get('@close').should('have.been.calledOnce');
	});
});

describe('the region picker', () => {
	beforeEach(() => {
		mountBracket({ bracket: mmBracket, origin: stJohnsKansasGame, focusGameId: mmStJohnsKansasId });
	});

	it('is the detail screen’s tab strip, opened on the game’s region and round', () => {
		cy.get('.gd-tabs-overflow .gd-tabs [role="tab"]').then($tabs => {
			expect([...$tabs].map(tab => tab.textContent)).to.deep.equal(['South', 'East', 'Midwest', 'West', 'Final Four']);
		});
		cy.get('.gd-tabs [role="tab"].active').should('have.text', 'East').and('have.attr', 'aria-selected', 'true');
		cy.get('.bk-title').should('have.text', "Men's NCAA Tournament");
		cy.get('#bk-pane-east').should('have.class', 'active').find('.bk-field').should('exist');
		expectShown(['2nd Rd', 'Sweet 16']);
		card(mmStJohnsKansasId).should('be.visible');
	});

	it('swaps the bracket when another region is picked, keeping the window inside it', () => {
		cy.contains('.gd-tabs [role="tab"]', 'Final Four').click();
		cy.get('#bk-pane-finalFour').should('have.class', 'active').find('.bk-field').should('exist');
		cy.get('#bk-pane-east .bk-field').should('not.exist');
		expectShown(['Semis', 'Final']);
		cy.get('.bk-window').should('have.attr', 'aria-valuemax', '2');
		cy.contains('.gd-tabs [role="tab"]', 'South').click();
		cy.get('#bk-pane-south .bk-field').should('exist');
		expectShown(['1st Rd', '2nd Rd']);
	});
});

describe('opening from a First Four game', () => {
	it('lands on the region and the Round 1 matchup the game feeds', () => {
		mountBracket({ bracket: mmBracket, origin: stJohnsKansasGame, focusGameId: mmFirstFourGameId });
		cy.get('.gd-tabs [role="tab"].active').should('have.text', 'South');
		expectShown(['1st Rd', '2nd Rd']);
		card(mmFirstFourId).should('be.visible').and('contain.text', 'TEX / XAV');
	});
});

describe('live games while the bracket is open', () => {
	const LiveBracket = () => {
		const [games, setGames] = useState<Game[]>([fiestaPreGame]);
		return (
			<div className='popup-root' style={{ width: 320, height: 560 }}>
				<button type='button' id='go-live' onClick={() => setGames([fiestaLiveGame])}>live</button>
				<BracketScreen
					game={fiestaPreGame}
					focusGameId={cfpFiestaId}
					games={games}
					favoriteTeamIds={new Set()}
					leagueLogos={{}}
					theme='dark'
					onOpenGame={() => {}}
					onClose={() => {}}
					load={{ status: 'ready', bracket: cfpBracket }}
					onRetry={() => {}}
				/>
			</div>
		);
	};

	it('takes the score and status from the popup’s games, not the bracket it loaded', () => {
		cy.viewport(320, 560);
		cy.mount(<LiveBracket />);
		card(cfpFiestaId).find('.bk-score').should('not.exist');
		cy.get('.bk-view').then($view => { $view[0]!.dataset.scrollMark = String($view[0]!.scrollTop); });
		cy.get('#go-live').click();
		card(cfpFiestaId).find('.bk-head').should('contain.text', 'Live');
		card(cfpFiestaId).find('.bk-score').then($scores => {
			expect([...$scores].map(score => score.textContent)).to.deep.equal(['24', '21']);
		});
		cy.get('.bk-view').should($view => expect(String($view[0]!.scrollTop), 'the scroll stays put').to.equal($view[0]!.dataset.scrollMark));
	});
});

describe('tapping a matchup', () => {
	it('opens the detail screen of a game the popup has', () => {
		mountBracket({ bracket: cfpBracket, origin: fiestaPreGame, games: [fiestaPreGame, roseGame] });
		card(cfpRoseId).should('match', 'button').and('not.have.attr', 'aria-label');
		card(cfpRoseId).find('.visually-hidden').should('have.text', 'Open details for TEX vs WAKE');
		card(cfpRoseId).click();
		cy.get('@openGame').should('have.been.calledOnceWith', cfpRoseId);
	});

	it('leaves matchups the popup doesn’t have, and TBD slots, as plain text', () => {
		mountBracket({ bracket: cfpBracket, origin: fiestaPreGame, games: [fiestaPreGame] });
		card('cfp-peach').should('match', 'div').and('not.have.attr', 'role');
		card('cfp-orange').should('match', 'div').should('have.css', 'cursor', 'auto');
		card('cfp-peach').click();
		cy.get('@openGame').should('not.have.been.called');
	});
});

describe('loading and empty states', () => {
	it('shows the popup’s spinner while our sources answer', () => {
		mountBracket({ origin: fiestaPreGame, load: { status: 'loading' } });
		cy.get('.popup-loading-spinner').should('exist');
		cy.get('.popup-loading-text').should('have.text', 'Filling out the bracket…');
		cy.get('.bk-rounds').should('not.exist');
	});

	it('says so when there is no bracket, and retries on Refresh', () => {
		mountBracket({ origin: fiestaPreGame, load: { status: 'empty' } });
		cy.get('.popup-no-games-title').should('have.text', 'No bracket yet.');
		cy.contains('button', 'Refresh').click();
		cy.get('@retry').should('have.been.calledOnce');
	});

	it('says so when the request fails', () => {
		mountBracket({ origin: fiestaPreGame, load: { status: 'error' } });
		cy.get('.popup-no-games-title').should('have.text', 'The bracket got intercepted.');
		cy.get('.popup-no-games-sub').should('contain.text', 'Our spies');
	});
});

describe('refreshing from the empty and error states', () => {
	it('asks our sources again on Refresh', () => {
		cy.intercept('GET', '**/scoreboard?*', { statusCode: 500, body: {} }).as('scoreboard');
		cy.viewport(320, 560);
		cy.mount(
			<div className='popup-root' style={{ width: 320, height: 560 }}>
				<BracketView
					game={stJohnsKansasGame}
					focusGameId={mmStJohnsKansasId}
					games={[stJohnsKansasGame]}
					favoriteTeamIds={new Set()}
					leagueLogos={{}}
					theme='dark'
					onOpenGame={() => {}}
					onClose={() => {}}
				/>
			</div>,
		);
		cy.get('.popup-no-games-title').should('have.text', 'The bracket got intercepted.');
		cy.get('@scoreboard.all').then(calls => {
			const before = calls.length;
			expect(before).to.be.greaterThan(0);
			cy.contains('button', 'Refresh').click();
			cy.get('@scoreboard.all').should('have.length.greaterThan', before);
		});
		cy.get('.popup-no-games-title').should('have.text', 'The bracket got intercepted.');
	});
});
