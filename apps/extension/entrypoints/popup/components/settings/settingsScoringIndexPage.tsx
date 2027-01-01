import { i18n } from '#i18n';
import FavoriteTeamBonusInput from '../favoriteTeamBonusInput';
import FantasySettingsSection from '../fantasy/fantasySettingsSection';
import ModeSignalSwitches from '../modeSignalSwitches';
import PostseasonBoostInput from '../postseasonBoostInput';
import RivalryBoostInput from '../rivalryBoostInput';
import ScoringModeSection from '../scoringModeSection';
import { changedFantasyRuleCount } from '../../../../utils/scoringPrefs';
import type { setupViewProps, scoringSubPage } from '../setupView';

interface settingsScoringIndexPageProps extends Pick<setupViewProps, 'prefs' | 'prefsLoaded' | 'onSetPref' | 'leagueLogos' | 'fantasyRoster' | 'onLeagueModeChange' | 'onToggleSignal' | 'onToggleModeSignal'> {
	fantasyInUse: boolean;
	openScoringPage: (subPage: scoringSubPage) => void;
}

const settingsScoringIndexPage = ({
	prefs, prefsLoaded, onSetPref, leagueLogos, fantasyRoster, onLeagueModeChange,
	onToggleSignal, onToggleModeSignal, fantasyInUse,
	openScoringPage,
}: settingsScoringIndexPageProps) => (
	<>
		<ScoringModeSection
			prefs={prefs}
			leagueLogos={leagueLogos}
			disabled={!prefsLoaded}
			onScoringModeChange={mode => onSetPref('scoringMode', mode)}
			onLeagueModeChange={onLeagueModeChange}
		/>

		{fantasyInUse && (
			<FantasySettingsSection
				blend={prefs.fantasyBlend}
				rosterSize={fantasyRoster.length}
				changedRules={changedFantasyRuleCount(prefs.fantasyScoring)}
				disabled={!prefsLoaded}
				onBlendChange={value => onSetPref('fantasyBlend', value)}
				onOpenRoster={() => openScoringPage('roster')}
				onOpenRules={() => openScoringPage('rules')}
			/>
		)}

		<ModeSignalSwitches
			prefs={prefs}
			disabled={!prefsLoaded}
			onToggleSignal={onToggleSignal}
			onToggleModeSignal={onToggleModeSignal}
		/>

		<div className='fw-bold popup-section-label mt-5'><i className='bi bi-plus-slash-minus' />{i18n.t('setup.bonusesSection')}</div>
		<div className='settings-stack'>
			<PostseasonBoostInput value={prefs.postseasonBoostPoints} onChange={points => onSetPref('postseasonBoostPoints', points)} />
			<FavoriteTeamBonusInput value={prefs.favoriteTeamBonusPoints} onChange={points => onSetPref('favoriteTeamBonusPoints', points)} />
			<RivalryBoostInput value={prefs.rivalryBoostPoints} onChange={points => onSetPref('rivalryBoostPoints', points)} />
		</div>
	</>
);

export default settingsScoringIndexPage;
