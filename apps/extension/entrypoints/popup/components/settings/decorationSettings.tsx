import { i18n } from '#i18n';
import { decorationSwitches, type DecorationSwitch } from '@arenaswap/core';
import ToggleSwitch from '@arenaswap/ui/src/components/toggleSwitch';
import SettingTooltipIcon from '../settingTooltipIcon';
import type { setupViewProps } from '../setupView';

const switchRows: Record<DecorationSwitch, { controlId: string; label: () => string }> = {
	holidaySnowEnabled: { controlId: 'holidaySnowToggle', label: () => i18n.t('setup.holidaySnow') },
	holidayLightsEnabled: { controlId: 'holidayLightsToggle', label: () => i18n.t('setup.holidayLights') },
	holidayLeavesEnabled: { controlId: 'holidayLeavesToggle', label: () => i18n.t('setup.holidayLeaves') },
	holidayChristmasEnabled: { controlId: 'holidayChristmasToggle', label: () => i18n.t('setup.holidayChristmas') },
	holidayBuntingEnabled: { controlId: 'holidayBuntingToggle', label: () => i18n.t('setup.holidayBunting') },
	holidayFireworksEnabled: { controlId: 'holidayFireworksToggle', label: () => i18n.t('setup.holidayFireworks') },
	holidayBowlsEnabled: { controlId: 'holidayBowlsToggle', label: () => i18n.t('setup.holidayBowls') },
};

type decorationSettingsProps = Pick<setupViewProps, 'prefs' | 'prefsLoaded' | 'onToggleDecoration'>;

const decorationSettings = ({ prefs, prefsLoaded, onToggleDecoration }: decorationSettingsProps) => (
	<>
		<div className='d-flex justify-content-between align-items-center mt-3'>
			<div className='d-flex align-items-center gap-1'>
				<label className='fg-secondary setting-toggle-label' htmlFor='holidayDecorationsToggle'>{i18n.t('setup.holidayDecorations')}</label>
				<SettingTooltipIcon text={i18n.t('setup.holidayDecorationsExplainer')} label={i18n.t('setup.holidayDecorations')} />
			</div>
			<ToggleSwitch id='holidayDecorationsToggle' checked={prefs.holidayDecorationsEnabled} onChange={() => onToggleDecoration('holidayDecorationsEnabled')} disabled={!prefsLoaded} />
		</div>

		{prefs.holidayDecorationsEnabled && (
			<div className='ms-5'>
				{decorationSwitches.map(key => {
					const { controlId, label } = switchRows[key];
					return (
						<div key={key} className='d-flex justify-content-between align-items-center mt-3'>
							<label className='fg-secondary setting-toggle-label' htmlFor={controlId}>{label()}</label>
							<ToggleSwitch id={controlId} checked={prefs[key]} onChange={() => onToggleDecoration(key)} disabled={!prefsLoaded} />
						</div>
					);
				})}
			</div>
		)}
	</>
);

export default decorationSettings;
