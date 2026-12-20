import { useMemo, useState } from 'react';
import { i18n } from '#i18n';
import type { EspnTeamEntry } from '@arenaswap/sideline';
import { maxTeamPacksPerList, teamMarkets, type TeamMarket } from '@arenaswap/core/constants';
import type { TeamPack } from '@arenaswap/core/types';
import { useDisplayLocale } from '@arenaswap/ui/src/components/i18nContext';
import CityRow from './cityRow';
import { cityName } from './cityName';
import type { teamList } from '../teamPickerRow';
import { followedOn, matchesCityQuery, packListFor } from '../../../../utils/cityPacks';

interface citiesPageProps {
	list: teamList;
	teamPacks: readonly TeamPack[];
	listed: ReadonlySet<string>;
	teams: ReadonlyMap<string, EspnTeamEntry>;
	onOpenCity: (marketId: string) => void;
}

const countryOrder = ['US', 'CA', 'MX', 'GB', 'ES', 'IT', 'DE'];

const citiesPage = ({ list, teamPacks, listed, teams, onOpenCity }: citiesPageProps) => {
	const [query, setQuery] = useState('');
	const locale = useDisplayLocale();
	const packList = packListFor(list);
	const atCap = followedOn(teamPacks, packList).length >= maxTeamPacksPerList;

	const groups = useMemo(() => {
		const collator = new Intl.Collator(locale);
		const regions = new Intl.DisplayNames(locale ? [locale] : [], { type: 'region' });
		const byCountry = new Map<string, TeamMarket[]>();
		for (const market of teamMarkets) {
			if (query.trim() && !matchesCityQuery(cityName(market.id), query)) continue;
			byCountry.set(market.country, [...(byCountry.get(market.country) ?? []), market]);
		}
		return [...byCountry.keys()]
			.toSorted((a, b) => countryOrder.indexOf(a) - countryOrder.indexOf(b))
			.map(country => ({
				country,
				label: regions.of(country) ?? country,
				markets: byCountry.get(country)!.toSorted((a, b) => collator.compare(cityName(a.id), cityName(b.id))),
			}));
	}, [locale, query]);

	return (
		<>
			<div className='setting-explainer mb-3'>
				{atCap ? i18n.t('cities.atLimit', { count: maxTeamPacksPerList }) : i18n.t('cities.explainer')}
			</div>
			<label className='form-control form-control-sm form-adorn mb-3'>
				<span className='form-adorn-icon' aria-hidden='true'><i className='bi bi-search' /></span>
				<input
					type='search'
					className='form-ghost'
					placeholder={i18n.t('cities.searchPlaceholder')}
					aria-label={i18n.t('cities.searchPlaceholder')}
					value={query}
					onChange={e => setQuery(e.target.value)}
				/>
			</label>
			<div className='overflow-auto'>
				{groups.map(group => (
					<div key={group.country}>
						<div className='fw-bold popup-section-label mt-3'>{group.label}</div>
						{group.markets.map(market => {
							const pack = teamPacks.find(candidate => candidate.market === market.id);
							const isFollowed = pack?.list === packList;
							return (
								<CityRow
									key={market.id}
									market={market}
									teams={teams}
									list={list}
									listed={listed}
									isFollowed={isFollowed}
									isOnOtherList={pack !== undefined && !isFollowed}
									isMarkDimmed={atCap && !isFollowed}
									onClick={() => onOpenCity(market.id)}
								/>
							);
						})}
					</div>
				))}
				{groups.length === 0 && (
					<div className='small fg-secondary text-center text-break mt-5'>{i18n.t('cities.noMatch', { query })}</div>
				)}
			</div>
		</>
	);
};

export default citiesPage;
