import { useMemo } from 'react';
import type { EspnTeamEntry } from '@arenaswap/sideline';
import { teamMarketMap } from '@arenaswap/core/constants';
import type { LeagueId, TeamPack, TeamPackList } from '@arenaswap/core/types';
import CitiesPage from './citiesPage';
import CityPage from './cityPage';
import type { teamList } from '../teamPickerRow';
import type { teamsState } from '../../useTeams';
import { packListFor, teamsByKey } from '../../../../utils/cityPacks';

export const allCities = 'all';

interface cityPagesProps {
	page: string;
	list: teamList;
	enabledLeagues: readonly LeagueId[];
	teamPacks: readonly TeamPack[];
	favoriteTeamIds: ReadonlySet<string>;
	rivalTeamIds: ReadonlySet<string>;
	directory: teamsState;
	onOpenCity: (marketId: string) => void;
	onFollowCity: (list: TeamPackList, marketId: string) => void;
	onUnfollowCity: (marketId: string) => void;
	onToggleFavoriteTeam: (leagueId: LeagueId, teamId: string) => void;
	onToggleRivalTeam: (leagueId: LeagueId, teamId: string) => void;
}

const cityPages = ({
	page, list, enabledLeagues, teamPacks, favoriteTeamIds, rivalTeamIds, directory, onOpenCity, onFollowCity, onUnfollowCity, onToggleFavoriteTeam, onToggleRivalTeam,
}: cityPagesProps) => {
	const teams = useMemo(() => teamsByKey(directory.teams), [directory.teams]);
	const isRivals = list === 'rivals';
	const listed = isRivals ? rivalTeamIds : favoriteTeamIds;
	const market = teamMarketMap.get(page);

	if (!market) return <CitiesPage list={list} teamPacks={teamPacks} listed={listed} teams={teams} onOpenCity={onOpenCity} />;

	return (
		<CityPage
			market={market}
			list={list}
			teamPacks={teamPacks}
			listed={listed}
			otherListed={isRivals ? favoriteTeamIds : rivalTeamIds}
			teams={teams}
			trackedLeagues={enabledLeagues}
			isLoading={directory.isLoading}
			hasError={directory.hasError}
			onRetry={directory.retry}
			onFollow={() => onFollowCity(packListFor(list), market.id)}
			onUnfollow={() => onUnfollowCity(market.id)}
			onToggleTeam={(team: EspnTeamEntry) => (isRivals ? onToggleRivalTeam : onToggleFavoriteTeam)(team.leagueId, team.id)}
		/>
	);
};

export default cityPages;
