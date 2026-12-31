import type { Game, ResolvedTheme } from '@arenaswap/core/types';
import { createFavoriteTeamKey } from '@arenaswap/core/constants';
import type { Bracket } from '@arenaswap/sideline';
import { BracketScreen } from '../../entrypoints/popup/components/bracket/bracketView';
import type { bracketLoad } from '../../entrypoints/popup/components/useBracket';

interface mountBracketOptions {
	bracket?: Bracket;
	load?: bracketLoad;
	origin: Game;
	focusGameId?: string;
	games?: Game[];
	favorites?: string[];
	theme?: ResolvedTheme;
}

export const mountBracket = ({ bracket, load, origin, focusGameId = origin.id, games = [origin], favorites = [], theme = 'dark' }: mountBracketOptions) => {
	const onOpenGame = cy.stub().as('openGame');
	const onClose = cy.stub().as('close');
	const onRetry = cy.stub().as('retry');
	cy.viewport(320, 560);
	cy.then(() => { document.documentElement.dataset.bsTheme = theme; });
	cy.mount(
		<div className='popup-root' style={{ width: 320, height: 560 }}>
			<BracketScreen
				game={origin}
				focusGameId={focusGameId}
				games={games}
				favoriteTeamIds={new Set(favorites.map(id => createFavoriteTeamKey(origin.league, id)))}
				leagueLogos={{}}
				theme={theme}
				onOpenGame={onOpenGame}
				onClose={onClose}
				load={load ?? (bracket ? { status: 'ready', bracket } : { status: 'loading' })}
				onRetry={onRetry}
			/>
		</div>,
	);
	return cy.document().then(doc => doc.fonts.load('600 0.68rem "DM Sans"'));
};

// Quirk: without its wait for animations, Cypress can fire two presses before React renders the first; a 0 ms wait lets it.
export const pressOnWindow = (keys: { key: string; shiftKey?: boolean }) => cy.get('.bk-window').trigger('keydown', { ...keys, waitForAnimations: false }).wait(0);

export const trackCell = (index: number) => cy.get('.bk-track').then($track => {
	const box = $track[0]!.getBoundingClientRect();
	const count = $track.find('.bk-cell').length;
	const offsetX = (box.width / count) * (index + 0.5);
	return { x: box.left + offsetX, y: box.top + box.height / 2, offsetX, offsetY: box.height / 2, width: box.width / count };
});
