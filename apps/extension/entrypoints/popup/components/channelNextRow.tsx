import { i18n } from '#i18n';
import type { Game, TabRegistration } from '@arenaswap/core/types';
import { channelOf, nextOnChannel, pickNextGame } from '../../../utils/channelRollover';
import SelectDropdown from './selectDropdown';
import { matchupLabel } from './tabAssignSelect';

export interface channelNext {
	entry: TabRegistration;
	next: Game[];
	claimedElsewhere: ReadonlySet<string>;
	network?: string;
}

export const channelNextFor = (game: Game, games: readonly Game[], registry: readonly TabRegistration[]): channelNext | null => {
	const entry = registry.find(reg => reg.gameId === game.id);
	if (!entry) return null;
	const next = nextOnChannel(game, games);
	const claimedElsewhere = new Set(registry.filter(reg => reg.tabId !== entry.tabId).map(reg => reg.gameId));
	const [only] = next;
	if (!only || (next.length === 1 && claimedElsewhere.has(only.id))) return null;
	return { entry, next, claimedElsewhere, network: channelOf(game, next) };
};

interface channelNextRowProps {
	channel: channelNext;
	registry: TabRegistration[];
	onRegistryChange: (updated: TabRegistration[]) => void;
}

const unpicked = '';

const channelNextRow = ({ channel, registry, onRegistryChange }: channelNextRowProps) => {
	const { entry, next, claimedElsewhere, network } = channel;
	const label = network ? i18n.t('detail.channelNext', { network }) : i18n.t('detail.channelNextAnyNetwork');
	const picked = next.some(game => game.id === entry.nextGameId) ? entry.nextGameId! : unpicked;
	const [only] = next;

	return (
		<div className='gd-setup-row gd-channel-next'>
			<span className='gd-setup-explainer'>{label}</span>
			{only && next.length === 1
				? <span className='gd-setup-value'>{matchupLabel(only)}</span>
				: (
					<div className='game-card-tab-assign' data-card-control='true'>
						<SelectDropdown
							value={picked}
							onChange={gameId => onRegistryChange(pickNextGame(registry, entry.tabId, gameId === unpicked ? undefined : gameId))}
							ariaLabel={label}
							options={[
								{ value: unpicked, label: i18n.t('detail.channelNextPick') },
								...next.map(game => {
									const inUse = claimedElsewhere.has(game.id);
									return {
										value: game.id,
										label: matchupLabel(game),
										hint: inUse ? i18n.t('tabAssign.inUse').trim() : undefined,
										disabled: inUse,
									};
								}),
							]}
						/>
					</div>
				)}
		</div>
	);
};

export default channelNextRow;
