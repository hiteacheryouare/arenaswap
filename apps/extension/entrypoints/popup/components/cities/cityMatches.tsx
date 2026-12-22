import { i18n } from '#i18n';
import type { EspnTeamEntry } from '@arenaswap/sideline';
import { teamMarkets, type TeamMarket } from '@arenaswap/core/constants';
import type { TeamPack } from '@arenaswap/core/types';
import CityRow from './cityRow';
import { cityName } from './cityName';
import type { teamList } from '../teamPickerRow';
import { matchesCityQuery, packListFor } from '../../../../utils/cityPacks';

export const citiesMatching = (query: string): TeamMarket[] => (
	query.trim() ? teamMarkets.filter(market => matchesCityQuery(cityName(market.id), query)) : []
);

interface cityRowsProps {
	markets: readonly TeamMarket[];
	list: teamList;
	listed: ReadonlySet<string>;
	teamPacks: readonly TeamPack[];
	teams: ReadonlyMap<string, EspnTeamEntry>;
	onOpenCity: (marketId: string) => void;
}

export const CityRows = ({ markets, list, listed, teamPacks, teams, onOpenCity }: cityRowsProps) => {
	const packList = packListFor(list);
	return markets.map(market => {
		const pack = teamPacks.find(candidate => candidate.market === market.id);
		return (
			<CityRow
				key={market.id}
				market={market}
				teams={teams}
				list={list}
				listed={listed}
				isFollowed={pack?.list === packList}
				isOnOtherList={pack !== undefined && pack.list !== packList}
				onClick={() => onOpenCity(market.id)}
			/>
		);
	});
};

export const CitiesButton = ({ onClick }: { onClick: () => void }) => (
	<button type='button' className='align-self-start mb-1 city-browse' onClick={onClick} data-browse='cities'>
		<i className='bi bi-buildings' aria-hidden='true' />
		{i18n.t('cities.heading')}
		<i className='bi bi-arrow-right' aria-hidden='true' />
	</button>
);

const cityMatches = (props: cityRowsProps) => (
	<div>
		<div className='fw-bold popup-section-label mt-3'>{i18n.t('cities.heading')}</div>
		<CityRows {...props} />
	</div>
);

export default cityMatches;
