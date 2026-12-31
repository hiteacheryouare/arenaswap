import { i18n } from '#i18n';
import type { EspnTeamEntry } from '@arenaswap/sideline';
import type { TeamMarket } from '@arenaswap/core/constants';
import { marks, type teamList } from '../teamPickerRow';
import CrestStack from '../crestStack';
import { crestOrder } from '../../../../utils/cityPacks';
import { cityName } from './cityName';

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
	const crests = crestOrder(market, listed).map(key => {
		const team = teams.get(key);
		return { key, logo: team?.logo, abbreviation: team?.abbreviation ?? '' };
	});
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
			<CrestStack crests={crests} className='flex-shrink-0' />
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
