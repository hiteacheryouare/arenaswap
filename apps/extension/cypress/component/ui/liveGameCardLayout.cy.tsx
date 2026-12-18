import LiveGameCard from '@arenaswap/ui/src/components/liveGameCard';
import type { Game, PowerScoreResult } from '@arenaswap/core/types';

const popupWidth = 320;

const nflGame: Game = {
	id: 'g1',
	status: 'in',
	league: 'nfl',
	sportType: 'football',
	period: 3,
	clockSeconds: 421,
	homeTeam: { id: 'h', name: 'Arizona Cardinals', abbreviation: 'ARI', score: 24 },
	awayTeam: { id: 'a', name: 'Carolina Panthers', abbreviation: 'CAR', score: 21 },
	downDistance: '2nd & 11',
	fieldPosition: 'ARI 34',
};

const result: PowerScoreResult = {
	gameId: 'g1', total: 42, closeness: 10, lateGame: 8, momentum: 6,
	leadChanges: 4, comeback: 0, favoriteBonus: 0, favoriteTeamCount: 0,
	reason: 'Close game',
};

const defaultProps = {
	excitementResult: result,
	favoriteTeamIds: new Set<string>(),
	onToggleFavoriteTeam: () => {},
	onOpenGameDetail: () => {},
	bettingPrefs: { bettingEnabled: false },
};

const mountAtPopupWidth = (game: Game) => {
	cy.viewport(popupWidth, 600);
	cy.mount(
		<div style={{ width: `${popupWidth}px` }}>
			<LiveGameCard {...defaultProps} game={game} />
		</div>,
	);
	cy.document().its('fonts.ready');
};

describe('liveGameCard wide content', () => {
	it('stays inside the popup card: the widest down and distance, the widest ranks, the timeouts and the crest placeholders', () => {
		const edges: [string, string][] = [['3rd & Goal', 'WSH 50'], ['1st & 10', 'WSH 50']];
		edges.forEach(([downDistance, fieldPosition]) => {
			mountAtPopupWidth({ ...nflGame, downDistance, fieldPosition });

			cy.get('.game-card').should($card => {
				expect($card[0].getBoundingClientRect().width, 'card width').to.equal(popupWidth);
			});

			cy.get('.game-card-center').should($center => {
				const el = $center[0];
				expect(el.scrollWidth, 'centre column does not overflow').to.be.at.most(el.clientWidth);

				const lines = el.querySelectorAll<HTMLElement>('.game-period');
				const line = lines[lines.length - 1]!;
				const scoreRow = el.querySelector<HTMLElement>('.game-score-row')!;
				expect(line.textContent).to.equal(`${downDistance} at ${fieldPosition}`);
				expect(
					line.getBoundingClientRect().width,
					'the line stays within the score row above it, so it never sets the column width',
				).to.be.at.most(scoreRow.getBoundingClientRect().width);
			});
		});

		mountAtPopupWidth({
			...nflGame,
			league: 'ncaaf',
			homeTeam: { id: 'h', name: 'Tennessee Volunteers', abbreviation: 'TENN', score: 24, rank: 15 },
			awayTeam: { id: 'a', name: 'Michigan Wolverines', abbreviation: 'MICH', score: 21, rank: 19 },
		});
		cy.get('.game-card').should($card => {
			expect($card[0].getBoundingClientRect().width, 'card width').to.equal(popupWidth);
		});
		cy.get('.game-card-matchup').should($row => {
			const el = $row[0];
			expect(el.scrollWidth, 'matchup row does not overflow').to.be.at.most(el.clientWidth);
		});
		cy.get('.team-abbreviation').should($labels => {
			expect($labels).to.have.length(2);
			$labels.each((_, el) => {
				expect(el.scrollWidth, 'the tricode and its rank are not clipped').to.be.at.most(el.clientWidth);
			});
		});
		cy.get('.team-rank').should('have.length', 2).first().should('have.text', '#19');

		mountAtPopupWidth({
			...nflGame,
			homeTeam: { ...nflGame.homeTeam, timeouts: 2 },
			awayTeam: { ...nflGame.awayTeam, timeouts: 0 },
		});
		cy.get('.game-card').then($card => {
			const card = $card[0].getBoundingClientRect();
			cy.get('[data-team-star="true"]').each($star => {
				const star = $star[0].getBoundingClientRect();
				expect(star.bottom, 'star stays inside the card').to.be.at.most(card.bottom);
			});
		});

		mountAtPopupWidth(nflGame);
		cy.get('.team-crest').should('have.length', 2).each($crest => {
			expect($crest.attr('data-crest-state')).to.equal('missing');
			const box = $crest[0].getBoundingClientRect();
			expect(box.width, 'crest width').to.equal(64);
			expect(box.height, 'crest height').to.equal(64);
		});
		cy.get('.team-crest').first().should('have.text', 'CAR');
	});
});

const face = (el: HTMLElement) => getComputedStyle(el).fontFamily.split(',')[0]!.replace(/["']/g, '');

describe('liveGameCard faces', () => {
	it('keeps only the clock in Lekton', () => {
		mountAtPopupWidth(nflGame);
		cy.get('.game-clock').should($el => expect(face($el[0]!), 'clock').to.equal('Lekton'));
		cy.get('.game-period').should($lines => {
			expect($lines).to.have.length(2);
			$lines.each((_, el) => {
				expect(face(el), el.textContent ?? '').to.equal('DM Sans');
			});
		});
	});
});

describe('liveGameCard PowerScore figures', () => {
	const widthAt = (total: number) => {
		cy.viewport(popupWidth, 600);
		cy.mount(
			<div style={{ width: `${popupWidth}px` }}>
				<LiveGameCard {...defaultProps} excitementResult={{ ...result, total }} game={nflGame} />
			</div>,
		);
		cy.document().its('fonts.ready');
		return cy.get('.game-card-ps-score').then($score => $score[0]!.getBoundingClientRect().width);
	};

	it('holds the same width whatever the score', () => {
		widthAt(11).then(narrow => {
			widthAt(88).then(wide => {
				expect(wide).to.be.closeTo(narrow, 0.01);
			});
		});
	});
});
