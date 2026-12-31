import { useState } from 'react';
import { i18n } from '#i18n';
import type { Game, TabRegistration } from '@arenaswap/core/types';
import { useDisplayLocale } from '@arenaswap/ui/src/components/i18nContext';
import type { selectDropdownOption } from './selectDropdown';
import SelectDropdown from './selectDropdown';
import { matchupLabel } from './tabAssignSelect';
import { MatchupDiscs } from './teamMark';
import { isInSlot, isStillToCome, pickForSlot, stopAtSlot, type ChannelSlot } from '../../../utils/channelRollover';
import { matchesGameQuery } from '../../../utils/gameSearch';

interface channelSlotRowProps {
	slot: ChannelSlot;
	first: boolean;
	tabId: number;
	games: readonly Game[];
	registry: TabRegistration[];
	onRegistryChange: (updated: TabRegistration[]) => void;
}

const unpicked = '';
const stay = 'channel:stay';

const slotLabel = (slot: ChannelSlot, first: boolean, time: string): string => {
	const { network } = slot;
	if (!first) return i18n.t('detail.channelLaterAt', { time });
	if (slot.followed?.status === 'in' || slot.channelGames.some(game => game.status === 'in')) {
		return network ? i18n.t('detail.channelFirstNow', { network }) : i18n.t('detail.channelFirstNowAnyNetwork');
	}
	return network ? i18n.t('detail.channelFirstAt', { network, time }) : i18n.t('detail.channelFirstAtAnyNetwork', { time });
};

const ChannelSlotRow = ({ slot, first, tabId, games, registry, onRegistryChange }: channelSlotRowProps) => {
	const locale = useDisplayLocale();
	const [query, setQuery] = useState('');
	const time = new Date(slot.startsAt).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
	const label = slotLabel(slot, first, time);
	const claimed = new Set(registry.filter(entry => entry.tabId !== tabId).map(entry => entry.gameId));

	const gameOption = (game: Game, section?: string): selectDropdownOption<string> => ({
		value: game.id,
		label: matchupLabel(game),
		image: <MatchupDiscs game={game} />,
		disabled: claimed.has(game.id),
		hint: claimed.has(game.id) ? i18n.t('tabAssign.inUse').trim() : undefined,
		section,
	});

	const searching = query.trim() !== '';
	const onChannel = [...slot.channelGames, ...slot.followed && !slot.channelGames.includes(slot.followed) ? [slot.followed] : []];
	const shown = new Set(onChannel.map(game => game.id));
	const matching = onChannel.filter(game => !searching || game === slot.followed || matchesGameQuery(game, query));
	const found = searching
		? games.filter(game => !shown.has(game.id) && isStillToCome(game) && isInSlot(slot.startsAt, game) && matchesGameQuery(game, query))
		: [];
	const nothingMatches = searching && found.length === 0 && !onChannel.some(game => matchesGameQuery(game, query));
	const needsPick = !slot.stopped && (!slot.followed || slot.channelGames.length > 1);

	const options = [
		...needsPick ? [{ value: unpicked, label: i18n.t('detail.channelNextPick') }] : [],
		...matching.map(game => gameOption(game)),
		...found.map(game => gameOption(game, i18n.t('detail.channelSearchHeader', { time }))),
		{ value: stay, label: i18n.t('detail.channelStay') },
	];

	const picker = (
		<div className='game-card-tab-assign' data-card-control='true'>
			<SelectDropdown
				value={slot.stopped ? stay : slot.followed?.id ?? unpicked}
				ariaLabel={label}
				options={options}
				search={{ query, onQueryChange: setQuery, placeholder: i18n.t('detail.channelSearch') }}
				menuFooter={nothingMatches && (
					<div className='menu-header text-wrap'>{i18n.t('detail.channelSearchNoMatch', { query: query.trim(), time })}</div>
				)}
				onChange={gameId => {
					setQuery('');
					onRegistryChange(gameId === stay
						? stopAtSlot(registry, tabId, slot.startsAt, games)
						: pickForSlot(registry, tabId, slot.startsAt, gameId === unpicked ? undefined : gameId, games));
				}}
			/>
		</div>
	);

	if (!first) {
		return (
			<div className='gd-setup-row gd-channel-slot'>
				<span className='gd-setup-explainer'>{label}</span>
				{picker}
			</div>
		);
	}

	return (
		<div className='gd-channel-slot gd-channel-next'>
			<div className='gd-setup-heading'>{label}</div>
			{picker}
			{!slot.stopped && (
				<div className='gd-setup-explainer'>{slot.followed ? i18n.t('detail.channelMoves') : i18n.t('detail.channelMovesPick')}</div>
			)}
		</div>
	);
};

interface channelLineupProps {
	lineup: readonly ChannelSlot[];
	tabId: number;
	games: readonly Game[];
	registry: TabRegistration[];
	onRegistryChange: (updated: TabRegistration[]) => void;
}

const channelLineup = ({ lineup, tabId, games, registry, onRegistryChange }: channelLineupProps) => lineup.map((slot, index) => (
	<ChannelSlotRow
		key={slot.startsAt}
		slot={slot}
		first={index === 0}
		tabId={tabId}
		games={games}
		registry={registry}
		onRegistryChange={onRegistryChange}
	/>
));

export default channelLineup;
