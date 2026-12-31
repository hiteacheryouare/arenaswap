import LiveGameCard from '@arenaswap/ui/src/components/liveGameCard';
import FinalGameCard from '@arenaswap/ui/src/components/finalGameCard';
import type { Game } from '@arenaswap/core/types';
import { makeScore } from '../../support/fixtures';

const narrowestCard = 281;

const nfl: Game = {
	id: 'roomy', league: 'nfl', sportType: 'football', status: 'in', period: 4, clockSeconds: 107,
	awayTeam: { id: 'a', name: 'Dallas Cowboys', abbreviation: 'DAL', score: 24, timeouts: 1 },
	homeTeam: { id: 'h', name: 'Philadelphia Eagles', abbreviation: 'PHI', score: 27, timeouts: 2 },
	venueName: 'Lincoln Financial Field', broadcasts: ['NBC', 'Peacock'], odds: { details: 'PHI -3.5', overUnder: 47.5, provider: { name: 'ESPN BET' } },
};

const cardProps = {
	favoriteTeamIds: new Set<string>(),
	onToggleFavoriteTeam: () => {},
	onOpenGameDetail: () => {},
};

const mountLive = (game: Game, { betting = false, tabAssigned = false } = {}) => {
	cy.viewport(320, 600);
	cy.mount(
		<div style={{ width: `${narrowestCard}px` }}>
			<LiveGameCard {...cardProps} game={game} excitementResult={makeScore(game.id, 88)} bettingPrefs={{ bettingEnabled: betting }} tabAssigned={tabAssigned} />
		</div>,
	);
	cy.document().its('fonts.ready');
};

const inkOf = (el: Element) => {
	const range = document.createRange();
	range.selectNodeContents(el);
	return range.getBoundingClientRect();
};

const overlaps = (one: DOMRect, two: DOMRect) => one.left < two.right && two.left < one.right && one.top < two.bottom && two.top < one.bottom;

const assertClearOfTheCenter = () => {
	cy.get('.game-card').should($card => {
		const card = $card[0]!.getBoundingClientRect();
		const teamRows = [...$card[0]!.querySelectorAll('.team-star-row, .team-abbreviation, .timeout-dots')].map(inkOf);
		const center = [...$card[0]!.querySelectorAll('.game-score-value, .game-clock, .game-period')].map(inkOf);
		expect(Math.min(...teamRows.map(row => row.left)), 'the left team stays on the card').to.be.at.least(card.left + 2);
		expect(Math.max(...teamRows.map(row => row.right)), 'the right team stays on the card').to.be.at.most(card.right - 2);
		expect(teamRows.some(row => center.some(line => overlaps(row, line))), 'a team touches the score or clock').to.equal(false);
	});
};

describe('a card with a lot to say', () => {
	it('moves the star beside the name and PowerScore into the tab plate, and leaves a quiet card alone', () => {
		mountLive(nfl);
		cy.get('.game-card').should('have.class', 'is-roomy');
		cy.get('.team-star-row').should('have.length', 2).each(row => expect(row.find('.team-abbreviation')).to.have.length(1));
		cy.get('.game-card-footer .game-card-ps-bar-row').should('exist');

		mountLive({ ...nfl, league: 'mlb', sportType: 'baseball', awayTeam: { ...nfl.awayTeam, timeouts: undefined }, homeTeam: { ...nfl.homeTeam, timeouts: undefined } });
		cy.get('.game-card').should('not.have.class', 'is-roomy');
		cy.get('.team-star-row').should('not.exist');
		cy.get('.game-card > .game-card-ps-bar-row').should('exist');
	});

	it('holds its height while the facts it shows change', () => {
		const heights: number[] = [];
		const measure = () => cy.get('.game-card').then($card => { heights.push($card[0]!.getBoundingClientRect().height); });
		mountLive({ ...nfl, period: 1 }, { betting: true });
		cy.get('.timeout-dots').should('not.exist');
		measure();
		mountLive(nfl, { betting: true });
		cy.get('.timeout-dots').should('have.length', 2);
		cy.get('.game-meta-venue').should('not.exist');
		measure();
		mountLive(nfl, { betting: true, tabAssigned: true });
		cy.get('.game-meta-networks').should('not.exist');
		measure().then(() => expect(Math.max(...heights) - Math.min(...heights)).to.be.at.most(6));
	});

	it('keeps the widest names, ranks and scores clear of each other', () => {
		const names: [string, number, string, number][] = [['UCONN', 12, 'MARQ', 14], ['MICH', 19, 'TENN', 15], ['STONEHILL', 16, 'TAMUCC', 25]];
		names.forEach(([away, awayRank, home, homeRank]) => {
			mountLive({
				...nfl, league: 'ncaab', sportType: 'basketball', period: 2,
				awayTeam: { ...nfl.awayTeam, abbreviation: away, rank: awayRank, score: 88, timeouts: 4 },
				homeTeam: { ...nfl.homeTeam, abbreviation: home, rank: homeRank, score: 86, timeouts: 4 },
			});
			cy.get('.team-abbreviation').first().should('contain.text', away);
			assertClearOfTheCenter();
		});
	});

	it('gives a long venue and network list one line each, dropping whole names from the end', () => {
		mountLive({
			...nfl, neutralSite: true, venueName: 'Northwestern Medicine Field at Martin Stadium', venueLocation: 'San Nicolás de los Garza, Mexico',
			broadcasts: ['ESPN+', 'Scripps Sports', 'KONG', 'KING 5', 'KHN', 'Prime Video (Local)'],
		});
		cy.get('.game-meta-venue, .game-meta-networks').should('have.length', 2).each(([line]: JQuery<HTMLElement>) => {
			const box = line!.getBoundingClientRect();
			expect(box.height, 'one line').to.be.lessThan(16);
			const items = [...line!.querySelectorAll('.game-meta-item')].map(item => item.getBoundingClientRect());
			expect(items[0]!.top, 'the first item shows').to.be.at.least(box.top - 1);
			expect(items.at(-1)!.top, 'the last one is out of sight').to.be.at.least(box.bottom - 1);
			items.forEach(item => expect(item.top < box.bottom - 1 ? item.right <= box.right + 1 : true, 'nothing is cut mid-name').to.equal(true));
		});
	});
});

describe('a round name longer than the card', () => {
	it('wraps inside it', () => {
		cy.viewport(320, 600);
		cy.mount(
			<div style={{ width: `${narrowestCard}px` }}>
				<FinalGameCard
					{...cardProps}
					bettingPrefs={{ bettingEnabled: false }}
					excitementResult={undefined}
					game={{ ...nfl, status: 'post', isPostseason: true, postseasonLabel: '2nd Leg · Tied on aggregate · Guadalajara advanced for being the higher seed' }}
				/>
			</div>,
		);
		cy.document().its('fonts.ready');
		cy.get('.game-postseason-label').should($label => {
			const card = $label[0]!.closest('.game-card')!.getBoundingClientRect();
			const ink = inkOf($label[0]!);
			expect(ink.right).to.be.at.most(card.right - 8);
			expect(ink.left).to.be.at.least(card.left + 8);
		});
	});
});
