import { useState } from 'react';
import { i18n } from '#i18n';
import type { EspnTeamEntry } from '@arenaswap/sideline';
import { isCollegeLeagueId } from '@arenaswap/core';
import { createFavoriteTeamKey } from '@arenaswap/core/constants';
import TeamPickerList, { type teamPickerGroup } from '../teamPickerList';
import TeamPickerRow from '../teamPickerRow';
import RivalryNameField from './rivalryNameField';
import RivalrySideSelect from './rivalrySideSelect';
import { teamLeagueLabel } from './rivalryText';
import { rivalryCandidates, teamShortName } from '../../../../utils/rivalryRows';
import { leagueOrder } from '../../../../utils/leagueOrder';

export interface newRivalry {
	teams: [string, string];
	name: string;
	sideIndex?: 0 | 1;
}

interface newRivalryPageProps {
	teams: EspnTeamEntry[];
	isLoading: boolean;
	hasError: boolean;
	onRetry: () => void;
	favoriteSideOf: (teams: readonly [string, string]) => 0 | 1 | undefined;
	onAdd: (rivalry: newRivalry) => void;
}

const noneSelected: ReadonlySet<string> = new Set();

const rivalryPickerGroup = (team: EspnTeamEntry): teamPickerGroup => {
	const college = isCollegeLeagueId(team.leagueId);
	return {
		key: college ? 'college' : team.leagueId,
		label: teamLeagueLabel(team),
		order: leagueOrder[college ? 'ncaaf' : team.leagueId] ?? 99,
	};
};

const PickedTeam = ({ team, onClear }: { team: EspnTeamEntry; onClear: () => void }) => (
	<TeamPickerRow
		team={team}
		isSelected
		sublabel={teamLeagueLabel(team)}
		pickLabel={i18n.t('rivalries.changeTeam', { team: team.name })}
		onToggle={onClear}
	/>
);

const EmptySlot = ({ label }: { label: string }) => (
	<div className='d-flex align-items-center gap-3 mt-1 py-1' data-empty-slot='true'>
		<span className='team-pick-crest team-pick-empty flex-shrink-0' aria-hidden='true' />
		<span className='fw-semibold fg-3 lh-xs small'>{label}</span>
	</div>
);

const newRivalryPage = ({ teams, isLoading, hasError, onRetry, favoriteSideOf, onAdd }: newRivalryPageProps) => {
	const [picked, setPicked] = useState<EspnTeamEntry[]>([]);
	const [query, setQuery] = useState('');
	const [name, setName] = useState('');
	const [chosenSide, setChosenSide] = useState<{ index: 0 | 1 | undefined }>();
	const [first, second] = picked;
	const pickedKeys = first && second ? [createFavoriteTeamKey(first.leagueId, first.id), createFavoriteTeamKey(second.leagueId, second.id)] as [string, string] : undefined;
	const sideIndex = chosenSide ? chosenSide.index : pickedKeys && favoriteSideOf(pickedKeys);

	const pick = (team: EspnTeamEntry) => {
		setPicked(current => [...current, team].slice(0, 2));
		setQuery('');
	};
	const clear = (index: number) => {
		setPicked(current => current.filter((_team, at) => at !== index));
		setChosenSide(undefined);
	};

	return (
		<>
			{first ? <PickedTeam team={first} onClear={() => clear(0)} /> : <EmptySlot label={i18n.t('rivalries.pickTeam')} />}
			{second ? <PickedTeam team={second} onClear={() => clear(1)} /> : <EmptySlot label={i18n.t('rivalries.pickOtherTeam')} />}
			{first && second ? (
				<>
					<RivalryNameField
						value={name}
						placeholder={i18n.t('rivalries.versus', { team: teamShortName(first), other: teamShortName(second) })}
						onCommit={setName}
					/>
					<RivalrySideSelect teams={[first, second]} sideIndex={sideIndex} onChange={index => setChosenSide({ index })} />
					<div className='mt-auto pt-5'>
						<button
							type='button'
							className='btn btn-sm btn-solid theme-primary w-100'
							onClick={() => onAdd({
								teams: pickedKeys!,
								name,
								...(sideIndex === undefined ? {} : { sideIndex }),
							})}
						>
							{i18n.t('rivalries.add')}
						</button>
					</div>
				</>
			) : (
				<div className='d-flex flex-column min-h-0 flex-grow-1 mt-3'>
					<TeamPickerList
						teams={rivalryCandidates(teams, first)}
						query={query}
						onQueryChange={setQuery}
						isLoading={isLoading}
						hasError={hasError}
						selected={noneSelected}
						onToggle={pick}
						onRetry={onRetry}
						pickLabel={team => team.name}
						searchPlaceholder={i18n.t('rivalries.searchTeams')}
						groupFor={rivalryPickerGroup}
					/>
				</div>
			)}
		</>
	);
};

export default newRivalryPage;
