import { i18n } from '#i18n';
import { upcomingGamesDaysMax, upcomingGamesDaysMin } from '@arenaswap/core/constants';
import type { ThemePreference } from '@arenaswap/core/types';
import ToggleSwitch from '@arenaswap/ui/src/components/toggleSwitch';
import FormRange from '../formRange';
import LeagueOrderList from '../leagueOrderList';
import SettingTooltipIcon from '../settingTooltipIcon';
import TemperatureUnitToggle from '../temperatureUnitToggle';
import SelectDropdown from '../selectDropdown';
import DecorationSettings from './decorationSettings';
import type { setupViewProps } from '../setupView';

interface settingsDisplayPageProps extends Pick<setupViewProps, 'prefs' | 'prefsLoaded' | 'onTogglePref' | 'onSetPref' | 'leagueLogos' | 'onReorderLeague' | 'onResetLeagueOrder' | 'onToggleTemperatureUnit' | 'onUnlockRomer'> {
}

const settingsDisplayPage = ({
	prefs, prefsLoaded, onTogglePref, onSetPref, leagueLogos,
	onReorderLeague, onResetLeagueOrder, onToggleTemperatureUnit, onUnlockRomer,
}: settingsDisplayPageProps) => (
	<>
		<div className='fw-bold popup-section-label'><i className='bi bi-list-ul' />{i18n.t('setup.gameListSection')}</div>
		<div className='d-flex justify-content-between align-items-center'>
			<label className='fg-secondary setting-toggle-label' htmlFor='upcomingToggle'>{i18n.t('setup.showUpcoming')}</label>
			<ToggleSwitch id='upcomingToggle' checked={prefs.showUpcomingGames} onChange={() => onTogglePref('showUpcomingGames')} disabled={!prefsLoaded} />
		</div>

		{prefs.showUpcomingGames && (
			<div className='mt-3 ms-5'>
				<div className='d-flex justify-content-between align-items-baseline mb-1'>
					<label className='fg-secondary setting-toggle-label' htmlFor='upcomingDaysSlider'>
						{i18n.t('setup.upcomingDaysLabel')}
					</label>
					<span className='fw-semibold setting-value-label'>{i18n.t('setup.upcomingDaysValue', prefs.upcomingGamesDays)}</span>
				</div>
				<FormRange
					id='upcomingDaysSlider'
					min={upcomingGamesDaysMin}
					max={upcomingGamesDaysMax}
					step={1}
					value={prefs.upcomingGamesDays}
					onChange={e => onSetPref('upcomingGamesDays', Number(e.target.value))}
					disabled={!prefsLoaded}
				/>
				<div className='d-flex justify-content-between'>
					<span className='setting-explainer'>{i18n.t('setup.upcomingDaysValue', upcomingGamesDaysMin)}</span>
					<span className='setting-explainer'>{i18n.t('setup.upcomingDaysValue', upcomingGamesDaysMax)}</span>
				</div>
			</div>
		)}

		<div className='d-flex justify-content-between align-items-center mt-3'>
			<div className='d-flex align-items-center gap-1'>
				<label className='fg-secondary setting-toggle-label' htmlFor='keepFinalToggle'>{i18n.t('setup.keepFinalGames')}</label>
				<SettingTooltipIcon text={i18n.t('setup.keepFinalGamesExplainer')} label={i18n.t('setup.keepFinalGames')} />
			</div>
			<ToggleSwitch id='keepFinalToggle' checked={prefs.keepFinalGames} onChange={() => onTogglePref('keepFinalGames')} disabled={!prefsLoaded} />
		</div>

		<div className='d-flex justify-content-between align-items-center mt-3'>
			<label className='fg-secondary setting-toggle-label' htmlFor='bettingToggle'>{i18n.t('setup.showBetting')}</label>
			<ToggleSwitch id='bettingToggle' checked={prefs.bettingEnabled} onChange={() => onTogglePref('bettingEnabled')} disabled={!prefsLoaded} />
		</div>

		<div className='d-flex justify-content-between align-items-center mt-3'>
			<label className='fg-secondary setting-toggle-label' htmlFor='proTipsToggle'>{i18n.t('setup.proTips')}</label>
			<ToggleSwitch id='proTipsToggle' checked={prefs.proTipsEnabled} onChange={() => onTogglePref('proTipsEnabled')} disabled={!prefsLoaded} />
		</div>

		<div className='d-flex justify-content-between align-items-center mt-3'>
			<div className='d-flex align-items-center gap-1'>
				<label className='fg-secondary setting-toggle-label' htmlFor='groupByLeagueToggle'>{i18n.t('setup.groupByLeague')}</label>
				<SettingTooltipIcon text={i18n.t('setup.groupByLeagueExplainer')} label={i18n.t('setup.groupByLeague')} />
			</div>
			<ToggleSwitch id='groupByLeagueToggle' checked={prefs.groupByLeague} onChange={() => onTogglePref('groupByLeague')} disabled={!prefsLoaded} />
		</div>
		{prefs.groupByLeague && prefs.enabledLeagues.length > 1 && (
			<>
				<div id='leagueOrderSection' className='fw-bold popup-section-label mt-5'>
					<i className='bi bi-arrow-down-up' />
					{i18n.t('setup.leagueOrderSection')}
					<SettingTooltipIcon text={i18n.t('setup.leagueOrderExplainer')} label={i18n.t('setup.leagueOrderSection')} />
				</div>
				<LeagueOrderList
					order={prefs.enabledLeagues}
					leagueLogos={leagueLogos}
					disabled={!prefsLoaded}
					onReorder={onReorderLeague}
					onReset={onResetLeagueOrder}
				/>
			</>
		)}

		<div className='fw-bold popup-section-label mt-5'><i className='bi bi-palette' />{i18n.t('setup.lookAndFeelSection')}</div>
		<div>
			<label className='fg-secondary setting-toggle-label d-block mb-1' id='themeSelectLabel' htmlFor='themeSelect'>
				{i18n.t('setup.theme')}
			</label>
			<SelectDropdown<ThemePreference>
				id='themeSelect'
				labelId='themeSelectLabel'
				value={prefs.theme}
				onChange={theme => onSetPref('theme', theme)}
				disabled={!prefsLoaded}
				options={[
					{ value: 'light', label: i18n.t('setup.themeLight'), icon: 'bi-sun' },
					{ value: 'dark', label: i18n.t('setup.themeDark'), icon: 'bi-moon-stars' },
					{ value: 'system', label: i18n.t('setup.themeSystem'), icon: 'bi-circle-half' },
				]}
			/>
		</div>

		<TemperatureUnitToggle
			unit={prefs.temperatureUnit}
			romerUnlocked={prefs.romerUnlocked}
			disabled={!prefsLoaded}
			onCycle={onToggleTemperatureUnit}
			onUnlockRomer={onUnlockRomer}
		/>

		<div className='d-flex justify-content-between align-items-center mt-3'>
			<div className='d-flex align-items-center gap-1'>
				<label className='fg-secondary setting-toggle-label' htmlFor='openRevealToggle'>{i18n.t('setup.openReveal')}</label>
				<SettingTooltipIcon text={i18n.t('setup.openRevealExplainer')} label={i18n.t('setup.openReveal')} />
			</div>
			<ToggleSwitch id='openRevealToggle' checked={prefs.openRevealEnabled} onChange={() => onTogglePref('openRevealEnabled')} disabled={!prefsLoaded} />
		</div>

		<DecorationSettings prefs={prefs} prefsLoaded={prefsLoaded} onTogglePref={onTogglePref} />
	</>
);

export default settingsDisplayPage;
