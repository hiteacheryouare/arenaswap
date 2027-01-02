import { i18n } from '#i18n';
import ToggleSwitch from '@arenaswap/ui/src/components/toggleSwitch';
import SettingTooltipIcon from '../settingTooltipIcon';
import type { setupViewProps } from '../setupView';

const settingsDvrPage = ({ prefs, prefsLoaded, onTogglePref }: Pick<setupViewProps, 'prefs' | 'prefsLoaded' | 'onTogglePref'>) => (
	<>
		<div className='d-flex justify-content-between align-items-center'>
			<div className='d-flex align-items-center gap-1'>
				<label className='fg-secondary setting-toggle-label' htmlFor='keepFinalToggle'>{i18n.t('setup.keepFinalGames')}</label>
				<SettingTooltipIcon text={i18n.t('setup.keepFinalGamesExplainer')} label={i18n.t('setup.keepFinalGames')} />
			</div>
			<ToggleSwitch id='keepFinalToggle' checked={prefs.keepFinalGames} onChange={() => onTogglePref('keepFinalGames')} disabled={!prefsLoaded} />
		</div>

		<div className='d-flex justify-content-between align-items-center mt-3'>
			<div className='d-flex align-items-center gap-1'>
				<label className='fg-secondary setting-toggle-label' htmlFor='hideFinalScoresToggle'>{i18n.t('setup.hideFinalScores')}</label>
				<SettingTooltipIcon text={i18n.t('setup.hideFinalScoresExplainer')} label={i18n.t('setup.hideFinalScores')} />
			</div>
			<ToggleSwitch id='hideFinalScoresToggle' checked={prefs.hideFinalScores} onChange={() => onTogglePref('hideFinalScores')} disabled={!prefsLoaded} />
		</div>
	</>
);

export default settingsDvrPage;
