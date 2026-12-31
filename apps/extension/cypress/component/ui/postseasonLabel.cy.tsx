import FinalGameCard from '@arenaswap/ui/src/components/finalGameCard';
import LiveGameCard from '@arenaswap/ui/src/components/liveGameCard';
import PreGameCard from '@arenaswap/ui/src/components/preGameCard';
import type { Game, PowerScoreResult } from '@arenaswap/core/types';

const popupWidth = 320;

const baseGame: Game = {
	id: 'g1',
	status: 'in',
	league: 'nba',
	sportType: 'basketball',
	period: 4,
	clockSeconds: 72,
	homeTeam: { id: 'h', name: 'Home', abbreviation: 'HOM', score: 98 },
	awayTeam: { id: 'a', name: 'Away', abbreviation: 'AWY', score: 98 },
};

const baseResult: PowerScoreResult = {
	gameId: 'g1',
	total: 94,
	closeness: 34,
	lateGame: 31,
	momentum: 18,
	leadChanges: 9,
	comeback: 0,
	favoriteBonus: 0,
	favoriteTeamCount: 0,
	reason: 'Close game',
};

const defaultProps = {
	game: baseGame,
	excitementResult: baseResult,
	favoriteTeamIds: new Set<string>(),
	onToggleFavoriteTeam: () => {},
	onOpenGameDetail: () => {},
	bettingPrefs: { bettingEnabled: false },
};

const mountLive = (game: Game) =>
	cy.mount(
		<div style={{ width: popupWidth, padding: '0.75rem', background: '#0d1117' }}>
			<LiveGameCard {...defaultProps} game={game} />
		</div>,
	);

describe('the postseason label on the live card', () => {
	it('shares the status row with LIVE at no cost in height, keeps ESPN\'s casing and names bowls and preseason', () => {
		const finalsGame: Game = { ...baseGame, isPostseason: true, postseasonRound: 0, postseasonLabel: 'NBA Finals · Game 7' };
		mountLive(finalsGame);
		cy.get('.game-postseason-label').should('have.text', 'NBA Finals · Game 7');
		cy.get('.live-status-label').then($status => {
			cy.get('.game-postseason-label').then($label => {
				const status = $status[0]!.getBoundingClientRect();
				const label = $label[0]!.getBoundingClientRect();
				expect(Math.abs(status.top - label.top)).to.be.lessThan(2);
				expect(label.left).to.be.greaterThan(status.right);
			});
		});

		mountLive(baseGame);
		cy.get('.game-postseason-label').should('not.exist');
		cy.get('.game-card-status-row').should('exist');

		cy.mount(
			<div style={{ width: popupWidth, padding: '0.75rem', background: '#0d1117' }}>
				<div id='plain'><LiveGameCard {...defaultProps} game={baseGame} /></div>
				<div id='labelled'><LiveGameCard {...defaultProps} game={finalsGame} /></div>
			</div>,
		);
		cy.get('#labelled .game-card').should($labelled => {
			const plain = Cypress.$('#plain .game-card')[0]!;
			expect($labelled[0]!.getBoundingClientRect().height).to.equal(plain.getBoundingClientRect().height);
		});

		cy.mount(
			<div className='text-uppercase' style={{ width: popupWidth, padding: '0.75rem', background: '#0d1117' }}>
				<LiveGameCard
					{...defaultProps}
					game={{ ...baseGame, league: 'ncaaf', isPostseason: true, postseasonLabel: 'Cheez-It Citrus Bowl' }}
				/>
			</div>,
		);
		cy.get('.game-postseason-label').should('have.css', 'text-transform', 'none');
		cy.get('.live-status-label').should('have.css', 'text-transform', 'uppercase');
		cy.get('.game-postseason-label').then($label => {
			expect($label[0]!.innerText).to.equal('Cheez-It Citrus Bowl');
		});

		mountLive({ ...baseGame, league: 'ncaaf', isPostseason: true, postseasonRound: undefined, postseasonLabel: "Bush's Boca Raton Bowl" });
		cy.get('.game-postseason-label').should('have.text', "Bush's Boca Raton Bowl");

		mountLive({ ...baseGame, isPreseason: true });
		cy.get('.game-postseason-label').should('have.text', 'Preseason');
		cy.get('.live-status-label').then($live => {
			cy.get('.game-postseason-label').then($label => {
				expect(Math.abs($live[0]!.getBoundingClientRect().top - $label[0]!.getBoundingClientRect().top)).to.be.lessThan(2);
			});
		});
	});

	it('wraps a too-wide label onto its own line instead of truncating it, and never overflows the card at either width', () => {
		const longest = 'Quarterfinal · Rose Bowl Presented by Prudential';
		mountLive({ ...baseGame, league: 'ncaaf', isPostseason: true, postseasonRound: 2, postseasonLabel: longest });
		cy.get('.game-postseason-label').should('have.text', longest);
		cy.get('.live-status-label').then($status => {
			cy.get('.game-postseason-label').then($label => {
				const status = $status[0]!.getBoundingClientRect();
				const el = $label[0]!;
				const label = el.getBoundingClientRect();
				expect(label.top).to.be.greaterThan(status.bottom - 1);
				expect(el.getClientRects()).to.have.length(1);
				expect(el.scrollWidth).to.be.at.most(Math.ceil(label.width));
				expect(el.innerText).to.equal(longest);

				const text = el.ownerDocument.createRange();
				text.selectNodeContents(el);
				const ink = text.getBoundingClientRect();
				const row = el.parentElement!.getBoundingClientRect();
				expect(ink.left - row.left).to.be.closeTo(row.right - ink.right, 1);
			});
		});

		for (const label of ['NBA Finals · Game 7', longest]) {
			mountLive({ ...baseGame, isPostseason: true, postseasonLabel: label });
			cy.get('.game-card').then($card => {
				const card = $card[0]!.getBoundingClientRect();
				cy.get('.game-postseason-label').then($label => {
					const el = $label[0]!.getBoundingClientRect();
					expect(el.right).to.be.at.most(card.right + 0.5);
					expect(el.left).to.be.at.least(card.left - 0.5);
				});
			});
		}
	});
});

describe('the postseason label on the other two card states', () => {
	it('shares the finished card\'s status row, brings its own row to a scheduled card only with a round, and names preseason by sport', () => {
		cy.mount(
			<div style={{ width: popupWidth, padding: '0.75rem', background: '#0d1117' }}>
				<FinalGameCard
					{...defaultProps}
					excitementResult={undefined}
					game={{ ...baseGame, status: 'post', isPostseason: true, postseasonRound: 1, postseasonLabel: 'ALCS · Game 6' }}
				/>
			</div>,
		);
		cy.get('.final-status-label').then($status => {
			cy.get('.game-postseason-label').then($label => {
				expect(Math.abs($status[0]!.getBoundingClientRect().top - $label[0]!.getBoundingClientRect().top)).to.be.lessThan(2);
			});
		});

		const scheduled: Game = { ...baseGame, status: 'pre', startTime: '2026-10-28T23:08Z' };
		cy.mount(
			<div style={{ width: popupWidth, padding: '0.75rem', background: '#0d1117' }}>
				<PreGameCard {...defaultProps} excitementResult={undefined} game={scheduled} />
			</div>,
		);
		cy.get('.game-card-status-row').should('not.exist');

		cy.mount(
			<div style={{ width: popupWidth, padding: '0.75rem', background: '#0d1117' }}>
				<PreGameCard
					{...defaultProps}
					excitementResult={undefined}
					game={{ ...scheduled, isPostseason: true, postseasonRound: 0, postseasonLabel: 'World Series · Game 7' }}
				/>
			</div>,
		);
		cy.get('.game-card-status-row').should('exist');
		cy.get('.game-postseason-label').should('have.text', 'World Series · Game 7');

		const mountFinal = (game: Game) =>
			cy.mount(
				<div style={{ width: popupWidth, padding: '0.75rem', background: '#0d1117' }}>
					<FinalGameCard {...defaultProps} excitementResult={undefined} game={game} />
				</div>,
			);
		mountFinal({ ...baseGame, league: 'mlb', sportType: 'baseball', status: 'post', period: 9, isPreseason: true });
		cy.get('.game-postseason-label').should('have.text', 'Spring Training');

		mountFinal({ ...baseGame, status: 'post', isPreseason: false });
		cy.get('.game-postseason-label').should('not.exist');

		cy.mount(
			<div style={{ width: popupWidth, padding: '0.75rem', background: '#0d1117' }}>
				<PreGameCard {...defaultProps} excitementResult={undefined} game={{ ...baseGame, league: 'nhl', sportType: 'hockey', status: 'pre', startTime: '2026-10-04T23:00Z', isPreseason: true }} />
			</div>,
		);
		cy.get('.game-card-status-row').should('exist');
		cy.get('.game-postseason-label').should('have.text', 'Preseason');
	});
});
