import { useId } from 'react';
import { i18n } from '#i18n';
import type { EspnTeamEntry } from '@arenaswap/sideline';
import CrestDisc from '@arenaswap/ui/src/components/crestDisc';
import SelectDropdown from '../selectDropdown';

type sideChoice = 'none' | '0' | '1';

interface rivalrySideSelectProps {
	teams: readonly [EspnTeamEntry, EspnTeamEntry];
	sideIndex?: 0 | 1;
	onChange: (sideIndex: 0 | 1 | undefined) => void;
}

const crest = (team: EspnTeamEntry) => (
	<CrestDisc logo={team.logo} abbreviation={team.abbreviation} discClassName='team-mark-disc' crestClassName='team-mark-crest' fallback='blank' />
);

const rivalrySideSelect = ({ teams, sideIndex, onChange }: rivalrySideSelectProps) => {
	const labelId = useId();
	return (
		<div className='mt-3'>
			<div id={labelId} className='fg-secondary setting-toggle-label mb-1'>{i18n.t('rivalries.sideLabel')}</div>
			<SelectDropdown<sideChoice>
				id='rivalrySide'
				labelId={labelId}
				value={sideIndex === undefined ? 'none' : sideIndex === 0 ? '0' : '1'}
				options={[
					{ value: 'none', label: i18n.t('rivalries.sideNeither'), icon: 'bi-dash-circle' },
					{ value: '0', label: teams[0].name, image: crest(teams[0]) },
					{ value: '1', label: teams[1].name, image: crest(teams[1]) },
				]}
				onChange={choice => onChange(choice === 'none' ? undefined : choice === '0' ? 0 : 1)}
			/>
			<div className='setting-explainer mt-2'>{i18n.t('rivalries.sideExplainer')}</div>
		</div>
	);
};

export default rivalrySideSelect;
