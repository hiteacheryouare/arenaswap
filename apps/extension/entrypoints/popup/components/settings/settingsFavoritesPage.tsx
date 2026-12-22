import FavoriteTeamsPage from '../favoriteTeamsPage';
import type { teamList } from '../teamPickerRow';
import type { teamCache } from '../../useTeams';
import type { setupViewProps } from '../setupView';

interface settingsFavoritesPageProps extends Pick<setupViewProps, 'prefs' | 'favoriteTeamIds' | 'rivalTeamIds' | 'onToggleFavoriteTeam' | 'onToggleRivalTeam' | 'rivalries' | 'onRivalriesChange'> {
	list: teamList;
	onListChange: (list: teamList) => void;
	onOpenCities: () => void;
	onOpenCity: (marketId: string) => void;
	onOpenRivalries: () => void;
	onOpenRivalry: (id: string) => void;
	teamCache?: teamCache;
	suggestedTeamCount: number;
	onOpenSuggestedTeams: () => void;
	onDismissSuggestedTeams: () => void;
}

const settingsFavoritesPage = ({
	prefs, favoriteTeamIds, rivalTeamIds, onToggleFavoriteTeam, onToggleRivalTeam, list, onListChange, onOpenCities, onOpenCity, rivalries, onRivalriesChange, onOpenRivalries, onOpenRivalry, teamCache,
	suggestedTeamCount, onOpenSuggestedTeams, onDismissSuggestedTeams,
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
		rivalries={rivalries}
		onRivalriesChange={onRivalriesChange}
		onOpenRivalries={onOpenRivalries}
		onOpenRivalry={onOpenRivalry}
		teamCache={teamCache}
		suggestedTeamCount={suggestedTeamCount}
		onOpenSuggestedTeams={onOpenSuggestedTeams}
		onDismissSuggestedTeams={onDismissSuggestedTeams}
	/>
);

export default settingsFavoritesPage;
