import type { Game } from '@arenaswap/core/types';
import GameDetailView from '../../../entrypoints/popup/components/gameDetailView';
import { fiestaLiveGame, fiestaPreGame } from '../../fixtures/brackets';

const decorationsOff = { holidayDecorationsEnabled: false, holidaySnowEnabled: false, holidayLightsEnabled: false, holidayLeavesEnabled: false, holidayChristmasEnabled: false, holidayBuntingEnabled: false, holidayFireworksEnabled: false, holidayBowlsEnabled: false };

const mountDetail = (game: Game, withBracket: boolean) => {
	const onOpenBracket = cy.stub().as('openBracket');
	cy.viewport(320, 560);
	cy.clock(new Date('2026-12-30T12:00:00Z').getTime(), ['Date']);
	cy.mount(
		<div className='popup-root' style={{ width: 320, height: 560 }}>
			<GameDetailView
				game={game}
				excitementResult={undefined}
				scoreHistory={[]}
				powerScoreHistory={[]}
				proTipsEnabled={false}
				gameBoosts={{}}
				bettingPrefs={{ bettingEnabled: false }}
				weatherPrefs={{ temperatureUnit: 'F' }}
				decorationPrefs={decorationsOff}
				onSetGameBoost={() => {}}
				onBack={() => {}}
				onOpenBracket={withBracket ? onOpenBracket : undefined}
			/>
		</div>,
	);
};

describe('the hero’s bracket button', () => {
	it('turns the poster’s round name into a button at the foot of the hero', () => {
		mountDetail(fiestaPreGame, true);
		cy.get('.gd-poster .gd-hero-title').should('not.exist');
		cy.get('.gd-poster .gd-hero-bracket')
			.should('have.text', 'Quarterfinal · Vrbo Fiesta Bowl')
			.and('have.attr', 'aria-label', 'Quarterfinal · Vrbo Fiesta Bowl: open the bracket')
			.then($button => {
				expect($button.parent().children().last()[0]).to.equal($button[0]);
				expect($button.find('.bi-diagram-2')).to.have.length(1);
			})
			.click();
		cy.get('@openBracket').should('have.been.calledOnce');
	});

	it('moves the scoreboard hero’s round name from the top to the foot', () => {
		mountDetail(fiestaLiveGame, true);
		cy.get('.gd-hero-live .gd-hero-title').should('not.exist');
		cy.get('.gd-hero-live').children().last().should('have.class', 'gd-hero-bracket').and('have.text', 'Quarterfinal · Vrbo Fiesta Bowl');
	});

	it('keeps the white label on the dark plate and centred in the hero', () => {
		mountDetail(fiestaLiveGame, true);
		cy.get('.gd-hero-bracket').should('have.css', 'color', 'rgb(255, 255, 255)').and('have.css', 'border-radius', '999px').then($button => {
			const button = $button[0]!.getBoundingClientRect();
			const hero = $button.parent()[0]!.getBoundingClientRect();
			expect(button.left - hero.left, 'centred').to.be.closeTo(hero.right - button.right, 1);
		});
	});

	it('stays plain text at the top without a bracket to open', () => {
		mountDetail(fiestaPreGame, false);
		cy.get('.gd-hero-bracket').should('not.exist');
		cy.get('.gd-poster .gd-hero-title').should('have.text', 'Quarterfinal · Vrbo Fiesta Bowl');
		mountDetail(fiestaLiveGame, false);
		cy.get('.gd-hero-bracket').should('not.exist');
		cy.get('.gd-hero-live').children().first().should('have.class', 'gd-hero-title');
	});
});

const scrollHeroAway = () => {
	cy.get('.game-detail-shell').then($shell => {
		const filler = document.createElement('div');
		filler.style.height = '800px';
		$shell[0]!.append(filler);
	});
	cy.get('.game-detail-shell').scrollTo(0, 320);
};

describe('the bar’s bracket button', () => {
	it('keeps a live game’s clock under the score, clear of both crests and the button', () => {
		mountDetail(fiestaLiveGame, true);
		scrollHeroAway();
		cy.get('.gd-bar-compact').should('have.css', 'opacity', '1');
		cy.get('.gd-bar-status').should($status => {
			const header = $status[0]!.closest('.game-detail-header')!;
			const status = $status[0]!.getBoundingClientRect();
			const matchup = header.querySelector('.gd-bar-compact')!.getBoundingClientRect();
			expect(status.top, 'below the score').to.be.at.least(matchup.bottom - 1);
			expect(status.bottom, 'inside the bar').to.be.at.most(header.getBoundingClientRect().bottom);
			expect((status.left + status.right) / 2, 'centred on the score').to.be.closeTo((matchup.left + matchup.right) / 2, 1);
		});
	});

	it('fades in with the compact matchup, with the countdown under it', () => {
		mountDetail(fiestaPreGame, true);
		cy.get('.gd-bar-bracket').should('have.attr', 'aria-label', 'Open the bracket').and('have.attr', 'inert');
		cy.get('.gd-bar-bracket').should('have.css', 'opacity', '0');
		scrollHeroAway();
		cy.get('.gd-bar-bracket').should('have.class', 'is-visible').and('have.css', 'opacity', '1');
		cy.get('.gd-bar-bracket').should('not.have.attr', 'inert');
		cy.get('.gd-bar-status').should($status => {
			const matchup = $status[0]!.closest('.game-detail-header')!.querySelector('.gd-bar-compact')!;
			expect($status[0]!.getBoundingClientRect().top, 'countdown below the matchup').to.be.at.least(matchup.getBoundingClientRect().bottom - 1);
		});
		cy.get('.gd-bar-bracket').click();
		cy.get('@openBracket').should('have.been.calledOnce');
	});

	it('is absent without a bracket to open', () => {
		mountDetail(fiestaPreGame, false);
		scrollHeroAway();
		cy.get('.gd-bar-compact').should('have.class', 'is-visible');
		cy.get('.gd-bar-bracket').should('not.exist');
		cy.get('.game-detail-header').should('not.have.class', 'has-bracket');
	});
});
