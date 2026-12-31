import { useState } from 'react';
import { i18n } from '#i18n';
import { createFavoriteTeamKey, leagueLabels } from '@arenaswap/core/constants';
import CrestDisc from '@arenaswap/ui/src/components/crestDisc';
import LoadingMessage from '@arenaswap/ui/src/components/loadingMessage';
import TeamsLoadError from './teamsLoadError';
import type { teamsState } from '../useTeams';

interface watchedTeamsViewProps {
	teamKeys: readonly string[];
	directory: teamsState;
	onApply: (followed: string[], passed: string[]) => void;
	onBack: () => void;
}

const watchedTeamsView = ({ teamKeys, directory, onApply, onBack }: watchedTeamsViewProps) => {
	const byKey = new Map(directory.teams.map(team => [createFavoriteTeamKey(team.leagueId, team.id), team]));
	const rows = teamKeys.flatMap(key => {
		const team = byKey.get(key);
		return team ? [{ key, team }] : [];
	});
	const [unchecked, setUnchecked] = useState<ReadonlySet<string>>(() => new Set());
	const checked = rows.filter(row => !unchecked.has(row.key)).map(row => row.key);

	const toggle = (key: string) => setUnchecked(current => {
		const next = new Set(current);
		if (!next.delete(key)) next.add(key);
		return next;
	});

	return (
		<div className='d-flex flex-column flex-grow-1'>
			<button type='button' className='setup-header' onClick={onBack}>
				<i className='bi bi-arrow-left' />
				{i18n.t('watchedTeams.header')}
			</button>
			<div className='settings-page-lede'>{i18n.t('watchedTeams.lede')}</div>
			{directory.isLoading && <LoadingMessage message={i18n.t('teamPicker.loading')} label={i18n.t('teamPicker.loading')} />}
			{directory.hasError && <TeamsLoadError onRetry={directory.retry} />}
			<div className='suggest-list'>
				{rows.map(({ key, team }) => (
					<label key={key} className='suggest-row' htmlFor={`watched-${key}`}>
						<input
							type='checkbox'
							id={`watched-${key}`}
							className='check my-0'
							checked={!unchecked.has(key)}
							onChange={() => toggle(key)}
						/>
						<CrestDisc
							logo={team.logo}
							abbreviation={(team.abbreviation ?? team.name ?? '?').slice(0, 3)}
							discClassName='team-pick-crest flex-shrink-0'
							crestClassName='team-pick-crest-logo'
							loading='lazy'
						/>
						<span className='d-block min-w-0'>
							<span className='d-block fw-semibold fg-body lh-xs small'>{team.name}</span>
							<span className='d-block setting-explainer lh-xs'>{leagueLabels[team.leagueId]}</span>
						</span>
					</label>
				))}
			</div>
			<div className='mt-auto pt-5'>
				<button
					type='button'
					className='btn btn-sm btn-solid theme-primary w-100'
					disabled={checked.length === 0}
					onClick={() => onApply(checked, rows.filter(row => unchecked.has(row.key)).map(row => row.key))}
				>
					{checked.length === 0 ? i18n.t('watchedTeams.followNone') : i18n.t('watchedTeams.follow', checked.length)}
				</button>
			</div>
		</div>
	);
};

export default watchedTeamsView;
