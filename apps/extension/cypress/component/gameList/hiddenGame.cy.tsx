import type { Game } from '@arenaswap/core/types';
import HiddenGameView from '../../../entrypoints/popup/components/hiddenGameView';
import GameCard from '@arenaswap/ui/src/components/hiddenGameCard';
import FinalGameCard from '@arenaswap/ui/src/components/finalGameCard';
import { mountDetailView } from '../../support/safetyNet/detailView';
import en from '../../../locales/en.json';

const hidden: Game = {
	id: 'h1', league: 'nba', sportType: 'basketball', status: 'post', period: 0, clockSeconds: 0, scoreHidden: true, wholeGameScore: 91,
	startTime: '2027-01-01T00:00:00Z', venueName: 'Xfinity Mobile Arena',
	homeTeam: { id: 'h', name: 'Philadelphia 76ers', abbreviation: 'PHI', score: 0, color: '#006BB6' },
	awayTeam: { id: 'a', name: 'Chicago Bulls', abbreviation: 'CHI', score: 0, color: '#CE1141' },
};
const cardProps = { excitementResult: undefined, favoriteTeamIds: new Set<string>(), onToggleFavoriteTeam: () => {}, onOpenGameDetail: () => {}, bettingPrefs: { bettingEnabled: false } };
const mountView = (game: Game) => mountDetailView(
	<HiddenGameView game={game} favoriteTeamIds={new Set()} onToggleFavoriteTeam={() => {}} bettingPrefs={{ bettingEnabled: false }} weatherPrefs={{ temperatureUnit: 'F' }} onBack={cy.stub().as('back')} />,
);

describe('a finished game whose score is hidden', () => {
	it('keeps its team colors and its PowerScore, and has no score on the card', () => {
		cy.mount(<GameCard {...cardProps} game={hidden} />);
		cy.get('.game-card').should('have.class', 'is-team-colored').and('not.have.class', 'is-final').and('contain.text', en.gameCard.final);
		cy.get('.game-score-value').should('not.exist');
		cy.get('.game-card-ps-score').should('have.text', '91 / 100');
	});

	it('draws no empty bar when the game has no PowerScore', () => {
		cy.mount(<GameCard {...cardProps} game={{ ...hidden, wholeGameScore: undefined }} />);
		cy.get('.game-card-footer').should('not.be.visible');
	});

	it('goes white with its PowerScore once the score is out', () => {
		cy.mount(<FinalGameCard {...cardProps} game={{ ...hidden, scoreHidden: undefined, homeTeam: { ...hidden.homeTeam, score: 112 } }} />);
		cy.get('.game-card').should('have.class', 'is-final');
		cy.get('.game-card-ps-score').should('have.text', '91 / 100');
	});

	it('opens to a screen that only gives up the score when asked', () => {
		(globalThis as { browser?: unknown }).browser = { runtime: { sendMessage: cy.stub().as('send').resolves() } };
		mountView(hidden);
		cy.get('.gd-poster').should('contain.text', en.detail.final).and('contain.text', '91 / 100');
		cy.get('.gd-bar-score').should('not.exist');
		cy.contains('button', en.dvr.showScore).click();
		cy.get('@send').should('have.been.calledWithExactly', { type: 'SHOW_SCORE', gameId: 'h1' });
		cy.contains('button', en.detail.back).click();
		cy.get('@back').should('have.been.calledOnce');
	});
});
