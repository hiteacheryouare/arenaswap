import { i18n } from '#i18n';

interface releaseNotesBannerProps {
	version: string;
	onDismiss: () => void;
	onReadNotes: () => void;
}

const releaseNotesBanner = ({ version, onDismiss, onReadNotes }: releaseNotesBannerProps) => (
	<div className='alert popup-notice theme-primary gap-3' role='note' data-testid='release-notes-banner'>
		<i className='bi bi-stars popup-notice-icon flex-shrink-0' aria-hidden='true' />
		<div className='flex-grow-1 min-w-0'>
			<div className='fw-bold popup-notice-title'>{i18n.t('releaseNotes.title', { version })}</div>
			<div>{i18n.t('releaseNotes.copy')}</div>
			<button type='button' className='alert-link popup-notice-action mt-2' onClick={onReadNotes}>
				{i18n.t('releaseNotes.read')}
				<i className='bi bi-arrow-right' aria-hidden='true' />
			</button>
		</div>
		<button type='button' className='btn-close flex-shrink-0' aria-label={i18n.t('releaseNotes.dismiss')} onClick={onDismiss} />
	</div>
);

export default releaseNotesBanner;
