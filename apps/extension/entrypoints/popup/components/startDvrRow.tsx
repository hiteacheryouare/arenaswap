import { i18n } from '#i18n';
import type { ExtensionMessage, Game } from '@arenaswap/core/types';

interface startDvrRowProps {
	game: Game;
	onStart?: (gameId: string) => void;
}

const cancelDvr = (gameId: string) => {
	void browser.runtime.sendMessage({ type: 'CANCEL_DVR', gameId } satisfies ExtensionMessage).catch(() => {});
};

const startDvrRow = ({ game, onStart }: startDvrRowProps) => (
	<div className='gd-setup-row'>
		<span className='gd-setup-explainer'>{i18n.t(game.dvr ? 'dvr.onExplainer' : 'dvr.startExplainer')}</span>
		{game.dvr ? (
			<button type='button' className='btn btn-sm btn-solid theme-accent gd-setup-button' onClick={() => cancelDvr(game.id)}>{i18n.t('dvr.cancel')}</button>
		) : (
			<button type='button' className='btn btn-sm btn-solid theme-primary gd-setup-button' onClick={() => onStart?.(game.id)}>
				<i className='bi bi-rewind-fill' aria-hidden='true' /> {i18n.t('dvr.start')}
			</button>
		)}
	</div>
);

export default startDvrRow;
