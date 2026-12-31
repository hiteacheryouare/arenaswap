import { useMemo, useState } from 'react';
import { i18n } from '#i18n';
import { customRivalryLimit } from '@arenaswap/core';
import { useDisplayLocale } from '@arenaswap/ui/src/components/i18nContext';
import RivalryRowView from './rivalryRow';
import TeamsLoadError from '../teamsLoadError';
import SettingsIndexRow from '../settingsIndexRow';
import { groupLabel, rivalryTitle } from './rivalryText';
import { groupOrder, matchesRivalryQuery, type rivalryGroup, type rivalryRow } from '../../../../utils/rivalryRows';

interface rivalriesPageProps {
	rows: readonly rivalryRow[];
	customCount: number;
	hasError: boolean;
	onRetry: () => void;
	onOpen: (id: string) => void;
	onToggle: (id: string, on: boolean) => void;
	onAdd: () => void;
}

export const sortedRivalryRows = (rows: readonly rivalryRow[], locale: string | undefined): rivalryRow[] => {
	const collator = new Intl.Collator(locale);
	return rows.toSorted((a, b) => groupOrder(a.group) - groupOrder(b.group) || collator.compare(rivalryTitle(a), rivalryTitle(b)));
};

export const RivalriesButton = ({ onClick }: { onClick: () => void }) => (
	<SettingsIndexRow icon='fire' label={i18n.t('rivalries.heading')} browse='rivalries' onClick={onClick} />
);

const rivalriesPage = ({ rows, customCount, hasError, onRetry, onOpen, onToggle, onAdd }: rivalriesPageProps) => {
	const [query, setQuery] = useState('');
	const locale = useDisplayLocale();
	const atCap = customCount >= customRivalryLimit;

	const groups = useMemo(() => {
		const matching = sortedRivalryRows(rows, locale).filter(row => matchesRivalryQuery(row, rivalryTitle(row), query));
		const byGroup = new Map<rivalryGroup, rivalryRow[]>();
		for (const row of matching) byGroup.set(row.group, [...(byGroup.get(row.group) ?? []), row]);
		return [...byGroup.entries()];
	}, [rows, locale, query]);

	return (
		<>
			<div className='setting-explainer mb-3'>
				{atCap ? i18n.t('rivalries.atLimit', { count: customRivalryLimit }) : i18n.t('rivalries.explainer')}
			</div>
			<label className='form-control form-control-sm form-adorn mb-3'>
				<span className='form-adorn-icon' aria-hidden='true'><i className='bi bi-search' /></span>
				<input
					type='search'
					className='form-ghost'
					placeholder={i18n.t('rivalries.searchPlaceholder')}
					aria-label={i18n.t('rivalries.searchPlaceholder')}
					value={query}
					onChange={e => setQuery(e.target.value)}
				/>
			</label>
			<div className='overflow-auto'>
				<div className='settings-index'>
					<SettingsIndexRow icon='plus-lg' label={i18n.t('rivalries.add')} browse='addRivalry' onClick={onAdd} disabled={atCap} />
				</div>
				{hasError && <TeamsLoadError onRetry={onRetry} />}
				{groups.map(([group, groupRows]) => (
					<div key={group}>
						<div className='fw-bold popup-section-label mt-3'>{groupLabel(group)}</div>
						{groupRows.map(row => (
							<RivalryRowView
								key={row.id}
								row={row}
								showLeague={group === 'custom'}
								onOpen={() => onOpen(row.id)}
								onToggle={on => onToggle(row.id, on)}
							/>
						))}
					</div>
				))}
				{groups.length === 0 && query.trim() && (
					<div className='small fg-secondary text-center text-break mt-5'>{i18n.t('rivalries.noMatch', { query })}</div>
				)}
			</div>
		</>
	);
};

export default rivalriesPage;
