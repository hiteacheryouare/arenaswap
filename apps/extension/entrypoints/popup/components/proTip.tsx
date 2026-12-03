import { useState } from 'react';
import { i18n } from '#i18n';
import fullScreenShortcut from '../../../utils/fullScreenShortcut';

type proTipContext = 'main' | 'detail' | 'general';

interface proTipProps {
	context?: proTipContext;
	chance?: number;
}

const tipsByContext: Record<proTipContext, string[]> = {
	general: [
		i18n.t('proTip.general.t0'),
		i18n.t('proTip.general.t1'),
		i18n.t('proTip.general.t2'),
		i18n.t('proTip.general.t3'),
		i18n.t('proTip.general.t4'),
		i18n.t('proTip.general.t6'),
		i18n.t('proTip.general.t7', { shortcut: fullScreenShortcut() }),
		i18n.t('proTip.general.t8'),
		i18n.t('proTip.general.t9'),
		i18n.t('proTip.general.t10'),
	],
	main: [
		i18n.t('proTip.main.t0'),
		i18n.t('proTip.main.t1'),
		i18n.t('proTip.main.t2'),
		i18n.t('proTip.main.t3'),
		i18n.t('proTip.main.t4'),
		i18n.t('proTip.main.t5'),
		i18n.t('proTip.main.t6'),
		i18n.t('proTip.main.t7'),
		i18n.t('proTip.main.t8'),
		i18n.t('proTip.main.t9'),
		i18n.t('proTip.main.t10'),
		i18n.t('proTip.main.t11'),
		i18n.t('proTip.main.t12'),
		i18n.t('proTip.main.t13'),
		i18n.t('proTip.main.t14'),
		i18n.t('proTip.main.t15'),
		i18n.t('proTip.main.t16'),
		i18n.t('proTip.main.t17'),
		i18n.t('proTip.main.t18'),
		i18n.t('proTip.main.t19'),
	],
	detail: [
		i18n.t('proTip.detail.t0'),
		i18n.t('proTip.detail.t1'),
		i18n.t('proTip.detail.t2'),
		i18n.t('proTip.detail.t3'),
		i18n.t('proTip.detail.t4'),
		i18n.t('proTip.detail.t5'),
		i18n.t('proTip.detail.t6'),
		i18n.t('proTip.detail.t7'),
		i18n.t('proTip.detail.t8'),
	],
};

const pickTip = (context: proTipContext): string | null => {
	const pool = [...tipsByContext.general, ...tipsByContext[context]];
	if (pool.length === 0) return null;
	return pool[Math.floor(Math.random() * pool.length)] ?? null;
};

const proTip = ({ context = 'general', chance = 0.05 }: proTipProps) => {
	const [tip] = useState<string | null>(() => (Math.random() < chance ? pickTip(context) : null));
	if (!tip) return null;
	return (
		<div className='alert popup-notice theme-secondary gap-3' role='note'>
			<i className='bi bi-lightbulb popup-notice-icon flex-shrink-0' aria-hidden='true' />
			<div>
				<span className='fw-bold'>{i18n.t('proTip.label')}</span> {tip}
			</div>
		</div>
	);
};

export default proTip;
