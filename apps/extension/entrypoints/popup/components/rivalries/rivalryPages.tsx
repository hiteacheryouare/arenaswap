import { useMemo } from 'react';
import { i18n } from '#i18n';
import { automaticRivalryId, customRivalryPairKey, customTeamKey, defaultSideIndex, favoriteRivalryKeys, rivalryTeamKey } from '@arenaswap/core';
import type { StoredRivalries } from '@arenaswap/core';
import type { LeagueId } from '@arenaswap/core/types';
import LoadingMessage from '@arenaswap/ui/src/components/loadingMessage';
import RivalriesPage from './rivalriesPage';
import RivalryPage from './rivalryPage';
import NewRivalryPage, { type newRivalry } from './newRivalryPage';
import { rivalryTitle } from './rivalryText';
import type { teamsState } from '../../useTeams';
import { rivalryRowsFor, storedSideFor, type rivalryRow, type rivalryTeamLists } from '../../../../utils/rivalryRows';
import {
	withCustomRivalryAdded,
	withCustomRivalryRemoved,
	withRivalryRenamed,
	withRivalrySide,
	withRivalryOn,
} from '../../../../utils/rivalryUpdates';

export const allRivalries = 'all';
export const newRivalryPage = 'new';

export type rivalriesUpdate = (update: (current: StoredRivalries) => StoredRivalries) => void;

interface rivalryPagesProps {
	stack: readonly string[];
	enabledLeagues: readonly LeagueId[];
	rivalries: StoredRivalries;
	teamLists: rivalryTeamLists;
	directory: teamsState;
	onStackChange: (stack: string[]) => void;
	onRivalriesChange: rivalriesUpdate;
}

export const renameTo = (row: rivalryRow, name: string): string => (
	row.starter && !name.trim() ? row.starter.name ?? '' : name
);

const rivalryPages = ({ stack, enabledLeagues, rivalries, teamLists, directory, onStackChange, onRivalriesChange }: rivalryPagesProps) => {
	const page = stack.at(-1) ?? allRivalries;
	const tracked = useMemo(() => new Set(enabledLeagues), [enabledLeagues]);
	const trackedTeams = useMemo(() => directory.teams.filter(team => tracked.has(team.leagueId)), [directory.teams, tracked]);
	const rows = useMemo(() => rivalryRowsFor(rivalries, trackedTeams, directory.teams, teamLists), [rivalries, trackedTeams, directory.teams, teamLists]);
	const row = rows.find(candidate => candidate.id === page);
	const favoriteKeys = useMemo(() => favoriteRivalryKeys(teamLists.favoriteTeamIds), [teamLists.favoriteTeamIds]);
	const favoriteSideOf = (teams: readonly [string, string]) => defaultSideIndex([customTeamKey(teams[0]) ?? teams[0], customTeamKey(teams[1]) ?? teams[1]], favoriteKeys);

	const push = (next: string) => onStackChange([...stack, next]);
	const back = () => onStackChange(stack.slice(0, -1));

	const add = ({ teams, name, sideIndex }: newRivalry) => {
		const fallback = favoriteSideOf(teams);
		const side = storedSideFor({ sides: teams, ...(fallback === undefined ? {} : { defaultSideIndex: fallback }) }, sideIndex);
		const automatic = rows.find(candidate => candidate.automatic && candidate.id === automaticRivalryId(customRivalryPairKey({ teams })));
		const result = automatic
			? { ok: false as const, problem: 'exists' as const, id: automatic.id }
			: withCustomRivalryAdded(rivalries, { teams, ...(name.trim() ? { name } : {}), ...(side ? { side } : {}) });
		if (result.ok) {
			onRivalriesChange(() => result.rivalries);
			back();
			return;
		}
		const existing = result.problem === 'exists' ? rows.find(candidate => candidate.id === result.id) : undefined;
		if (!existing) return;
		const pickedKey = sideIndex === undefined ? undefined : customTeamKey(teams[sideIndex]);
		const existingSide = pickedKey === undefined ? undefined : existing.teams.findIndex(team => rivalryTeamKey(team.leagueId, team.id) === pickedKey);
		const nextSide = existingSide === 0 || existingSide === 1 ? existingSide : undefined;
		onRivalriesChange(current => {
			let next = withRivalryOn(current, existing.id, true);
			if (name.trim()) next = withRivalryRenamed(next, existing.id, name);
			if (!existing.automatic && nextSide !== existing.sideIndex) next = withRivalrySide(next, existing.id, storedSideFor(existing, nextSide));
			return next;
		});
		onStackChange([...stack.slice(0, -1), existing.id]);
	};

	const title = page === allRivalries ? i18n.t('rivalries.heading') : page === newRivalryPage ? i18n.t('rivalries.newHeading') : row ? rivalryTitle(row) : i18n.t('rivalries.heading');

	const content = () => {
		if (page === newRivalryPage) {
			return <NewRivalryPage teams={trackedTeams} favoriteSideOf={favoriteSideOf} isLoading={directory.isLoading} hasError={directory.hasError} onRetry={directory.retry} onAdd={add} />;
		}
		if (directory.isLoading) return <LoadingMessage message={i18n.t('teamPicker.loading')} label={i18n.t('teamPicker.loading')} />;
		if (row && page !== allRivalries) {
			return (
				<RivalryPage
					row={row}
					onToggle={on => onRivalriesChange(current => withRivalryOn(current, row.id, on))}
					onRename={name => onRivalriesChange(current => withRivalryRenamed(current, row.id, renameTo(row, name)))}
					onSide={sideIndex => onRivalriesChange(current => withRivalrySide(current, row.id, storedSideFor(row, sideIndex)))}
					onRemove={() => {
						onRivalriesChange(current => withCustomRivalryRemoved(current, row.id));
						back();
					}}
				/>
			);
		}
		return (
			<RivalriesPage
				rows={rows}
				customCount={rivalries.custom.length}
				hasError={directory.hasError}
				onRetry={directory.retry}
				onOpen={push}
				onToggle={(id, on) => onRivalriesChange(current => withRivalryOn(current, id, on))}
				onAdd={() => push(newRivalryPage)}
			/>
		);
	};

	return (
		<>
			<button type='button' className='setup-header' onClick={back}>
				<i className='bi bi-arrow-left' />
				{title}
			</button>
			{content()}
		</>
	);
};

export default rivalryPages;
