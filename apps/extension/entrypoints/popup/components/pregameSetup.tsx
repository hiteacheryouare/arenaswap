import { i18n } from '#i18n';
import type { Browser } from 'wxt/browser';
import type { Game, TabRegistration } from '@arenaswap/core/types';
import GameBoostInput from './gameBoostInput';
import TabAssignSelect, { matchupLabel } from './tabAssignSelect';
import ChannelNextRow, { channelNextFor } from './channelNextRow';
import { startPhraseKey } from './gameStartPhrase';

interface pregameSetupProps {
	game: Game;
	games: readonly Game[];
	currentBoost: number;
	openTabs: Browser.tabs.Tab[];
	registry: TabRegistration[];
	onSetGameBoost: (gameId: string, boost: number) => void;
	onRegistryChange: (updated: TabRegistration[]) => void;
	formatTabLabel: (tab: Browser.tabs.Tab) => string;
	standbyStreamTabId?: number | null;
	tabAssignEnabled?: boolean;
}

const pregameSetup = ({
	game,
	games,
	currentBoost,
	openTabs,
	registry,
	onSetGameBoost,
	onRegistryChange,
	formatTabLabel,
	standbyStreamTabId,
	tabAssignEnabled = true,
}: pregameSetupProps) => {
	const channel = tabAssignEnabled ? channelNextFor(game, games, registry) : null;
	return (
		<div className='gd-setup'>
			<div className='gd-setup-heading'>{i18n.t(startPhraseKey(game.sportType))}</div>

			{tabAssignEnabled && (
				<div className='gd-setup-row'>
					<span className='gd-setup-explainer'>{i18n.t('detail.pregameTabExplainer')}</span>
					<TabAssignSelect
						gameId={game.id}
						matchup={matchupLabel(game)}
						openTabs={openTabs}
						registry={registry}
						onChange={onRegistryChange}
						formatTabLabel={formatTabLabel}
						standbyStreamTabId={standbyStreamTabId}
					/>
				</div>
			)}

			{channel && <ChannelNextRow channel={channel} registry={registry} onRegistryChange={onRegistryChange} />}

			<GameBoostInput bare gameId={game.id} currentBoost={currentBoost} onSetGameBoost={onSetGameBoost} />
		</div>
	);
};

export default pregameSetup;
