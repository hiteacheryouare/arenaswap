import { i18n } from '#i18n';
import type { Browser } from 'wxt/browser';
import type { Game, TabRegistration } from '@arenaswap/core/types';
import GameBoostInput from './gameBoostInput';
import TabAssignSelect, { matchupLabel } from './tabAssignSelect';
import ChannelLineup from './channelLineup';
import { channelLineup, type ChannelArrival } from '../../../utils/channelRollover';
import StartDvrRow from './startDvrRow';
import { startPhraseKey } from './gameStartPhrase';

interface pregameSetupProps {
	game: Game;
	games: readonly Game[];
	arrivals?: readonly ChannelArrival[];
	currentBoost: number;
	openTabs: Browser.tabs.Tab[];
	registry: TabRegistration[];
	onSetGameBoost: (gameId: string, boost: number) => void;
	onRegistryChange: (updated: TabRegistration[]) => void;
	formatTabLabel: (tab: Browser.tabs.Tab) => string;
	standbyStreamTabId?: number | null;
	tabAssignEnabled?: boolean;
	onStartDvr: (gameId: string) => void;
}

const pregameSetup = ({
	game,
	games,
	arrivals,
	currentBoost,
	openTabs,
	registry,
	onSetGameBoost,
	onRegistryChange,
	formatTabLabel,
	standbyStreamTabId,
	tabAssignEnabled = true,
	onStartDvr,
}: pregameSetupProps) => {
	const tabId = registry.find(entry => entry.gameId === game.id)?.tabId;
	const lineup = tabAssignEnabled && tabId !== undefined ? channelLineup(game, games, registry) : [];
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
						arrivals={arrivals}
						games={games}
					/>
				</div>
			)}

			{tabId !== undefined && <ChannelLineup lineup={lineup} tabId={tabId} games={games} registry={registry} onRegistryChange={onRegistryChange} />}

			<StartDvrRow game={game} onStart={onStartDvr} />

			<GameBoostInput bare gameId={game.id} currentBoost={currentBoost} onSetGameBoost={onSetGameBoost} />
		</div>
	);
};

export default pregameSetup;
