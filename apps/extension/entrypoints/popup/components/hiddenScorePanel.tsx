import { i18n } from '#i18n';
import type { Game } from '@arenaswap/core/types';
import { showScore } from '../../../utils/dvrMessages';

const hiddenScorePanel = ({ game }: { game: Game }) => (
	<section className='gd-setup'>
		<div className='gd-setup-heading'>{i18n.t('dvr.hiddenHeading')}</div>
		<div className='gd-setup-row'><span className='gd-setup-explainer'>{i18n.t(game.dvr ? 'dvr.cantPlay' : 'dvr.hiddenExplainer')}</span></div>
		<button type='button' className='btn btn-link gd-show-score' onClick={() => void showScore(game.id)}>{i18n.t('dvr.showScore')}</button>
	</section>
);

export default hiddenScorePanel;
