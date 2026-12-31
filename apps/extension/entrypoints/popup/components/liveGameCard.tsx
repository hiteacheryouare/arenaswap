import type { Browser } from 'wxt/browser';
import type { Game, TabRegistration } from '@arenaswap/core/types';
import type { ChannelArrival } from '../../../utils/channelRollover';
import type { GameCardDisplayProps } from '@arenaswap/ui/src/components/gameCardTypes';
import LiveGameCard from '@arenaswap/ui/src/components/liveGameCard';
import TabAssignSelect, { matchupLabel } from './tabAssignSelect';

interface ExtLiveGameCardProps extends GameCardDisplayProps {
	openTabs: Browser.tabs.Tab[];
	registry: TabRegistration[];
	onRegistryChange: (updated: TabRegistration[]) => void;
	formatTabLabel: (tab: Browser.tabs.Tab) => string;
	standbyStreamTabId?: number | null;
	gameBoosts?: Record<string, number>;
	channelArrivals?: ReadonlyMap<string, readonly ChannelArrival[]>;
	games?: readonly Game[];
}

const liveGameCard = ({ openTabs, registry, onRegistryChange, formatTabLabel, standbyStreamTabId, channelArrivals, games, game, gameBoosts: _gameBoosts, ...rest }: ExtLiveGameCardProps) => (
	<LiveGameCard
		{...rest}
		game={game}
		tabAssigned={registry.some(registration => registration.gameId === game?.id)}
		tabSlot={
			<TabAssignSelect
				gameId={game?.id ?? ''}
				matchup={game ? matchupLabel(game) : undefined}
				openTabs={openTabs}
				registry={registry}
				onChange={onRegistryChange}
				formatTabLabel={formatTabLabel}
				standbyStreamTabId={standbyStreamTabId}
				arrivals={game ? channelArrivals?.get(game.id) : undefined}
				games={games}
			/>
		}
	/>
);

export default liveGameCard;
