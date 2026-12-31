import { useEffect, useState } from 'react';
import GameDetailView from '../../../entrypoints/popup/components/gameDetailView';
import type { CatchUp, CatchUpPlay, Game } from '@arenaswap/core/types';

const hockey = (overrides: Partial<Game> = {}): Game => ({
	id: 'tor-bos',
	league: 'nhl',
	sportType: 'hockey',
	status: 'in',
	period: 3,
	clockSeconds: 1000,
	homeTeam: { id: '10', name: 'Toronto Maple Leafs', abbreviation: 'TOR', score: 3, color: '#00205B' },
	awayTeam: { id: '1', name: 'Boston Bruins', abbreviation: 'BOS', score: 2, color: '#FFB81C' },
	...overrides,
});

const goal = (over: Partial<CatchUpPlay>): CatchUpPlay => ({ teamId: '10', homeScore: 1, awayScore: 0, kind: 'goal', points: 1, period: 2, clock: '10:00', ...over });

const awayFromIt: CatchUp = {
	gameId: 'tor-bos',
	from: { home: 1, away: 1 },
	to: { home: 3, away: 2 },
	plays: [
		goal({ teamId: '1', homeScore: 1, awayScore: 2, scorer: 'Pastrňák', clock: '15:37', swing: true }),
		goal({ homeScore: 2, awayScore: 2, scorer: 'Matthews', period: 3, clock: '18:50', swing: true }),
		goal({ homeScore: 3, awayScore: 2, scorer: 'Nylander', period: 3, clock: '17:02', swing: true }),
	],
	more: 2,
};

let sendMessage: sinon.SinonStub;

const detail = (game: Game, catchUp: CatchUp | null) => (
	<GameDetailView
		game={game}
		excitementResult={undefined}
		scoreHistory={[]}
		powerScoreHistory={[]}
		proTipsEnabled={false}
		gameBoosts={{}}
		bettingPrefs={{ bettingEnabled: false }}
		weatherPrefs={{ temperatureUnit: 'F' }}
		decorationPrefs={{ holidayDecorationsEnabled: false, holidaySnowEnabled: false, holidayLightsEnabled: false, holidayLeavesEnabled: false, holidayChristmasEnabled: false, holidayBuntingEnabled: false, holidayFireworksEnabled: false, holidayBowlsEnabled: false }}
		onSetGameBoost={() => {}}
		onBack={() => {}}
		catchUp={catchUp}
	/>
);

let deliver: (catchUp: CatchUp | null) => void;

const LiveDetail = ({ initial }: { initial: CatchUp | null }) => {
	const [catchUp, setCatchUp] = useState(initial);
	useEffect(() => { deliver = setCatchUp; }, []);
	return detail(hockey(), catchUp);
};

const lines = () => cy.get('.gd-play-panel').first().find('li').then(($items: JQuery<HTMLElement>) => [...$items].map(item => item.textContent));

describe('Since You Left in the detail screen', () => {
	beforeEach(() => {
		cy.viewport(320, 560);
		sendMessage = cy.stub().resolves(undefined);
		(globalThis as { browser?: unknown }).browser = { runtime: { sendMessage } };
	});

	it('leads the Overview tab with the plays you missed, the score after each in the hero\'s order and how many more', () => {
		cy.mount(detail(hockey(), awayFromIt));
		cy.get('.gd-play-panel').first().find('.gd-play-heading').should('have.text', 'Since You Left');
		lines().should('deep.equal', [
			'BOS goal, Pastrňák, P2 15:372–1',
			'TOR goal, Matthews, P3 18:502–2',
			'TOR goal, Nylander, P3 17:022–3',
			'+2 more',
		]);
		cy.get('.gd-play-panel').first().find('.gd-dueup-line').first().should('have.text', '2–1');
	});

	it('keeps the list after it is marked seen, and replaces it on a second return', () => {
		cy.mount(<LiveDetail initial={awayFromIt} />);
		lines().should('have.length', 4);
		cy.then(() => deliver(null));
		lines().should('have.length', 4);

		const second: CatchUp = { ...awayFromIt, from: { home: 3, away: 2 }, to: { home: 4, away: 2 }, plays: [goal({ homeScore: 4, awayScore: 2, scorer: 'Tavares', period: 3, clock: '05:00' })], more: 0 };
		cy.then(() => deliver(second));
		cy.contains('.gd-play-panel li', 'Tavares').should('exist');
		lines().should('have.length', 1);
	});

	it('draws each play under the colour of the team that scored, and the count under none', () => {
		cy.mount(detail(hockey(), awayFromIt));
		cy.get('.gd-play-panel').first().find('li').then(($items: JQuery<HTMLElement>) => {
			const [bruins, leafs, , more] = [...$items];
			expect(bruins).to.have.class('has-accent');
			expect(getComputedStyle(bruins!).borderLeftColor).to.not.equal(getComputedStyle(leafs!).borderLeftColor);
			expect(more).to.not.have.class('has-accent');
		});
	});

	it('gives basketball one tally line under the side that outscored the other', () => {
		const nba = hockey({ league: 'nba', sportType: 'basketball', homeTeam: { id: 'h', name: 'Knicks', abbreviation: 'NYK', score: 64 }, awayTeam: { id: 'a', name: 'Celtics', abbreviation: 'BOS', score: 56 } });
		cy.mount(detail(nba, { gameId: 'tor-bos', from: { home: 50, away: 50 }, to: { home: 64, away: 56 }, plays: [], more: 0, leadChanges: 2 }));
		lines().should('deep.equal', ['NYK 14–6 · 2 lead changes']);
		cy.get('.gd-play-panel').first().find('li').should('have.class', 'has-accent');
	});

	it('marks the list seen as soon as you open it, and keeps it on screen after the background clears it', () => {
		cy.mount(<LiveDetail initial={awayFromIt} />);
		cy.wrap(sendMessage).should('have.been.calledWith', { type: 'CATCH_UP_SEEN', gameId: 'tor-bos' });
		cy.then(() => deliver(null));
		cy.get('.gd-play-heading').first().should('have.text', 'Since You Left');
	});

	it('shows nothing for a game you never left, or for another game\'s list', () => {
		cy.mount(detail(hockey(), null));
		cy.contains('.gd-play-heading', 'Since You Left').should('not.exist');
		cy.mount(detail(hockey({ id: 'other' }), awayFromIt));
		cy.contains('.gd-play-heading', 'Since You Left').should('not.exist');
		cy.wrap(sendMessage).should('not.have.been.called');
	});

	it('fits the narrow popup without wrapping the score or scrolling sideways', () => {
		const longNames: CatchUp = { ...awayFromIt, plays: awayFromIt.plays.map(play => ({ ...play, scorer: 'Bangoura-Hernández de la Fuente' })) };
		cy.mount(detail(hockey(), longNames));
		cy.get('.gd-play-panel').first().find('.gd-dueup-line').each(($score: JQuery<HTMLElement>) => {
			expect($score[0]!.getClientRects().length, 'the score stays on one line').to.equal(1);
		});
		cy.get('.game-detail-shell').then(([shell]: JQuery<HTMLElement>) => {
			expect(shell.scrollWidth, 'no sideways scroll').to.be.at.most(shell.clientWidth);
		});
	});
});
