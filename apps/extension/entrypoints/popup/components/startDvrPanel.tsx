import { i18n } from '#i18n';
import type { ExtensionMessage, Game } from '@arenaswap/core/types';

interface startDvrPanelProps {
	game: Game;
	onStart?: (game: Game) => void;
}

const cancelDvr = (gameId: string) => {
	void browser.runtime.sendMessage({ type: 'CANCEL_DVR', gameId } satisfies ExtensionMessage).catch(() => {});
};

const explainerOf = ({ dvr, status }: Game) => {
	if (!dvr) return 'dvr.startExplainer';
	return status === 'pre' ? 'dvr.waitingExplainer' : 'dvr.onExplainer';
};

const startDvrPanel = ({ game, onStart }: startDvrPanelProps) => (
	<section className='gd-setup'>
		<div className='gd-setup-heading'>{i18n.t('setup.groupDvr')}</div>
		<div className='gd-setup-row'>
			<span className='gd-setup-explainer'>{i18n.t(explainerOf(game))}</span>
			{game.dvr ? (
				<button type='button' className='btn btn-sm btn-solid theme-accent gd-setup-button' onClick={() => cancelDvr(game.id)}>{i18n.t('dvr.cancel')}</button>
			) : (
				<button type='button' className='btn btn-sm btn-solid theme-primary gd-setup-button' onClick={() => onStart?.(game)}>
					<i className='bi bi-rewind-fill' aria-hidden='true' /> {i18n.t('dvr.start')}
				</button>
			)}
		</div>
	</section>
);

export default startDvrPanel;
