import { useMemo, useState } from 'react';
import { i18n } from '#i18n';
import type { EspnTeamEntry } from '@arenaswap/sideline';
import { createFavoriteTeamKey } from '@arenaswap/core/constants';
import type { LeagueId, TeamPack } from '@arenaswap/core/types';
import TeamPickerList from '../teamPickerList';
import FlowStepper from '../flowStepper';
import CityPages, { allCities } from '../cities/cityPages';
import CityMatches, { CitiesButton, citiesMatching } from '../cities/cityMatches';
import { cityName } from '../cities/cityName';
import useTeams from '../../useTeams';
import focusStepTitle from '../stepTitleFocus';
import { marketLeagues, teamsByKey } from '../../../../utils/cityPacks';

interface onboardingTeamPickerProps {
	teams: EspnTeamEntry[];
	isLoading: boolean;
	hasError: boolean;
	selectedFavorites: Set<string>;
	trackedLeagues?: readonly LeagueId[];
	teamPacks?: readonly TeamPack[];
	onToggleFavorite: (key: string) => void;
	onFollowCity?: (marketId: string) => void;
	onUnfollowCity?: (marketId: string) => void;
	onBack: () => void;
	onRetry: () => void;
	onSkip: () => void;
	onDone: () => void;
	step?: number;
	totalSteps?: number;
}

const noRivals: ReadonlySet<string> = new Set();

const onboardingTeamPicker = ({
	teams,
	isLoading,
	hasError,
	selectedFavorites,
	trackedLeagues = [],
	teamPacks = [],
	onToggleFavorite,
	onFollowCity = () => {},
	onUnfollowCity = () => {},
	onBack,
	onRetry,
	onSkip,
	onDone,
	step = 3,
	totalSteps = 3,
}: onboardingTeamPickerProps) => {
	const [query, setQuery] = useState('');
	const [cityStack, setCityStack] = useState<string[]>([]);
	const cityPage = cityStack.at(-1);
	const matchingCities = citiesMatching(query);
	const directory = useTeams(cityPage || matchingCities.length > 0 ? marketLeagues : []);
	const crestTeams = useMemo(() => teamsByKey([...teams, ...directory.teams]), [teams, directory.teams]);
	const openCity = (marketId: string) => setCityStack(stack => [...stack, marketId]);

	return (
		<div className='popup-container d-flex flex-column'>
			<div className='d-flex align-items-center mb-1'>
				<button className='btn btn-link btn-sm p-0 fg-secondary small' onClick={cityPage ? () => setCityStack(stack => stack.slice(0, -1)) : onBack}>
					<i className='bi bi-arrow-left me-1' />{i18n.t('teamPicker.back')}
				</button>
				<FlowStepper step={step} total={totalSteps} className='ms-auto' />
			</div>

			<div className='fw-bold lh-xs mb-1 fs-lg popup-step-title' role='heading' aria-level={1} tabIndex={-1} ref={focusStepTitle} data-step-title>
				{cityPage === allCities ? i18n.t('cities.heading') : cityPage ? cityName(cityPage) : i18n.t('teamPicker.title')}
			</div>

			{cityPage ? (
				<CityPages
					page={cityPage}
					list='favorites'
					enabledLeagues={trackedLeagues}
					teamPacks={teamPacks}
					favoriteTeamIds={selectedFavorites}
					rivalTeamIds={noRivals}
					directory={directory}
					onOpenCity={openCity}
					onFollowCity={(_, marketId) => onFollowCity(marketId)}
					onUnfollowCity={onUnfollowCity}
					onToggleFavoriteTeam={(leagueId, teamId) => onToggleFavorite(createFavoriteTeamKey(leagueId, teamId))}
					onToggleRivalTeam={() => {}}
				/>
			) : (
				<>
					<div className='setting-explainer mb-3'>
						{i18n.t('teamPicker.explainer')}
					</div>

					<TeamPickerList
						teams={teams}
						query={query}
						onQueryChange={setQuery}
						isLoading={isLoading}
						hasError={hasError}
						selected={selectedFavorites}
						onToggle={team => onToggleFavorite(createFavoriteTeamKey(team.leagueId, team.id))}
						onRetry={onRetry}
						belowSearch={<CitiesButton onClick={() => setCityStack([allCities])} />}
						pinned={matchingCities.length > 0 ? (
							<CityMatches markets={matchingCities} list='favorites' listed={selectedFavorites} teamPacks={teamPacks} teams={crestTeams} onOpenCity={openCity} />
						) : undefined}
						hasOtherMatches={matchingCities.length > 0}
					/>
				</>
			)}

			<div className='d-flex align-items-center justify-content-between mt-5 pt-3 border-top'>
				<button type='button' className='btn btn-link btn-sm p-0 fg-secondary' onClick={onSkip}>
					{i18n.t('teamPicker.skip')}
				</button>
				<button type='button' className='btn btn-solid theme-primary btn-sm' onClick={onDone}>
					{i18n.t('teamPicker.done')} <i className='bi bi-check-lg' />
				</button>
			</div>
		</div>
	);
};

export default onboardingTeamPicker;
