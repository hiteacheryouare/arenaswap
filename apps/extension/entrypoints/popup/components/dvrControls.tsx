import { useState } from 'react';
import { i18n } from '#i18n';
import { momentOf } from '@arenaswap/core';
import type { Game } from '@arenaswap/core/types';
import { moveDvr, showScore } from '../../../utils/dvrMessages';
import DvrClockForm from './dvrClockForm';

const seekSeconds = 10;

const dvrControls = ({ game }: { game: Game }) => {
	const [isSettingClock, setIsSettingClock] = useState(false);
	const isPaused = game.dvrPaused === true;

	return (
		<section className='gd-setup'>
			<div className='gd-setup-heading'>{i18n.t('setup.groupDvr')}</div>
			{game.dvrFollowing ? <div className='gd-setup-row'><span className='gd-setup-explainer'>{i18n.t('dvr.followingExplainer')}</span></div> : (
				<div className='gd-setup-row'>
					<span className='gd-setup-explainer'>{i18n.t('dvr.controlsExplainer')}</span>
					<button type='button' className='btn btn-sm btn-solid theme-accent gd-setup-button' aria-label={i18n.t('dvr.back10')} onClick={() => void moveDvr(game.id, { seekSeconds: -seekSeconds })}>
						<i className='bi bi-skip-backward-fill' aria-hidden='true' /> {i18n.t('dvr.tenSeconds')}
					</button>
					<button type='button' className='btn btn-sm btn-solid theme-primary gd-setup-button' aria-label={i18n.t(isPaused ? 'dvr.resume' : 'dvr.pause')} onClick={() => void moveDvr(game.id, { paused: !isPaused })}>
						<i className={`bi bi-${isPaused ? 'play' : 'pause'}-fill`} aria-hidden='true' />
					</button>
					<button type='button' className='btn btn-sm btn-solid theme-accent gd-setup-button' aria-label={i18n.t('dvr.forward10')} onClick={() => void moveDvr(game.id, { seekSeconds })}>
						<i className='bi bi-skip-forward-fill' aria-hidden='true' /> {i18n.t('dvr.tenSeconds')}
					</button>
				</div>
			)}
			{isSettingClock ? (
				<DvrClockForm
					game={game}
					initial={momentOf(game)}
					submitLabel={i18n.t('dvr.setClock')}
					onSubmit={moment => {
						void moveDvr(game.id, { moment });
						setIsSettingClock(false);
					}}
				/>
			) : (
				<div className='gd-setup-row'>
					<span className='gd-setup-explainer'>{i18n.t('dvr.lostPlace')}</span>
					<button type='button' className='btn btn-sm btn-solid theme-accent gd-setup-button' onClick={() => setIsSettingClock(true)}>{i18n.t('dvr.setClock')}</button>
				</div>
			)}
			<button type='button' className='btn btn-link gd-show-score' onClick={() => void showScore(game.id)}>{i18n.t('dvr.showScore')}</button>
		</section>
	);
};

export default dvrControls;
