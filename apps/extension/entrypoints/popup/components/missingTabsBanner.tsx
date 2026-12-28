import { i18n } from '#i18n';
import type { MissingTab } from '@arenaswap/core/types';

interface missingTabsBannerProps {
	missingTabs: MissingTab[];
	onReopen: () => void;
	onDismiss: () => void;
}

const bannerCopy = (gameCount: number, standby: boolean): string => {
	if (gameCount === 0) return i18n.t('restore.bannerCopyStandby');
	return standby ? i18n.t('restore.bannerCopyBoth', gameCount) : i18n.t('restore.bannerCopyGames', gameCount);
};

const missingTabsBanner = ({ missingTabs, onReopen, onDismiss }: missingTabsBannerProps) => {
	const gameCount = missingTabs.filter(tab => tab.gameId !== undefined).length;
	const standby = gameCount < missingTabs.length;
	return (
		<div className='alert popup-notice theme-primary gap-3' role='note' data-testid='missing-tabs-banner'>
			<i className='bi bi-arrow-counterclockwise popup-notice-icon flex-shrink-0' aria-hidden='true' />
			<div className='flex-grow-1 min-w-0'>
				<div className='fw-bold popup-notice-title'>{i18n.t('restore.bannerTitle', missingTabs.length)}</div>
				<div>{bannerCopy(gameCount, standby)}</div>
				<button type='button' className='alert-link popup-notice-action mt-2' onClick={onReopen}>
					{i18n.t('restore.bannerAction', missingTabs.length)}
					<i className='bi bi-arrow-right' aria-hidden='true' />
				</button>
			</div>
			<button type='button' className='btn-close flex-shrink-0' aria-label={i18n.t('restore.bannerDismiss')} onClick={onDismiss} />
		</div>
	);
};

export default missingTabsBanner;
