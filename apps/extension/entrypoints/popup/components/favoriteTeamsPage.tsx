import { useMemo, useState } from 'react';
import { i18n } from '#i18n';
import type { EspnTeamEntry } from '@arenaswap/sideline';
import { leagueLabels, teamMarketMap } from '@arenaswap/core/constants';
import type { LeagueId, TeamPack } from '@arenaswap/core/types';
import type { StoredRivalries } from '@arenaswap/core';
import { useDisplayLocale } from '@arenaswap/ui/src/components/i18nContext';
import TeamListTabs, { teamListTabId } from './teamListTabs';
import TeamPickerList from './teamPickerList';
import TeamPickerRow, { type teamList } from './teamPickerRow';
import CityMatches, { CitiesButton, CityRows, citiesMatching } from './cities/cityMatches';
import useTeams, { type teamCache } from '../useTeams';
import { favoriteTeamRows, leaguesForFavoritePicker } from '../../../utils/favoriteTeams';
import { cityAddedKeys, followedOn, marketLeagues, packListFor, teamsByKey } from '../../../utils/cityPacks';
import RivalryRowView from './rivalries/rivalryRow';
import { RivalriesButton, sortedRivalryRows } from './rivalries/rivalriesPage';
import { rivalryTitle } from './rivalries/rivalryText';
import type { rivalriesUpdate } from './rivalries/rivalryPages';
import { customRivalryTeamKeys, matchesRivalryQuery, pinnedRivalryRows, rivalryRowsFor, type rivalryRow } from '../../../utils/rivalryRows';
import { withRivalryOn } from '../../../utils/rivalryUpdates';
import WatchedTeamsBanner from './watchedTeamsBanner';

interface favoriteTeamsPageProps {
	enabledLeagues: readonly LeagueId[];
	favoriteTeamIds: ReadonlySet<string>;
	rivalTeamIds: ReadonlySet<string>;
	teamPacks: readonly TeamPack[];
	list: teamList;
	onListChange: (list: teamList) => void;
	onToggleFavoriteTeam: (leagueId: LeagueId, teamId: string) => void;
	onToggleRivalTeam: (leagueId: LeagueId, teamId: string) => void;
	onOpenCities: () => void;
	onOpenCity: (marketId: string) => void;
	rivalries: StoredRivalries;
	onRivalriesChange: rivalriesUpdate;
	onOpenRivalries: () => void;
	onOpenRivalry: (id: string) => void;
	teamCache?: teamCache;
	suggestedTeamCount?: number;
	onOpenSuggestedTeams?: () => void;
	onDismissSuggestedTeams?: () => void;
}

const panelId = 'teamListPanel';

const favoriteTeamsPage = ({
	enabledLeagues, favoriteTeamIds, rivalTeamIds, teamPacks, list, onListChange, onToggleFavoriteTeam, onToggleRivalTeam, onOpenCities, onOpenCity,
	rivalries, onRivalriesChange, onOpenRivalries, onOpenRivalry, teamCache,
	suggestedTeamCount = 0, onOpenSuggestedTeams, onDismissSuggestedTeams,
}: favoriteTeamsPageProps) => {
	const [query, setQuery] = useState('');
	const [leagues] = useState(() => leaguesForFavoritePicker(enabledLeagues, [...favoriteTeamIds, ...rivalTeamIds, ...customRivalryTeamKeys(rivalries)]));
	const locale = useDisplayLocale();
	const { teams, isLoading, hasError, retry } = useTeams(leagues, teamCache);

	const isRivals = list === 'rivals';
	const packList = packListFor(list);
	const selected = isRivals ? rivalTeamIds : favoriteTeamIds;
	const otherListSelected = isRivals ? favoriteTeamIds : rivalTeamIds;
	const toggle = (team: EspnTeamEntry) => (isRivals ? onToggleRivalTeam : onToggleFavoriteTeam)(team.leagueId, team.id);

	const followed = followedOn(teamPacks, packList);
	const matchingCities = citiesMatching(query);
	const needsCityCrests = matchingCities.length > 0 || teamPacks.length > 0;
	const crestLeagues = useMemo(() => marketLeagues.filter(league => !leagues.includes(league)), [leagues]);
	const cityCrests = useTeams(needsCityCrests ? crestLeagues : [], teamCache);
	const crestTeams = useMemo(() => teamsByKey([...teams, ...cityCrests.teams]), [teams, cityCrests.teams]);

	const trackedTeams = useMemo(() => {
		const trackedLeagues = new Set(enabledLeagues);
		return teams.filter(team => trackedLeagues.has(team.leagueId));
	}, [teams, enabledLeagues]);
	const rivalryRows = useMemo(() => (isRivals ? sortedRivalryRows(rivalryRowsFor(rivalries, trackedTeams, teams, { favoriteTeamIds, rivalTeamIds }), locale) : []), [isRivals, rivalries, trackedTeams, teams, favoriteTeamIds, rivalTeamIds, locale]);
	const matchingRivalries = query.trim() ? rivalryRows.filter(row => matchesRivalryQuery(row, rivalryTitle(row), query)) : [];
	const pinnedRivalries = query.trim() ? [] : pinnedRivalryRows(rivalryRows, favoriteTeamIds);
	const rivalryRowFor = (row: rivalryRow) => (
		<RivalryRowView
			key={row.id}
			row={row}
			onOpen={() => onOpenRivalry(row.id)}
			onToggle={on => onRivalriesChange(current => withRivalryOn(current, row.id, on))}
		/>
	);

	const addedByCities = cityAddedKeys(teamPacks, packList);
	const singleTeams = new Set([...selected].filter(key => !addedByCities.has(key)));
	const pinnedRows = query.trim() ? [] : favoriteTeamRows(teams, singleTeams, enabledLeagues);
	const hasPinned = !query.trim() && (followed.length > 0 || pinnedRows.length > 0);

	const cityRowProps = { list, listed: selected, teamPacks, teams: crestTeams, onOpenCity };
	const followedMarkets = followed.flatMap(pack => teamMarketMap.get(pack.market) ?? []);

	const pinned = query.trim() ? (
		<>
			{matchingRivalries.length > 0 && (
				<div>
					<div className='fw-bold popup-section-label mt-3'>{i18n.t('rivalries.heading')}</div>
					{matchingRivalries.map(rivalryRowFor)}
				</div>
			)}
			{matchingCities.length > 0 && <CityMatches markets={matchingCities} {...cityRowProps} />}
		</>
	) : (
		<>
			{hasPinned && (
		<div>
			<div className='fw-bold popup-section-label mt-3'>{isRivals ? i18n.t('teamPicker.yourRivals') : i18n.t('teamPicker.yourFavorites')}</div>
			<CityRows markets={followedMarkets} {...cityRowProps} />
			{pinnedRows.map(row => (
				<TeamPickerRow
					key={row.key}
					team={row.team}
					list={list}
					isSelected
					sublabel={row.isTracked
						? leagueLabels[row.team.leagueId]
						: i18n.t('teamPicker.leagueNotTracked', { league: leagueLabels[row.team.leagueId] })}
					onToggle={() => toggle(row.team)}
				/>
			))}
		</div>
			)}
			{pinnedRivalries.length > 0 && (
				<div>
					<div className='fw-bold popup-section-label mt-3'>{i18n.t('rivalries.yourRivalries')}</div>
					{pinnedRivalries.map(rivalryRowFor)}
				</div>
			)}
		</>
	);

	return (
		<div className='d-flex flex-column min-h-0 flex-grow-1'>
			<TeamListTabs list={list} panelId={panelId} onChange={onListChange} />
			<div id={panelId} role='tabpanel' aria-labelledby={teamListTabId(list)} className='d-flex flex-column min-h-0 flex-grow-1'>
				{isRivals && <div className='setting-explainer mb-3'>{i18n.t('teamPicker.rivalsExplainer')}</div>}
				{!isRivals && suggestedTeamCount > 0 && onOpenSuggestedTeams && onDismissSuggestedTeams && (
					<WatchedTeamsBanner count={suggestedTeamCount} onReview={onOpenSuggestedTeams} onDismiss={onDismissSuggestedTeams} />
				)}
				<TeamPickerList
					teams={trackedTeams}
					query={query}
					onQueryChange={setQuery}
					isLoading={isLoading}
					hasError={hasError}
					list={list}
					selected={selected}
					otherListSelected={otherListSelected}
					onToggle={toggle}
					onRetry={retry}
					pinned={pinned}
					belowSearch={isRivals ? (
						<div className='d-flex gap-4'>
							<CitiesButton onClick={onOpenCities} />
							<RivalriesButton onClick={onOpenRivalries} />
						</div>
					) : <CitiesButton onClick={onOpenCities} />}
					hasOtherMatches={matchingCities.length > 0 || matchingRivalries.length > 0}
				/>
			</div>
		</div>
	);
};

export default favoriteTeamsPage;
