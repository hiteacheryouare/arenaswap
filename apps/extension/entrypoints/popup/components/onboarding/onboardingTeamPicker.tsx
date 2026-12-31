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
import useSlideDirection, { slideClassName } from '../../useSlideDirection';
import focusStepTitle from '../stepTitleFocus';
import { marketLeagues, teamsByKey } from '../../../../utils/cityPacks';

interface onboardingTeamPickerProps {
	teams: EspnTeamEntry[];
	isLoading: boolean;
	hasError: boolean;
	selectedFavorites: ReadonlySet<string>;
	trackedLeagues?: readonly LeagueId[];
	teamPacks?: readonly TeamPack[];
	onToggleFavorite: (key: string) => void;
	onFollowCity?: (marketId: string) => void;
	onUnfollowCity?: (marketId: string) => void;
	onBack: () => void;
	onRetry: () => void;
	onDone: () => void;
	step?: number;
	totalSteps?: number;
	className?: string;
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
	onDone,
	step = 3,
	totalSteps = 3,
	className = '',
}: onboardingTeamPickerProps) => {
	const [query, setQuery] = useState('');
	const [cityStack, setCityStack] = useState<string[]>([]);
	const cityPage = cityStack.at(-1);
	const slide = slideClassName(useSlideDirection(cityStack.length));
	const matchingCities = citiesMatching(query);
	const directory = useTeams(cityPage || matchingCities.length > 0 ? marketLeagues : []);
	const crestTeams = useMemo(() => teamsByKey([...teams, ...directory.teams]), [teams, directory.teams]);
	const openCity = (marketId: string) => setCityStack(stack => [...stack, marketId]);
	const hasPicks = selectedFavorites.size > 0 || teamPacks.length > 0;

	return (
		<div className={`popup-container d-flex flex-column ${className}`}>
			<FlowStepper step={step} total={totalSteps} className='pt-5 pb-3' />

			{cityPage ? (
				<div key={`city-${cityPage}`} className={`d-flex flex-column flex-grow-1 min-h-0${slide}`}>
					<button type='button' className='setup-header' onClick={() => setCityStack(stack => stack.slice(0, -1))}>
						<i className='bi bi-arrow-left' />
						{cityPage === allCities ? i18n.t('cities.heading') : cityName(cityPage)}
					</button>
					<div className='flex-grow-1 overflow-auto'>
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
					</div>
				</div>
			) : (
				<div key='teams' className={`d-flex flex-column flex-grow-1 min-h-0${slide}`}>
					<div className='fw-bold lh-xs mb-1 fs-lg text-center popup-step-title' role='heading' aria-level={1} tabIndex={-1} ref={focusStepTitle} data-step-title>
						{i18n.t('teamPicker.title')}
					</div>
					<div className='fg-secondary small lh-md text-center mb-3'>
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
						drillDowns={<CitiesButton onClick={() => setCityStack([allCities])} />}
						pinned={matchingCities.length > 0 ? (
							<CityMatches markets={matchingCities} list='favorites' listed={selectedFavorites} teamPacks={teamPacks} teams={crestTeams} onOpenCity={openCity} />
						) : undefined}
						hasOtherMatches={matchingCities.length > 0}
					/>
				</div>
			)}

			<div className='d-flex gap-3 pt-3 mt-auto'>
				<button type='button' className='btn btn-solid theme-accent flex-grow-1' onClick={onBack}>
					<i className='bi bi-arrow-left' /> {i18n.t('teamPicker.back')}
				</button>
				{hasPicks ? (
					<button type='button' className='btn btn-solid theme-primary flex-grow-1' onClick={onDone}>
						{i18n.t('teamPicker.done')} <i className='bi bi-check-lg' />
					</button>
				) : (
					<button type='button' className='btn btn-solid theme-accent flex-grow-1' onClick={onDone}>
						{i18n.t('teamPicker.skip')} <i className='bi bi-arrow-right' />
					</button>
				)}
			</div>
		</div>
	);
};

export default onboardingTeamPicker;
