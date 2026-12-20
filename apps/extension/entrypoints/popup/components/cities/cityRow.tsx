import { i18n } from '#i18n';
import type { EspnTeamEntry } from '@arenaswap/sideline';
import type { TeamMarket } from '@arenaswap/core/constants';
import CrestDisc from '@arenaswap/ui/src/components/crestDisc';
import { marks, type teamList } from '../teamPickerRow';
import { crestOrder } from '../../../../utils/cityPacks';
import { cityName } from './cityName';

const shownCrests = 5;

interface cityRowProps {
	market: TeamMarket;
	teams: ReadonlyMap<string, EspnTeamEntry>;
	list: teamList;
	listed: ReadonlySet<string>;
	isFollowed: boolean;
	isOnOtherList?: boolean;
	isDisabled?: boolean;
	isMarkDimmed?: boolean;
	label?: string;
	onClick: () => void;
}

const cityRow = ({ market, teams, list, listed, isFollowed, isOnOtherList = false, isDisabled = false, isMarkDimmed = false, label, onClick }: cityRowProps) => {
	const order = crestOrder(market, listed);
	const hidden = order.length - shownCrests > 1 ? order.length - shownCrests : 0;
	const shown = hidden > 0 ? order.slice(0, shownCrests) : order;
	const mark = isOnOtherList && !isFollowed ? marks[list === 'favorites' ? 'rivals' : 'favorites'] : marks[list];
	const name = cityName(market.id);

	return (
		<button
			type='button'
			className='d-flex align-items-center gap-2 mt-1 py-1 team-pick-row city-row'
			onClick={onClick}
			disabled={isDisabled}
			aria-label={label}
			data-market={market.id}
		>
			<span className='d-block flex-grow-1 text-start fw-semibold fg-body lh-xs small min-w-0'>
				{name}
				{isFollowed && !label && <span className='visually-hidden'>, {i18n.t('cities.following')}</span>}
			</span>
			<span className='avatar-stack city-crests flex-shrink-0' aria-hidden='true'>
				{hidden > 0 && <span className='avatar city-crests-more'>+{hidden}</span>}
				{shown.toReversed().map(key => {
					const team = teams.get(key);
					return (
						<CrestDisc
							key={key}
							logo={team?.logo}
							abbreviation={(team?.abbreviation ?? '').slice(0, 3)}
							discClassName='avatar team-pick-crest'
							crestClassName='team-pick-crest-logo'
							fallback='blank'
							loading='lazy'
						/>
					);
				})}
			</span>
			<i
				className={`bi ${isFollowed || isOnOtherList ? mark.on : mark.off} fs-md flex-shrink-0 ${mark.className}`}
				data-selected={isFollowed}
				data-other-list={isOnOtherList && !isFollowed}
				data-dimmed={isMarkDimmed || isDisabled}
				aria-hidden='true'
			/>
		</button>
	);
};

export default cityRow;
