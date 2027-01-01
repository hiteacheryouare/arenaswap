import { useState } from 'react';
import { i18n } from '#i18n';
import { PopupHeader } from '@arenaswap/ui/src/components/popupChrome';
import FlowStepper from '../flowStepper';
import focusStepTitle from '../stepTitleFocus';
import type { walkthroughStepProps } from './walkthroughStepProps';

const noop = () => {};

const walkthroughStepToggle = ({ step, total, onNext }: walkthroughStepProps) => {
	const [enabled, setEnabled] = useState(true);

	return (
		<div className='popup-container d-flex flex-column'>
			<FlowStepper step={step} total={total} className='pt-5 pb-3' />

			<div className='fw-bold fs-lg text-center mb-1 popup-step-title' role='heading' aria-level={1} tabIndex={-1} ref={focusStepTitle} data-step-title>{i18n.t('stepToggle.title')}</div>
			<div className='fg-secondary small text-center mb-5 lh-md'>
				{i18n.t('stepToggle.subtitle')}
			</div>

			<div className='walkthrough-header-frame'>
				<PopupHeader
					enabled={enabled}
					interactive={false}
					switchInteractive
					toggleId='wt-toggle-demo'
					onToggleEnabled={() => setEnabled(on => !on)}
					onOpenSettings={noop}
					onStartTour={noop}
					onOpenGuide={noop}
					onBossButton={noop}
				/>
			</div>

			<div className='fg-secondary small text-center lh-md mt-3 mb-5' aria-live='polite'>
				{enabled ? i18n.t('stepToggle.statusActive') : i18n.t('stepToggle.statusPaused')}
			</div>

			<p className='fg-secondary small lh-md'>
				{i18n.t('stepToggle.body')}
			</p>

			<button type='button' className='btn btn-solid theme-primary w-100 mt-auto' onClick={onNext}>
				{i18n.t('stepToggle.next')} <i className='bi bi-arrow-right' />
			</button>
		</div>
	);
};

export default walkthroughStepToggle;
