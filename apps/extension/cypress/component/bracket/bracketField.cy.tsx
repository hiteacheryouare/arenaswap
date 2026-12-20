import {
	cfpBracket,
	cfpFavoriteTeamId,
	cfpFiestaId,
	fiestaPreGame,
	mmBracket,
	mmFirstFourId,
	nbaBracket,
	nbaFavoriteTeamId,
	nuggetsWolvesGame,
	stJohnsKansasGame,
} from '../../fixtures/brackets';
import { mountBracket } from '../../fixtures/mountBracket';

const card = (matchupId: string) => cy.get(`[data-matchup="${matchupId}"]`);
const rect = (el: Element) => el.getBoundingClientRect();
const centerY = (el: Element) => rect(el).top + rect(el).height / 2;

const showAllRounds = () => {
	cy.get('.bk-window').trigger('keydown', { key: 'Home' });
	cy.get('.bk-window').trigger('keydown', { key: 'ArrowRight', shiftKey: true });
	cy.get('.bk-window').trigger('keydown', { key: 'ArrowRight', shiftKey: true });
};

describe('label tiers', () => {
	beforeEach(() => {
		mountBracket({ bracket: cfpBracket, origin: fiestaPreGame, focusGameId: cfpFiestaId, favorites: [cfpFavoriteTeamId] });
	});

	it('shows full names, seeds, the date and the bowl at two rounds wide', () => {
		cy.get('.bk-field').should('have.class', 'is-full');
		card(cfpFiestaId).within(() => {
			cy.get('.bk-head').should('have.class', 'is-stacked');
			cy.get('.bk-head > span').first().should('contain.text', '·');
			cy.get('.bk-head > span').last().should('have.text', 'Fiesta Bowl');
			cy.get('.bk-name').then($names => expect([...$names].map(n => n.textContent)).to.deep.equal(['Miami', 'Utah']));
			cy.get('.bk-seed').then($seeds => expect([...$seeds].map(n => n.textContent)).to.deep.equal(['7', '2']));
		});
		cy.get('.bk-window').trigger('keydown', { key: 'Home' });
		card('cfp-r1-0').find('.bk-score').then($scores => expect([...$scores].map(n => n.textContent)).to.deep.equal(['38', '24']));
	});

	it('puts the bowl beside the date at one round wide', () => {
		cy.get('.bk-window').trigger('keydown', { key: 'ArrowLeft', shiftKey: true });
		cy.get('.bk-field').should('have.class', 'is-full');
		card(cfpFiestaId).find('.bk-head').should('not.have.class', 'is-stacked');
	});

	it('switches to abbreviations at three rounds, and drops scores at every round', () => {
		cy.get('.bk-window').trigger('keydown', { key: 'Home' });
		cy.get('.bk-window').trigger('keydown', { key: 'ArrowRight', shiftKey: true });
		cy.get('.bk-field').should('have.class', 'is-short');
		card('cfp-r1-0').within(() => {
			cy.get('.bk-head').should('not.exist');
			cy.get('.bk-name').first().should('have.text', 'TEX');
			cy.get('.bk-score').should('have.length', 2);
		});
		cy.get('.bk-window').trigger('keydown', { key: 'ArrowRight', shiftKey: true });
		cy.get('.bk-field').should('have.class', 'is-tiny');
		card('cfp-r1-0').find('.bk-score').should('not.exist');
	});

	it('keeps every name inside its card at every width', () => {
		for (const presses of [0, 1, 2]) {
			if (presses > 0) cy.get('.bk-window').trigger('keydown', { key: 'ArrowRight', shiftKey: true });
			cy.get('.bk-window').trigger('keydown', { key: 'Home' });
			cy.get('.bk-field').should('not.have.class', 'is-settling');
			cy.get('.bk-card:not([inert]) .bk-row').each($row => {
				const row = rect($row[0]!);
				const name = $row.find('.bk-name')[0];
				if (name) expect(rect(name).right, $row.text()).to.be.at.most(row.right + 0.5);
				expect($row[0]!.scrollWidth, $row.text()).to.be.at.most($row[0]!.clientWidth + 1);
			});
		}
	});
});

describe('byes, TBD and pending slots', () => {
	it('shows a bye with its team and a Bye heading in every tier', () => {
		mountBracket({ bracket: cfpBracket, origin: fiestaPreGame, focusGameId: 'cfp-r1-0' });
		card('cfp-bye-0').within(() => {
			cy.get('.bk-head').should('have.text', 'Bye').and('be.visible');
			cy.get('.bk-row').should('have.length', 1).find('.bk-name').should('have.text', 'Wake Forest');
		});
		card('cfp-bye-0').should('match', 'div');
		showAllRounds();
		card('cfp-bye-0').find('.bk-head').should('have.text', 'Bye').and('be.visible');
	});

	it('writes TBD for a slot nobody has won yet', () => {
		mountBracket({ bracket: cfpBracket, origin: fiestaPreGame, focusGameId: cfpFiestaId });
		card('cfp-orange').find('.bk-row').should('have.length', 2).each($row => {
			expect($row).to.have.class('is-tbd');
			expect($row.find('.bk-name')).to.have.text('TBD');
		});
	});

	it('shows an undecided First Four inside the first-round slot', () => {
		mountBracket({ bracket: mmBracket, origin: stJohnsKansasGame, focusGameId: mmFirstFourId });
		card(mmFirstFourId).find('.bk-row').last().within(() => {
			cy.get('.bk-name').should('have.text', 'TEX / XAV');
			cy.get('.bk-seed').should('have.text', '11');
		});
	});
});

describe('results and favorites', () => {
	it('bolds the winner, dims the loser and halves the loser’s crest', () => {
		mountBracket({ bracket: cfpBracket, origin: fiestaPreGame, focusGameId: 'cfp-r1-0' });
		card('cfp-r1-0').find('.bk-row').first().should('have.class', 'is-win').find('.bk-name').should('have.css', 'font-weight', '700');
		card('cfp-r1-0').find('.bk-row').last().should('have.class', 'is-lose').within(() => {
			cy.get('.bk-name').should('have.css', 'color', 'rgb(124, 135, 148)');
			cy.get('.bk-crest').should('have.css', 'opacity', '0.5');
		});
	});

	it('stars a favorite team with the game list’s star', () => {
		mountBracket({ bracket: cfpBracket, origin: fiestaPreGame, favorites: [cfpFavoriteTeamId] });
		card(cfpFiestaId).find('.bk-row').first().find('.bi-star-fill.bk-fav').should('have.attr', 'aria-label', 'Favorited');
		card(cfpFiestaId).find('.bk-row').last().find('.bk-fav').should('not.exist');
	});

	it('shows series wins and the series dots for a best-of-seven', () => {
		mountBracket({ bracket: nbaBracket, origin: nuggetsWolvesGame, favorites: [nbaFavoriteTeamId] });
		card('nba-r1-6').within(() => {
			cy.get('.bk-score').then($wins => expect([...$wins].map(n => n.textContent)).to.deep.equal(['2', '4']));
			cy.get('.bk-dots .series-dot').should('have.length', 7);
			cy.get('.bk-dots .series-dot.bi-circle-fill').should('have.length', 6);
		});
		card('nba-r3-1').find('.bk-dots .series-dot-empty').should('have.length', 7);
	});
});

describe('connectors', () => {
	it('run from the middle of each pair of feeders to the middle of the matchup they feed', () => {
		mountBracket({ bracket: cfpBracket, origin: fiestaPreGame, focusGameId: 'cfp-r1-0' });
		cy.get('.bk-field').should('not.have.class', 'is-settling');
		cy.get('.bk-link').should('have.length', 4 + 2 + 1);
		cy.get('.bk-card').then($cards => {
			const byId = (id: string) => [...$cards].find(el => el.dataset.matchup === id)!;
			cy.get('.bk-link').first().then($link => {
				const link = rect($link[0]!);
				expect(link.top, 'link top').to.be.closeTo(centerY(byId('cfp-r1-0')), 1);
				expect(link.bottom - 1, 'link bottom').to.be.closeTo(centerY(byId('cfp-bye-0')), 1);
				expect(link.left, 'link start').to.be.closeTo(rect(byId('cfp-r1-0')).right, 1);
			});
			cy.get('.bk-stub').first().then($stub => {
				const stub = rect($stub[0]!);
				expect(stub.top, 'stub height').to.be.closeTo(centerY(byId(cfpBracket.sections[0]!.rounds[1]!.matchups[0]!.id)), 1);
				expect(stub.right, 'stub end').to.be.closeTo(rect(byId(cfpBracket.sections[0]!.rounds[1]!.matchups[0]!.id)).left, 1);
			});
		});
	});

	it('hide with the rounds that leave the window', () => {
		mountBracket({ bracket: cfpBracket, origin: fiestaPreGame, focusGameId: cfpFiestaId });
		cy.get('.bk-link').first().should('have.css', 'opacity', '0');
		card('cfp-r1-0').should('have.attr', 'inert');
		card(cfpFiestaId).should('not.have.attr', 'inert');
	});
});

describe('light theme', () => {
	it('draws the window, cards and connectors from theme tokens', () => {
		mountBracket({ bracket: cfpBracket, origin: fiestaPreGame, focusGameId: cfpFiestaId, theme: 'light' });
		cy.get('.bk-view').should('have.css', 'background-color', 'rgb(255, 255, 255)');
		cy.get('.bk-card').first().should('have.css', 'background-color', 'rgb(243, 245, 248)');
		cy.get('.bk-label.is-in').first().should($label => {
			const [r, g, b] = getComputedStyle($label[0]!).color.match(/\d+/g)!.map(Number);
			expect(r! + g! + b!, 'dark ink on white').to.be.lessThan(150);
		});
		cy.then(() => { document.documentElement.dataset.bsTheme = 'dark'; });
	});
});
