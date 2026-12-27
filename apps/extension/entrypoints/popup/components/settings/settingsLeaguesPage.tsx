import { useMemo } from 'react';
import { resolveCollegeFilter } from '@arenaswap/core/constants';
import type { CollegeLeagueId } from '@arenaswap/core/types';
import CollegeLeagueButton from '../collegeLeagueButton';
import LeagueToggleGroups from '../leagueToggleGroups';
import NoLeaguesWarning from '../noLeaguesWarning';
import leagueOffseasonLabel from '../leagueOffseasonLabel';
import type { setupViewProps } from '../setupView';

interface settingsLeaguesPageProps extends Pick<setupViewProps, 'prefs' | 'prefsLoaded' | 'leagueLogos' | 'leagueSchedules' | 'onToggleSport' | 'onToggleLeague'> {
	noLeaguesSelected: boolean;
	now: number;
	openCollegeLeague: (leagueId: CollegeLeagueId) => void;
}

const settingsLeaguesPage = ({
	prefs, prefsLoaded, leagueLogos, leagueSchedules, onToggleSport, onToggleLeague,
	noLeaguesSelected, now, openCollegeLeague,
}: settingsLeaguesPageProps) => {
	const enabledLeagues = useMemo(() => new Set(prefs.enabledLeagues), [prefs.enabledLeagues]);
	return (
		<>
			{noLeaguesSelected && <NoLeaguesWarning />}
			<LeagueToggleGroups
				enabledLeagues={enabledLeagues}
				leagueLogos={leagueLogos}
				onToggleSport={onToggleSport}
				onToggleLeague={onToggleLeague}
				idPrefix='league'
				disabled={!prefsLoaded}
				leagueNote={league => leagueOffseasonLabel(leagueSchedules[league.id], now)}
				renderCollegeLabel={(leagueId, label, labelBody) => (
					<CollegeLeagueButton
						leagueId={leagueId}
						leagueLabel={label}
						filter={resolveCollegeFilter(prefs.collegeFilters, leagueId)}
						onOpen={() => openCollegeLeague(leagueId)}
					>
						{labelBody}
					</CollegeLeagueButton>
				)}
			/>
		</>
	);
};

export default settingsLeaguesPage;
