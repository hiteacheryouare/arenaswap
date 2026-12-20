import FavoriteTeamsPage from '../favoriteTeamsPage';
import type { teamList } from '../teamPickerRow';
import type { teamCache } from '../../useTeams';
import type { setupViewProps } from '../setupView';

interface settingsFavoritesPageProps extends Pick<setupViewProps, 'prefs' | 'favoriteTeamIds' | 'rivalTeamIds' | 'onToggleFavoriteTeam' | 'onToggleRivalTeam'> {
	list: teamList;
	onListChange: (list: teamList) => void;
	onOpenCities: () => void;
	onOpenCity: (marketId: string) => void;
	teamCache?: teamCache;
}

const settingsFavoritesPage = ({
	prefs, favoriteTeamIds, rivalTeamIds, onToggleFavoriteTeam, onToggleRivalTeam, list, onListChange, onOpenCities, onOpenCity, teamCache,
}: settingsFavoritesPageProps) => (
	<FavoriteTeamsPage
		enabledLeagues={prefs.enabledLeagues}
		favoriteTeamIds={favoriteTeamIds}
		rivalTeamIds={rivalTeamIds}
		teamPacks={prefs.teamPacks}
		list={list}
		onListChange={onListChange}
		onToggleFavoriteTeam={onToggleFavoriteTeam}
		onToggleRivalTeam={onToggleRivalTeam}
		onOpenCities={onOpenCities}
		onOpenCity={onOpenCity}
		teamCache={teamCache}
	/>
);

export default settingsFavoritesPage;
