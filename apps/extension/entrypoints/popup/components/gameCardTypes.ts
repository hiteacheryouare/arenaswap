import type { Browser } from 'wxt/browser';
import type { Game, TabRegistration } from '@arenaswap/core/types';
import type { ChannelArrival } from '../../../utils/channelRollover';
export type { BettingDisplayPrefs, WeatherDisplayPrefs, GameCardDisplayProps } from '@arenaswap/ui/src/components/gameCardTypes';
import type { GameCardDisplayProps } from '@arenaswap/ui/src/components/gameCardTypes';

export interface gameCardProps extends GameCardDisplayProps {
	openTabs: Browser.tabs.Tab[];
	registry: TabRegistration[];
	onRegistryChange: (updated: TabRegistration[]) => void;
	formatTabLabel: (tab: Browser.tabs.Tab) => string;
	standbyStreamTabId?: number | null;
	gameBoosts: Record<string, number>;
	channelArrivals?: ReadonlyMap<string, readonly ChannelArrival[]>;
	games?: readonly Game[];
}
