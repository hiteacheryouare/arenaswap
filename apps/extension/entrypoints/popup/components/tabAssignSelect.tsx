import { i18n } from '#i18n';
import type { Browser } from 'wxt/browser';
import type { Game, TabRegistration } from '@arenaswap/core/types';
import { assignTabToGame } from '../../../utils/tabSuggestions';
import { pickForSlot, type ChannelArrival } from '../../../utils/channelRollover';
import SelectDropdown from './selectDropdown';
import TabFavicon from '@arenaswap/ui/src/components/tabFavicon';
import { teamsInOrder } from '@arenaswap/ui/src/components/gameCardShared';

interface tabAssignSelectProps {
	gameId: string;
	matchup?: string;
	openTabs: Browser.tabs.Tab[];
	registry: TabRegistration[];
	onChange: (updated: TabRegistration[]) => void;
	formatTabLabel: (tab: Browser.tabs.Tab) => string;
	standbyStreamTabId?: number | null;
	arrivals?: readonly ChannelArrival[];
	games?: readonly Game[];
	unassignedLabel?: string;
}

const unassignedValue = '';
const noArrivals: readonly ChannelArrival[] = [];
const noGames: readonly Game[] = [];

export const matchupLabel = (game: Game) => {
	const [first, second] = teamsInOrder(game);
	return `${first.abbreviation} ${i18n.t('gameCard.vs')} ${second.abbreviation}`;
};

const arrivalLabel = (tab: string, arrival: ChannelArrival): string => {
	if (arrival.after) return i18n.t('tabAssign.arrivingAfter', { tab, matchup: matchupLabel(arrival.after) });
	return arrival.network ? i18n.t('tabAssign.arrivingLater', { tab, network: arrival.network }) : tab;
};

const tabAssignSelect = ({
	gameId, matchup, openTabs, registry, onChange, formatTabLabel, standbyStreamTabId = null, arrivals = noArrivals, games = noGames, unassignedLabel = i18n.t('tabAssign.placeholder'),
}: tabAssignSelectProps) => {
	const ownTabId = registry.find(r => r.gameId === gameId)?.tabId;
	const arrivalByTabId = new Map(arrivals.map(arrival => [arrival.tabId, arrival]));
	const coming = ownTabId === undefined ? arrivals.find(arrival => arrival.coming) : undefined;
	const currentTabId = ownTabId ?? coming?.tabId;

	const onSelect = (tabIdStr: string) => {
		if (tabIdStr === unassignedValue) {
			if (ownTabId !== undefined) onChange(registry.filter(r => r.gameId !== gameId));
			else if (coming) onChange(pickForSlot(registry, coming.tabId, coming.slotStartsAt, undefined, games));
			return;
		}
		const tabId = Number(tabIdStr);
		const arrival = ownTabId === undefined ? arrivalByTabId.get(tabId) : undefined;
		onChange(arrival
			? pickForSlot(registry, tabId, arrival.slotStartsAt, gameId, games)
			: assignTabToGame(registry, tabId, gameId));
	};

	const assignedTabIds = new Set(
		registry.filter(r => r.gameId !== gameId).map(r => r.tabId),
	);

	return (
		<div className='game-card-tab-assign' data-card-control='true'>
			<SelectDropdown
				value={currentTabId === undefined ? unassignedValue : String(currentTabId)}
				onChange={onSelect}
				ariaLabel={matchup ?? i18n.t('tabAssign.placeholder')}
				options={[
					{ value: unassignedValue, label: unassignedLabel },
					...openTabs.filter(tab => tab.id !== undefined).map(tab => {
						const arrival = ownTabId === undefined ? arrivalByTabId.get(tab.id!) : undefined;
						const inUse = assignedTabIds.has(tab.id!) && !arrival;
						const isStandby = tab.id === standbyStreamTabId;
						const hint = inUse ? i18n.t('tabAssign.inUse') : isStandby ? i18n.t('tabAssign.standby') : undefined;
						return {
							value: String(tab.id),
							label: arrival ? arrivalLabel(formatTabLabel(tab), arrival) : formatTabLabel(tab),
							hint: hint?.trim(),
							image: <TabFavicon url={tab.favIconUrl} />,
							disabled: inUse || isStandby,
						};
					}),
				]}
			/>
		</div>
	);
};

export default tabAssignSelect;
