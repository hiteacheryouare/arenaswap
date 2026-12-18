import { i18n } from '#i18n';
import { PopupHeader } from '@arenaswap/ui/src/components/popupChrome';
import FlowStepper from '../flowStepper';
import focusStepTitle from '../stepTitleFocus';

interface walkthroughStepReAccessProps {
	onNext: () => void;
	onBack: () => void;
}

const noop = () => {};

const walkthroughStepReAccess = ({ onNext, onBack }: walkthroughStepReAccessProps) => (
	<div className='popup-container d-flex flex-column'>
		<FlowStepper step={9} total={9} className='pt-5 pb-3' />

		<div className='fw-bold fs-lg text-center mb-5 popup-step-title' role='heading' aria-level={1} tabIndex={-1} ref={focusStepTitle} data-step-title>{i18n.t('stepReAccess.title')}</div>

		<div className='walkthrough-header-frame walkthrough-header-spotlight mb-5'>
			<PopupHeader
				enabled
				interactive={false}
				toggleId='wt-reaccess-demo'
				onToggleEnabled={noop}
				onOpenSettings={noop}
				onStartTour={noop}
				onOpenGuide={noop}
				onBossButton={noop}
			/>
		</div>

		<p className='fg-secondary small lh-md'>
			{i18n.t('stepReAccess.body')}
		</p>

		<div className='d-flex gap-3 mt-auto'>
			<button type='button' className='btn btn-solid theme-accent flex-grow-1' onClick={onBack}>
				<i className='bi bi-arrow-left' /> {i18n.t('stepReAccess.back')}
			</button>
			<button type='button' className='btn btn-solid theme-primary flex-grow-1' onClick={onNext}>
				{i18n.t('stepReAccess.next')} <i className='bi bi-arrow-right' />
			</button>
		</div>
	</div>
);

export default walkthroughStepReAccess;
