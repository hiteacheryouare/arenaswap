import { i18n } from '#i18n';
import type { EspnTeamEntry } from '@arenaswap/sideline';
import { createFavoriteTeamKey, leagueLabels, maxTeamPacksPerList, sharedLeaguesOf, type TeamMarket } from '@arenaswap/core/constants';
import type { LeagueId, TeamPack } from '@arenaswap/core/types';
import LoadingMessage from '@arenaswap/ui/src/components/loadingMessage';
import CityRow from './cityRow';
import { cityName } from './cityName';
import TeamPickerRow, { type teamList } from '../teamPickerRow';
import { followedOn, isOnList, marketTeamGroups, packListFor } from '../../../../utils/cityPacks';

interface cityPageProps {
	market: TeamMarket;
	list: teamList;
	teamPacks: readonly TeamPack[];
	listed: ReadonlySet<string>;
	otherListed: ReadonlySet<string>;
	teams: ReadonlyMap<string, EspnTeamEntry>;
	trackedLeagues: readonly LeagueId[];
	isLoading: boolean;
	hasError: boolean;
	onRetry: () => void;
	onFollow: () => void;
	onUnfollow: () => void;
	onToggleTeam: (team: EspnTeamEntry) => void;
}

const followLabel = (list: teamList, isFollowed: boolean, team: string): string => {
	if (list === 'rivals') return isFollowed ? i18n.t('teamPicker.removeRival', { team }) : i18n.t('teamPicker.addRival', { team });
	return isFollowed ? i18n.t('teamPicker.removeFavorite', { team }) : i18n.t('teamPicker.addFavorite', { team });
};

const cityPage = ({
	market, list, teamPacks, listed, otherListed, teams, trackedLeagues, isLoading, hasError, onRetry, onFollow, onUnfollow, onToggleTeam,
}: cityPageProps) => {
	const packList = packListFor(list);
	const pack = teamPacks.find(candidate => candidate.market === market.id);
	const isFollowed = pack?.list === packList;
	const atCap = !isFollowed && followedOn(teamPacks, packList).length >= maxTeamPacksPerList;
	const name = cityName(market.id);
	const tracked = new Set(trackedLeagues);
	const groups = marketTeamGroups(market, teams);
	const hasPicks = sharedLeaguesOf(market).size > 0;

	return (
		<>
			<CityRow
				market={market}
				teams={teams}
				list={list}
				listed={listed}
				isFollowed={isFollowed}
				isOnOtherList={pack !== undefined && !isFollowed}
				isDisabled={atCap}
				label={followLabel(list, isFollowed, name)}
				onClick={isFollowed ? onUnfollow : onFollow}
			/>
			<div className='setting-explainer mt-2 mb-1'>
				{atCap ? i18n.t('cities.atLimit', { count: maxTeamPacksPerList }) : hasPicks ? i18n.t('cities.pickExplainer', { city: name }) : i18n.t('cities.followExplainer', { city: name })}
			</div>

			<div className='overflow-auto'>
				{isLoading && <LoadingMessage message={i18n.t('teamPicker.loading')} label={i18n.t('teamPicker.loading')} />}
				{hasError && !isLoading && (
					<div className='text-center mt-5'>
						<div className='small fg-danger mb-3'>{i18n.t('teamPicker.loadError')}</div>
						<button type='button' className='btn btn-sm btn-outline theme-accent' onClick={onRetry}>{i18n.t('teamPicker.retry')}</button>
					</div>
				)}
				{!isLoading && groups.map(group => (
					<div key={group.leagueId}>
						<div className='fw-bold popup-section-label mt-3'>{leagueLabels[group.leagueId] ?? group.leagueId.toUpperCase()}</div>
						{group.teams.map(team => {
							const key = createFavoriteTeamKey(team.leagueId, team.id);
							return (
								<TeamPickerRow
									key={key}
									team={team}
									list={list}
									isSelected={isOnList(listed, key)}
									isOnOtherList={isOnList(otherListed, key)}
									sublabel={tracked.has(team.leagueId) ? undefined : i18n.t('teamPicker.leagueNotTracked', { league: leagueLabels[team.leagueId] })}
									onToggle={() => onToggleTeam(team)}
								/>
							);
						})}
					</div>
				))}
			</div>
		</>
	);
};

export default cityPage;
