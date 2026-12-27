import { i18n } from '#i18n';
import useDocumentTheme from '@arenaswap/ui/src/components/useDocumentTheme';
import { openBackupTab } from '../../../../utils/settingsBackup';
import { fullLogoSrc } from '../../../../utils/theme';
import FeatureRow from '../featureRow';
import FlowStepper from '../flowStepper';
import focusStepTitle from '../stepTitleFocus';

interface onboardingTabControlProps {
	onNext: () => void;
}

const onboardingTabControl = ({ onNext }: onboardingTabControlProps) => {
	const theme = useDocumentTheme();

	return (
		<div className='popup-container d-flex flex-column'>
			<FlowStepper step={1} total={3} className='pt-5 pb-3' />

			<div className='onb-logo-wrap d-flex justify-content-center pt-3 pb-5'>
				<img
					src={fullLogoSrc(theme)}
					alt='ArenaSwap'
					className='arenaswap-logo'
				/>
			</div>

			<div className='onb-content-wrap d-flex flex-column flex-grow-1'>
				<div className='fw-bold lh-xs mb-5 fs-lg text-center popup-step-title' role='heading' aria-level={1} tabIndex={-1} ref={focusStepTitle} data-step-title>{i18n.t('tabControl.title')}</div>

				<div className='d-flex flex-column gap-5 mb-5'>
					<FeatureRow icon='bi-tv' title={i18n.t('tabControl.feature1Title')} body={i18n.t('tabControl.feature1Body')} />
					<FeatureRow icon='bi-collection-play' title={i18n.t('tabControl.feature2Title')} body={i18n.t('tabControl.feature2Body')} />
					<FeatureRow icon='bi-sliders' title={i18n.t('tabControl.feature3Title')} body={i18n.t('tabControl.feature3Body')} />
				</div>

				<div className='d-flex flex-column mt-auto'>
					<button type='button' className='btn btn-solid theme-primary w-100' onClick={onNext}>
						{i18n.t('tabControl.gotIt')} <i className='bi bi-arrow-right' />
					</button>
					<button type='button' id='onboardingImport' className='btn btn-link btn-sm p-0 fg-secondary onb-import-link mt-3 align-self-center text-center' onClick={() => openBackupTab('import')}>
						{i18n.t('tabControl.importBackup')}
					</button>
				</div>
			</div>
		</div>
	);
};

export default onboardingTabControl;
