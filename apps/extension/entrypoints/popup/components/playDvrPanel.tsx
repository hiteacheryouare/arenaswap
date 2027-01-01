import { useState } from 'react';
import { i18n } from '#i18n';
import type { Browser } from 'wxt/browser';
import { startOfPeriod } from '@arenaswap/core';
import type { DvrMoment, Game, TabRegistration } from '@arenaswap/core/types';
import { playDvr, showScore } from '../../../utils/dvrMessages';
import { describeMoment } from '../../../utils/dvrMoment';
import DvrClockForm from './dvrClockForm';
import TabAssignSelect, { matchupLabel } from './tabAssignSelect';

export interface dvrTabs {
	openTabs: Browser.tabs.Tab[];
	registry: TabRegistration[];
	standbyStreamTabId: number | null;
	onRegistryChange: (updated: TabRegistration[]) => void;
	formatTabLabel: (tab: Browser.tabs.Tab) => string;
}

interface playDvrPanelProps {
	game: Game;
	tabs?: dvrTabs;
}

const playDvrPanel = ({ game, tabs }: playDvrPanelProps) => {
	const [draft, setDraft] = useState<TabRegistration[] | null>(null);
	const [stage, setStage] = useState<'ready' | 'preparing' | 'failed'>('ready');

	const play = async (moment: DvrMoment) => {
		setStage('preparing');
		const isPlaying = await playDvr(game.id, moment);
		if (!isPlaying) {
			setStage('failed');
			return;
		}
		if (draft) tabs?.onRegistryChange(draft);
		setStage('ready');
	};

	return (
		<section className='gd-setup'>
			<div className='gd-setup-heading'>{i18n.t('dvr.readyHeading')}</div>
			{stage === 'failed' ? (
				<div className='gd-setup-row' role='alert'><span className='gd-setup-explainer'>{i18n.t('dvr.cantPlay')}</span></div>
			) : (
				<>
					{game.dvrFrom && (
						<div className='gd-setup-row'>
							<span className='gd-setup-explainer'>{i18n.t('dvr.startsLate', { moment: describeMoment(game, game.dvrFrom, i18n.t) })}</span>
						</div>
					)}
					{tabs && (
						<div className='gd-setup-row'>
							<span className='gd-setup-explainer'>{i18n.t('dvr.where')}</span>
							<TabAssignSelect
								gameId={game.id}
								matchup={matchupLabel(game)}
								openTabs={tabs.openTabs}
								registry={draft ?? tabs.registry}
								onChange={setDraft}
								formatTabLabel={tabs.formatTabLabel}
								standbyStreamTabId={tabs.standbyStreamTabId}
								unassignedLabel={i18n.t('dvr.onTv')}
							/>
						</div>
					)}
					<DvrClockForm
						game={game}
						initial={game.dvrFrom ?? startOfPeriod(game, 1)}
						submitLabel={i18n.t('dvr.play')}
						submitIcon='play-fill'
						busy={stage === 'preparing'}
						onSubmit={moment => void play(moment)}
					/>
				</>
			)}
			{game.scoreHidden && <button type='button' className='btn btn-link gd-show-score' onClick={() => void showScore(game.id)}>{i18n.t('dvr.showScore')}</button>}
		</section>
	);
};

export default playDvrPanel;
