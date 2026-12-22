import { useMemo, type ReactNode } from 'react';
import { i18n } from '#i18n';
import type { EspnTeamEntry } from '@arenaswap/sideline';
import { createFavoriteTeamKey, leagueLabels } from '@arenaswap/core/constants';
import TeamPickerRow, { type teamList } from './teamPickerRow';
import { matchesTeamQuery } from '../../../utils/favoriteTeams';
import { leagueOrder } from '../../../utils/leagueOrder';
import { useDisplayLocale } from '@arenaswap/ui/src/components/i18nContext';
import LoadingMessage from '@arenaswap/ui/src/components/loadingMessage';

export interface teamPickerGroup {
	key: string;
	label: string;
	order: number;
}

const leagueGroup = (team: EspnTeamEntry): teamPickerGroup => ({
	key: team.leagueId,
	label: leagueLabels[team.leagueId] ?? team.leagueId.toUpperCase(),
	order: leagueOrder[team.leagueId] ?? 99,
});

interface teamPickerListProps {
	teams: EspnTeamEntry[];
	query: string;
	onQueryChange: (query: string) => void;
	isLoading: boolean;
	hasError: boolean;
	list?: teamList;
	selected: ReadonlySet<string>;
	otherListSelected?: ReadonlySet<string>;
	onToggle: (team: EspnTeamEntry) => void;
	onRetry: () => void;
	pinned?: ReactNode;
	drillDowns?: ReactNode;
	hasOtherMatches?: boolean;
	pickLabel?: (team: EspnTeamEntry) => string;
	searchPlaceholder?: string;
	groupFor?: (team: EspnTeamEntry) => teamPickerGroup;
}

const teamPickerList = ({
	teams, query, onQueryChange, isLoading, hasError, list = 'favorites', selected, otherListSelected, onToggle, onRetry, pinned, drillDowns, hasOtherMatches = false, pickLabel,
	searchPlaceholder = i18n.t('teamPicker.searchPlaceholder'), groupFor = leagueGroup,
}: teamPickerListProps) => {
	const locale = useDisplayLocale();
	const groups = useMemo(() => {
		const collator = new Intl.Collator(locale);
		const grouped = new Map<string, { group: teamPickerGroup; teams: EspnTeamEntry[] }>();
		for (const team of teams) {
			if (!matchesTeamQuery(team, query)) continue;
			const group = groupFor(team);
			const entry = grouped.get(group.key) ?? { group, teams: [] };
			entry.teams.push(team);
			grouped.set(group.key, entry);
		}
		return [...grouped.values()]
			.toSorted((a, b) => a.group.order - b.group.order)
			.map(({ group, teams: groupTeams }) => ({
				group,
				teams: groupTeams.toSorted((a, b) => collator.compare(a.name ?? '', b.name ?? '')),
			}));
	}, [teams, query, locale, groupFor]);

	return (
		<>
			<label className='form-control form-control-sm form-adorn mb-3'>
				<span className='form-adorn-icon' aria-hidden='true'><i className='bi bi-search' /></span>
				<input
					type='search'
					className='form-ghost'
					placeholder={searchPlaceholder}
					aria-label={searchPlaceholder}
					value={query}
					onChange={e => onQueryChange(e.target.value)}
				/>
			</label>

			<div className='overflow-auto'>
				{drillDowns && !query.trim() && <div className='settings-index'>{drillDowns}</div>}
				{isLoading && <LoadingMessage message={i18n.t('teamPicker.loading')} label={i18n.t('teamPicker.loading')} />}

				{hasError && !isLoading && (
					<div className='text-center mt-5'>
						<div className='small fg-danger mb-3'>{i18n.t('teamPicker.loadError')}</div>
						<button type='button' className='btn btn-sm btn-outline theme-accent' onClick={onRetry}>{i18n.t('teamPicker.retry')}</button>
					</div>
				)}

				{!isLoading && (!hasError || teams.length > 0) && (
					<>
						{pinned}
						{groups.map(({ group, teams: groupTeams }) => (
							<div key={group.key}>
								<div className='fw-bold popup-section-label mt-3'>{group.label}</div>
								{groupTeams.map(team => {
									const key = createFavoriteTeamKey(team.leagueId, team.id);
									return (
										<TeamPickerRow
											key={key}
											team={team}
											list={list}
											isSelected={selected.has(key)}
											isOnOtherList={otherListSelected?.has(key)}
											pickLabel={pickLabel?.(team)}
											onToggle={() => onToggle(team)}
										/>
									);
								})}
							</div>
						))}
						{groups.length === 0 && query && !hasOtherMatches && (
							<div className='small fg-secondary text-center text-break mt-5'>
								{i18n.t('teamPicker.noMatch', { query })}
							</div>
						)}
					</>
				)}
			</div>
		</>
	);
};

export default teamPickerList;
