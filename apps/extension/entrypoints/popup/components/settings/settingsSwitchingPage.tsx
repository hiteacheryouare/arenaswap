import { i18n } from '#i18n';
import type { FinishedTabAction } from '@arenaswap/core/types';
import ToggleSwitch from '@arenaswap/ui/src/components/toggleSwitch';
import BossDecoyInput from '../bossDecoyInput';
import CooldownSlider from '../cooldownSlider';
import SensitivitySlider from '../sensitivitySlider';
import SettingTooltipIcon from '../settingTooltipIcon';
import StreamDelaySlider from '../streamDelaySlider';
import SelectDropdown from '../selectDropdown';
import { demoSeasons, type demoSeason } from '../../../../utils/holidayDecorations';
import type { setupViewProps } from '../setupView';

const seasonLabels: Record<demoSeason, () => string> = {
	real: () => i18n.t('setup.demoSeasonReal'),
	thanksgiving: () => i18n.t('setup.demoSeasonThanksgiving'),
	december: () => i18n.t('setup.demoSeasonDecember'),
	christmas: () => i18n.t('setup.demoSeasonChristmas'),
	boxingDay: () => i18n.t('setup.demoSeasonBoxingDay'),
	julyFourth: () => i18n.t('setup.demoSeasonJulyFourth'),
};

interface settingsSwitchingPageProps extends Pick<setupViewProps, 'prefs' | 'prefsLoaded' | 'demoMode' | 'demoSeason' | 'bossShortcut' | 'onSensitivityChange' | 'onCooldownChange' | 'onStreamDelayChange' | 'onToggleContentAwareSwitching' | 'onToggleNotifications' | 'onToggleSinceYouLeft' | 'onFinishedTabActionChange' | 'onBossDecoyChange' | 'onToggleDemo' | 'onDemoSeasonChange'> {
	finishedTabExplainer: string;
}

const settingsSwitchingPage = ({
	prefs, prefsLoaded, demoMode, demoSeason, bossShortcut, onSensitivityChange,
	onCooldownChange, onStreamDelayChange, onToggleContentAwareSwitching, onToggleNotifications, onToggleSinceYouLeft, onFinishedTabActionChange, onBossDecoyChange,
	onToggleDemo, onDemoSeasonChange, finishedTabExplainer,
}: settingsSwitchingPageProps) => (
	<>
		<div className='fw-bold popup-section-label'><i className='bi bi-speedometer2' />{i18n.t('setup.whenToSwitchSection')}</div>
		<div className='settings-stack'>
			<SensitivitySlider value={prefs.sensitivity} onChange={onSensitivityChange} />
			<CooldownSlider value={prefs.cooldownSeconds} onChange={onCooldownChange} />
			<StreamDelaySlider value={prefs.switchDelaySeconds} onChange={onStreamDelayChange} />
			<div className='d-flex justify-content-between align-items-center'>
				<div className='d-flex align-items-center gap-1'>
					<label className='fg-secondary setting-toggle-label' htmlFor='contentAwareSwitchingToggle'><i className='bi bi-pause-circle me-1 fg-primary' />{i18n.t('contentAwareSwitching.label')}</label>
					<SettingTooltipIcon text={i18n.t('contentAwareSwitching.explainer')} label={i18n.t('contentAwareSwitching.label')} />
				</div>
				<ToggleSwitch id='contentAwareSwitchingToggle' checked={prefs.contentAwareSwitching} onChange={onToggleContentAwareSwitching} disabled={!prefsLoaded} />
			</div>
		</div>

		<div className='fw-bold popup-section-label mt-5'><i className='bi bi-window-stack' />{i18n.t('setup.tabsSection')}</div>
		<div className='settings-stack'>
			<div className='d-flex justify-content-between align-items-center'>
				<label className='fg-secondary setting-toggle-label' htmlFor='notificationsToggle'>{i18n.t('setup.switchNotifications')}</label>
				<ToggleSwitch id='notificationsToggle' checked={prefs.notificationsEnabled} onChange={onToggleNotifications} disabled={!prefsLoaded} />
			</div>
			<div className='d-flex justify-content-between align-items-center'>
				<div className='d-flex align-items-center gap-1'>
					<label className='fg-secondary setting-toggle-label' htmlFor='sinceYouLeftToggle'>{i18n.t('sinceYouLeft.label')}</label>
					<SettingTooltipIcon text={i18n.t('sinceYouLeft.explainer')} label={i18n.t('sinceYouLeft.label')} />
				</div>
				<ToggleSwitch id='sinceYouLeftToggle' checked={prefs.sinceYouLeft} onChange={onToggleSinceYouLeft} disabled={!prefsLoaded} />
			</div>
		</div>

		<div className='mt-5'>
			<div className='d-flex align-items-center gap-1 mb-1'>
				<label className='fg-secondary setting-toggle-label' id='finishedTabSelectLabel' htmlFor='finishedTabSelect'>
					{i18n.t('setup.finishedTabAction')}
				</label>
				{finishedTabExplainer && <SettingTooltipIcon text={finishedTabExplainer} label={i18n.t('setup.finishedTabAction')} />}
			</div>
			<SelectDropdown<FinishedTabAction>
				id='finishedTabSelect'
				labelId='finishedTabSelectLabel'
				value={prefs.finishedTabAction}
				onChange={onFinishedTabActionChange}
				disabled={!prefsLoaded}
				options={[
					{ value: 'keep', label: i18n.t('setup.finishedTabKeep') },
					{ value: 'free', label: i18n.t('setup.finishedTabFree') },
					{ value: 'close', label: i18n.t('setup.finishedTabClose') },
				]}
			/>
		</div>

		<div className='mt-5'>
			<BossDecoyInput value={prefs.bossDecoyUrl} shortcut={bossShortcut} disabled={!prefsLoaded} onChange={onBossDecoyChange} />
		</div>

		<div className='fw-bold popup-section-label mt-5'><i className='bi bi-joystick' />{i18n.t('setup.demoSection')}</div>
		<div className='d-flex justify-content-between align-items-center'>
			<div className='d-flex align-items-center gap-1'>
				<label className='fg-secondary setting-toggle-label' htmlFor='demoToggle'>{i18n.t('setup.demoMode')}</label>
				<SettingTooltipIcon text={i18n.t('setup.demoModeExplainer')} label={i18n.t('setup.demoMode')} />
			</div>
			<ToggleSwitch id='demoToggle' checked={demoMode} onChange={onToggleDemo} />
		</div>

		{demoMode && (
			<div className='mt-5'>
				<div className='d-flex align-items-center gap-1 mb-1'>
					<label className='fg-secondary setting-toggle-label' id='demoSeasonSelectLabel' htmlFor='demoSeasonSelect'>{i18n.t('setup.demoSeason')}</label>
					<SettingTooltipIcon text={i18n.t('setup.demoSeasonExplainer')} label={i18n.t('setup.demoSeason')} />
				</div>
				<SelectDropdown<demoSeason>
					id='demoSeasonSelect'
					labelId='demoSeasonSelectLabel'
					value={demoSeason}
					onChange={onDemoSeasonChange}
					options={demoSeasons.map(season => ({ value: season, label: seasonLabels[season]() }))}
				/>
			</div>
		)}
	</>
);

export default settingsSwitchingPage;
