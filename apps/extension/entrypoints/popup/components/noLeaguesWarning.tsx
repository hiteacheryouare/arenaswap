import { i18n } from '#i18n';

const noLeaguesWarning = ({ className = 'mb-3' }: { className?: string }) => (
	<div className={`setup-no-leagues-warn ${className}`}>
		<i className='bi bi-exclamation-circle me-1' />
		{i18n.t('setup.noLeaguesWarning')}
	</div>
);

export default noLeaguesWarning;
