import { i18n } from '#i18n';
import { defaultSwitchDelaySecs, streamDelaySliderSteps } from '@arenaswap/core';
import { formatSecondsLabel } from '../../../utils/secondsLabel';
import FormRange from './formRange';
import SettingTooltipIcon from './settingTooltipIcon';

interface streamDelaySliderProps {
	value: number;
	onChange: (val: number) => void;
}

const steps = streamDelaySliderSteps;

const formatSeconds = (secs: number): string => (
	secs === 0 ? i18n.t('streamDelay.off') : formatSecondsLabel(secs, i18n.t)
);

const streamDelaySlider = ({ value, onChange }: streamDelaySliderProps) => {
	const idx = steps.indexOf(value);
	const currentIdx = idx >= 0 ? idx : steps.indexOf(defaultSwitchDelaySecs);

	return (
		<div>
			<div className='d-flex justify-content-between align-items-center gap-2 mb-1'>
				<div className='d-flex align-items-center gap-1 min-w-0'>
					<label htmlFor='stream-delay-range' className='fg-secondary setting-toggle-label'><i className='bi bi-hourglass-split me-1 fg-primary' />{i18n.t('streamDelay.label')}</label>
					<SettingTooltipIcon text={i18n.t('streamDelay.explainer')} label={i18n.t('streamDelay.label')} />
				</div>
				<span className='fw-semibold setting-value-label text-end'>{formatSeconds(steps[currentIdx]!)}</span>
			</div>
			<FormRange
				id='stream-delay-range'
				min={0}
				max={steps.length - 1}
				step={1}
				value={currentIdx}
				aria-valuetext={formatSeconds(steps[currentIdx]!)}
				onChange={e => onChange(steps[Number(e.target.value)]!)}
			/>
			<div className='d-flex justify-content-between'>
				<span className='setting-explainer'>{formatSeconds(steps[0]!)}</span>
				<span className='setting-explainer'>{formatSeconds(steps[steps.length - 1]!)}</span>
			</div>
		</div>
	);
};

export default streamDelaySlider;
