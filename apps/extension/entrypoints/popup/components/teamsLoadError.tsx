import { i18n } from '#i18n';

const teamsLoadError = ({ onRetry }: { onRetry: () => void }) => (
	<div className='text-center mt-5'>
		<div className='small fg-danger mb-3'>{i18n.t('teamPicker.loadError')}</div>
		<button type='button' className='btn btn-sm btn-outline theme-accent' onClick={onRetry}>{i18n.t('teamPicker.retry')}</button>
	</div>
);

export default teamsLoadError;
