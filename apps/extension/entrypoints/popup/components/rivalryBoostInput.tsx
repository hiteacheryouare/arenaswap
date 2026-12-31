import { i18n } from '#i18n';
import BoostPointsInput from './boostPointsInput';
import SettingTooltipIcon from './settingTooltipIcon';

interface rivalryBoostInputProps {
	value: number;
	onChange: (val: number) => void;
}

const rivalryBoostInput = ({ value, onChange }: rivalryBoostInputProps) => (
	<div>
		<div className='d-flex align-items-center gap-1 mb-1'>
			<label className='fg-secondary setting-toggle-label' htmlFor='rivalryBoostInput'>
				<i className='bi bi-fire me-1 fg-primary' />{i18n.t('rivalryBoost.label')}
			</label>
			<SettingTooltipIcon text={i18n.t('rivalryBoost.explainer')} label={i18n.t('rivalryBoost.label')} />
		</div>
		<BoostPointsInput id='rivalryBoostInput' value={value} onChange={onChange} className='form-control form-control-sm' unit={i18n.t('rivalryBoost.unit')} />
	</div>
);

export default rivalryBoostInput;
