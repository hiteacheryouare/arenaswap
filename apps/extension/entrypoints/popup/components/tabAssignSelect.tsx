import { i18n } from '#i18n';
import { useEffect, useRef } from 'react';
import type { Browser } from 'wxt/browser';
import type { Game, TabRegistration } from '@arenaswap/core/types';
import { assignTabToGame } from '../../../utils/tabSuggestions';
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
}

const unassignedValue = '';

let refocusGameId: string | null = null;

export const matchupLabel = (game: Game) => {
	const [first, second] = teamsInOrder(game);
	return `${first.abbreviation} ${i18n.t('gameCard.vs')} ${second.abbreviation}`;
};

const tabAssignSelect = ({ gameId, matchup, openTabs, registry, onChange, formatTabLabel, standbyStreamTabId = null }: tabAssignSelectProps) => {
	const currentTabId = registry.find(r => r.gameId === gameId)?.tabId;
	const wrapperRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (refocusGameId !== gameId) return;
		refocusGameId = null;
		wrapperRef.current?.querySelector<HTMLElement>('.form-control-caret')?.focus({ preventScroll: true });
	}, [gameId]);

	const onSelect = (tabIdStr: string) => {
		// Quirk: assigning a tab moves the game to another list section, which remounts this picker and drops focus.
		refocusGameId = gameId;
		setTimeout(() => { if (refocusGameId === gameId) refocusGameId = null; }, 500);
		onChange(tabIdStr === unassignedValue
			? registry.filter(r => r.gameId !== gameId)
			: assignTabToGame(registry, Number(tabIdStr), gameId));
	};

	const assignedTabIds = new Set(
		registry.filter(r => r.gameId !== gameId).map(r => r.tabId),
	);

	return (
		<div ref={wrapperRef} className='game-card-tab-assign' data-card-control='true'>
			<SelectDropdown
				value={currentTabId === undefined ? unassignedValue : String(currentTabId)}
				onChange={onSelect}
				ariaLabel={matchup ?? i18n.t('tabAssign.placeholder')}
				options={[
					{ value: unassignedValue, label: i18n.t('tabAssign.placeholder') },
					...openTabs.filter(tab => tab.id !== undefined).map(tab => {
						const inUse = assignedTabIds.has(tab.id!);
						const isStandby = tab.id === standbyStreamTabId;
						const hint = inUse ? i18n.t('tabAssign.inUse') : isStandby ? i18n.t('tabAssign.standby') : undefined;
						return {
							value: String(tab.id),
							label: formatTabLabel(tab),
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
