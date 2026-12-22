import { i18n } from '#i18n';

interface watchedTeamsBannerProps {
	count: number;
	onReview: () => void;
	onDismiss: () => void;
}

const watchedTeamsBanner = ({ count, onReview, onDismiss }: watchedTeamsBannerProps) => (
	<div className='alert popup-notice theme-primary gap-3 mb-3' role='note' data-testid='watched-teams-banner'>
		<i className='bi bi-star popup-notice-icon flex-shrink-0' aria-hidden='true' />
		<div className='flex-grow-1 min-w-0'>
			<div className='fw-bold popup-notice-title'>{i18n.t('watchedTeams.bannerTitle')}</div>
			<div>{i18n.t('watchedTeams.bannerCopy', count)}</div>
			<button type='button' className='alert-link popup-notice-action mt-2' onClick={onReview}>
				{i18n.t('watchedTeams.bannerAction')}
				<i className='bi bi-arrow-right' aria-hidden='true' />
			</button>
		</div>
		<button type='button' className='btn-close flex-shrink-0' aria-label={i18n.t('watchedTeams.bannerDismiss')} onClick={onDismiss} />
	</div>
);

export default watchedTeamsBanner;
