import LiveGameCard from '@arenaswap/ui/src/components/liveGameCard';
import type { Game } from '@arenaswap/core/types';

const svg = (body: string) => `data:image/svg+xml;base64,${btoa(
	`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'>${body}</svg>`,
)}`;

// Quirk: Montana: a darker maroon script on Montana maroon, which the feed also draws in white for that maroon.
// Penn State: a white lion on navy, which reads, so its own art for navy is never asked for.
const montanaMaroon = '#751D4A';
const mutedGriz = svg(`<path d='M6 40 Q20 8 34 30 T60 24 L58 46 Q30 58 6 40 Z' fill='#5E1239'/>`);
const whiteGriz = svg(`<path d='M6 40 Q20 8 34 30 T60 24 L58 46 Q30 58 6 40 Z' fill='#FFFFFF'/>`);
const pennStateNavy = '#061440';
const whiteLion = svg(`<circle cx='32' cy='32' r='24' fill='#FFFFFF'/>`);
const navyArt = svg(`<rect x='8' y='8' width='48' height='48' fill='#FFD700'/>`);

const game = {
	id: 'g1',
	status: 'in',
	league: 'ncaaf',
	sportType: 'football',
	period: 2,
	awayTeam: { id: 'a', name: 'Montana Grizzlies', nickname: 'Grizzlies', color: montanaMaroon, abbreviation: 'MONT', score: 14, logo: mutedGriz, onColorLogos: { primary: whiteGriz } },
	homeTeam: { id: 'h', name: 'Penn State Nittany Lions', nickname: 'Nittany Lions', color: pennStateNavy, abbreviation: 'PSU', score: 10, logo: whiteLion, onColorLogos: { primary: navyArt } },
} as unknown as Game;

const crestSources = () => cy.get('.game-card .team-crest .avatar-img').then($imgs => [...$imgs].map(img => img.getAttribute('src')));

describe('a crest lost in its own team colour', () => {
	beforeEach(() => {
		cy.mount(
			<div className='popup-container d-flex flex-column'>
				<LiveGameCard
					game={game}
					excitementResult={undefined}
					favoriteTeamIds={new Set<string>()}
					onToggleFavoriteTeam={() => {}}
					onOpenGameDetail={() => {}}
					bettingPrefs={{ bettingEnabled: false }}
				/>
			</div>,
		);
		cy.get('.game-card .team-crest').should('have.length', 2)
			.each($crest => cy.wrap($crest).should('have.attr', 'data-crest-state', 'loaded'));
	});

	it('swaps to ESPN\'s art for that colour', () => {
		crestSources().should(sources => {
			expect(sources).to.include(whiteGriz);
			expect(sources).not.to.include(mutedGriz);
		});
	});

	it('keeps the crest that already reads, even with art on offer', () => {
		crestSources().should(sources => {
			expect(sources).to.include(whiteLion);
			expect(sources).not.to.include(navyArt);
		});
	});
});
