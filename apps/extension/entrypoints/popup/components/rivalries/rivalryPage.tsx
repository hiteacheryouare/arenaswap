import { i18n } from '#i18n';
import RivalryRowView from './rivalryRow';
import RivalryNameField from './rivalryNameField';
import RivalrySideSelect from './rivalrySideSelect';
import { defaultRivalryName, rivalryName, versusLine } from './rivalryText';
import { teamShortName, type rivalryRow } from '../../../../utils/rivalryRows';

interface rivalryPageProps {
	row: rivalryRow;
	onToggle: (on: boolean) => void;
	onRename: (name: string) => void;
	onSide: (sideIndex: 0 | 1 | undefined) => void;
	onRemove: () => void;
}

const countsWhere = (row: rivalryRow): string | undefined => {
	if (row.automatic) return i18n.t('rivalries.automatic', { team: teamShortName(row.teams[0]), other: teamShortName(row.teams[1]) });
	if (row.realm === 'college') return i18n.t('rivalries.countsCollege', { team: teamShortName(row.teams[0]), other: teamShortName(row.teams[1]) });
	return row.realm === 'club' ? i18n.t('rivalries.countsClubs') : undefined;
};

const rivalryPage = ({ row, onToggle, onRename, onSide, onRemove }: rivalryPageProps) => {
	const counts = countsWhere(row);
	const isCustom = row.starter === undefined && !row.automatic;
	return (
		<>
			<RivalryRowView row={row} onToggle={onToggle} />
			{counts && <div className='setting-explainer mt-2'>{counts}</div>}
			<RivalryNameField
				value={rivalryName(row) ?? ''}
				placeholder={defaultRivalryName(row) ?? versusLine(row)}
				onCommit={onRename}
			/>
			{!row.automatic && <RivalrySideSelect teams={row.teams} sideIndex={row.sideIndex} onChange={onSide} />}
			{isCustom && (
				<div className='mt-auto pt-5'>
					<button type='button' className='btn btn-sm btn-outline theme-accent w-100' onClick={onRemove}>{i18n.t('rivalries.remove')}</button>
				</div>
			)}
		</>
	);
};

export default rivalryPage;
