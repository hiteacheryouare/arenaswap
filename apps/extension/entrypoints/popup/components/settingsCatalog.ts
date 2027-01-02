import { i18n, type GeneratedI18nStructure } from '#i18n';
import type { ScoringModeChoice } from '@arenaswap/core/types';
import { foldForSearch } from '../../../utils/searchText';

export type settingsGroupId = 'switching' | 'scoring' | 'favorites' | 'leagues' | 'display' | 'dvr' | 'standby' | 'multiview' | 'backup' | 'about';

// Quirk: i18n.t is overloaded, so Parameters<> on it collapses to never. Narrowing the generated
// structure gives the catalog a real key type. Named substitutions are reported alongside
// `substitutions: 0`, so keys carrying them have to be excluded separately.
export type plainMessageKey = {
	[K in keyof GeneratedI18nStructure]: GeneratedI18nStructure[K] extends { substitutions: 0 }
		? GeneratedI18nStructure[K] extends { namedSubstitutions: readonly string[] } ? never : K
		: never;
}[keyof GeneratedI18nStructure];

export type settingsFeature = 'upcoming' | 'standby' | 'multiview';

export interface settingsGroup {
	id: settingsGroupId;
	icon: string;
	labelKey: plainMessageKey;
	descriptionKey: plainMessageKey;
}

export interface settingsEntry {
	group: settingsGroupId;
	labelKey: plainMessageKey;
	keywordsKey: plainMessageKey;
	controlId?: string;
	requires?: ScoringModeChoice;
	needs?: settingsFeature;
}

export const settingsGroups: readonly settingsGroup[] = [
	{ id: 'switching', icon: 'speedometer2', labelKey: 'setup.groupSwitching', descriptionKey: 'setup.groupSwitchingDesc' },
	{ id: 'scoring', icon: 'sliders', labelKey: 'setup.groupScoring', descriptionKey: 'setup.groupScoringDesc' },
	{ id: 'favorites', icon: 'star', labelKey: 'setup.groupFavorites', descriptionKey: 'setup.groupFavoritesDesc' },
	{ id: 'leagues', icon: 'trophy', labelKey: 'setup.groupLeagues', descriptionKey: 'setup.groupLeaguesDesc' },
	{ id: 'display', icon: 'eye', labelKey: 'setup.groupDisplay', descriptionKey: 'setup.groupDisplayDesc' },
	{ id: 'dvr', icon: 'rewind', labelKey: 'setup.groupDvr', descriptionKey: 'setup.groupDvrDesc' },
	{ id: 'standby', icon: 'broadcast', labelKey: 'setup.groupStandby', descriptionKey: 'setup.groupStandbyDesc' },
	{ id: 'multiview', icon: 'grid-1x2', labelKey: 'setup.groupMultiview', descriptionKey: 'setup.groupMultiviewDesc' },
	{ id: 'backup', icon: 'people', labelKey: 'setup.groupBackup', descriptionKey: 'setup.groupBackupDesc' },
	{ id: 'about', icon: 'info-circle', labelKey: 'setup.groupAbout', descriptionKey: 'setup.groupAboutDesc' },
] as const;

export const settingsEntries: readonly settingsEntry[] = [
	{ group: 'switching', labelKey: 'sensitivity.label', keywordsKey: 'setup.keywordsSensitivity', controlId: 'sensitivity-range' },
	{ group: 'switching', labelKey: 'cooldown.label', keywordsKey: 'setup.keywordsCooldown', controlId: 'cooldown-range' },
	{ group: 'switching', labelKey: 'streamDelay.label', keywordsKey: 'setup.keywordsStreamDelay', controlId: 'stream-delay-range' },
	{ group: 'switching', labelKey: 'contentAwareSwitching.label', keywordsKey: 'setup.keywordsContentAwareSwitching', controlId: 'contentAwareSwitchingToggle' },
	{ group: 'switching', labelKey: 'setup.switchNotifications', keywordsKey: 'setup.keywordsNotifications', controlId: 'notificationsToggle' },
	{ group: 'switching', labelKey: 'sinceYouLeft.label', keywordsKey: 'setup.keywordsSinceYouLeft', controlId: 'sinceYouLeftToggle' },
	{ group: 'switching', labelKey: 'setup.finishedTabAction', keywordsKey: 'setup.keywordsFinishedTab', controlId: 'finishedTabSelect' },
	{ group: 'switching', labelKey: 'setup.bossDecoy', keywordsKey: 'setup.keywordsBossDecoy', controlId: 'bossDecoyInput' },
	{ group: 'switching', labelKey: 'setup.demoMode', keywordsKey: 'setup.keywordsDemo', controlId: 'demoToggle' },
	{ group: 'scoring', labelKey: 'setup.scoringMode', keywordsKey: 'setup.keywordsScoringMode', controlId: 'scoringModeSelect' },
	{ group: 'scoring', labelKey: 'setup.leagueModes', keywordsKey: 'setup.keywordsLeagueModes', controlId: 'leagueModeList', requires: 'custom' },
	{ group: 'scoring', labelKey: 'setup.fantasyBlend', keywordsKey: 'setup.keywordsFantasyBlend', controlId: 'fantasyBlendSlider', requires: 'fantasy' },
	{ group: 'scoring', labelKey: 'setup.fantasyRoster', keywordsKey: 'setup.keywordsFantasyRoster', controlId: 'fantasyRosterOpen', requires: 'fantasy' },
	{ group: 'scoring', labelKey: 'setup.fantasyRules', keywordsKey: 'setup.keywordsFantasyRules', controlId: 'fantasyRulesOpen', requires: 'fantasy' },
	{ group: 'scoring', labelKey: 'powerScore.signalCloseness', keywordsKey: 'setup.keywordsCloseness', controlId: 'signal-closeness', requires: 'classic' },
	{ group: 'scoring', labelKey: 'powerScore.signalLateGame', keywordsKey: 'setup.keywordsLateGame', controlId: 'signal-lateGame', requires: 'classic' },
	{ group: 'scoring', labelKey: 'powerScore.signalMomentum', keywordsKey: 'setup.keywordsMomentum', controlId: 'signal-momentum', requires: 'classic' },
	{ group: 'scoring', labelKey: 'powerScore.signalLeadChanges', keywordsKey: 'setup.keywordsLeadChanges', controlId: 'signal-leadChanges', requires: 'classic' },
	{ group: 'scoring', labelKey: 'powerScore.signalComeback', keywordsKey: 'setup.keywordsComeback', controlId: 'signal-comeback', requires: 'classic' },
	{ group: 'scoring', labelKey: 'powerScore.signalBlowoutMargin', keywordsKey: 'setup.keywordsBlowoutMargin', controlId: 'signal-blowouts-blowoutMargin', requires: 'blowouts' },
	{ group: 'scoring', labelKey: 'powerScore.signalSustained', keywordsKey: 'setup.keywordsSustained', controlId: 'signal-blowouts-sustained', requires: 'blowouts' },
	{ group: 'scoring', labelKey: 'powerScore.signalTiming', keywordsKey: 'setup.keywordsTiming', controlId: 'signal-blowouts-timing', requires: 'blowouts' },
	{ group: 'scoring', labelKey: 'powerScore.signalPileOn', keywordsKey: 'setup.keywordsPileOn', controlId: 'signal-blowouts-pileOn', requires: 'blowouts' },
	{ group: 'scoring', labelKey: 'powerScore.signalSituation', keywordsKey: 'setup.keywordsSituation', controlId: 'signal-fantasy-situation', requires: 'fantasy' },
	{ group: 'scoring', labelKey: 'powerScore.signalProduction', keywordsKey: 'setup.keywordsProduction', controlId: 'signal-fantasy-production', requires: 'fantasy' },
	{ group: 'scoring', labelKey: 'powerScore.signalExposure', keywordsKey: 'setup.keywordsExposure', controlId: 'signal-fantasy-exposure', requires: 'fantasy' },
	{ group: 'scoring', labelKey: 'postseasonBoost.label', keywordsKey: 'setup.keywordsPostseasonBoost', controlId: 'postseasonBoostInput' },
	{ group: 'scoring', labelKey: 'favoriteTeamBonus.label', keywordsKey: 'setup.keywordsFavoriteBonus', controlId: 'favoriteTeamBonusInput' },
	{ group: 'scoring', labelKey: 'rivalryBoost.label', keywordsKey: 'setup.keywordsRivalryBoost', controlId: 'rivalryBoostInput' },
	{ group: 'favorites', labelKey: 'setup.followedTeams', keywordsKey: 'setup.keywordsFavoriteTeams' },
	{ group: 'favorites', labelKey: 'setup.rivalTeams', keywordsKey: 'setup.keywordsRivals' },
	{ group: 'leagues', labelKey: 'setup.groupLeagues', keywordsKey: 'setup.keywordsLeagues' },
	{ group: 'leagues', labelKey: 'collegeFilter.searchLabel', keywordsKey: 'collegeFilter.keywords', controlId: 'college-league-ncaab' },
	{ group: 'display', labelKey: 'setup.showUpcoming', keywordsKey: 'setup.keywordsUpcoming', controlId: 'upcomingToggle' },
	{ group: 'display', labelKey: 'setup.upcomingDaysLabel', keywordsKey: 'setup.keywordsUpcomingDays', controlId: 'upcomingDaysSlider', needs: 'upcoming' },
	{ group: 'display', labelKey: 'setup.showBetting', keywordsKey: 'setup.keywordsBetting', controlId: 'bettingToggle' },
	{ group: 'display', labelKey: 'setup.proTips', keywordsKey: 'setup.keywordsProTips', controlId: 'proTipsToggle' },
	{ group: 'display', labelKey: 'setup.groupByLeague', keywordsKey: 'setup.keywordsGroupByLeague', controlId: 'groupByLeagueToggle' },
	{ group: 'display', labelKey: 'setup.leagueOrderSection', keywordsKey: 'setup.keywordsLeagueOrder', controlId: 'leagueOrderSection' },
	{ group: 'display', labelKey: 'setup.theme', keywordsKey: 'setup.keywordsTheme', controlId: 'themeSelect' },
	{ group: 'display', labelKey: 'setup.temperatureUnit', keywordsKey: 'setup.keywordsTemperature', controlId: 'temperatureUnitToggle' },
	{ group: 'display', labelKey: 'setup.openReveal', keywordsKey: 'setup.keywordsOpenReveal', controlId: 'openRevealToggle' },
	{ group: 'display', labelKey: 'setup.holidayDecorations', keywordsKey: 'setup.keywordsHoliday', controlId: 'holidayDecorationsToggle' },
	{ group: 'dvr', labelKey: 'setup.keepFinalGames', keywordsKey: 'setup.keywordsKeepFinal', controlId: 'keepFinalToggle' },
	{ group: 'dvr', labelKey: 'setup.hideFinalScores', keywordsKey: 'setup.keywordsHideFinal', controlId: 'hideFinalScoresToggle' },
	{ group: 'dvr', labelKey: 'setup.followVideo', keywordsKey: 'setup.keywordsFollowVideo', controlId: 'followVideoToggle' },
	{ group: 'standby', labelKey: 'setup.enableStandby', keywordsKey: 'setup.keywordsStandby', controlId: 'standbyStreamToggle' },
	{ group: 'standby', labelKey: 'setup.standbyBelow', keywordsKey: 'setup.keywordsStandbyThreshold', controlId: 'standbyThresholdSlider', needs: 'standby' },
	{ group: 'standby', labelKey: 'setup.standbyTab', keywordsKey: 'setup.keywordsStandbyTab', controlId: 'standbyTabSelect', needs: 'standby' },
	{ group: 'multiview', labelKey: 'setup.enableMultiview', keywordsKey: 'setup.keywordsMultiview', controlId: 'multiviewToggle' },
	{ group: 'multiview', labelKey: 'setup.multiviewHotAt', keywordsKey: 'setup.keywordsMultiviewThreshold', controlId: 'multiviewThresholdSlider', needs: 'multiview' },
	{ group: 'multiview', labelKey: 'setup.multiviewGames', keywordsKey: 'setup.keywordsMultiviewGames', controlId: 'multiviewGamesSelect', needs: 'multiview' },
	{ group: 'multiview', labelKey: 'setup.multiviewMaxBoxes', keywordsKey: 'setup.keywordsMultiviewMaxBoxes', controlId: 'multiviewMaxBoxesSlider', needs: 'multiview' },
	{ group: 'backup', labelKey: 'profiles.new', keywordsKey: 'setup.keywordsBackup', controlId: 'profileNew' },
	{ group: 'backup', labelKey: 'backup.open', keywordsKey: 'setup.keywordsBackup', controlId: 'backupOpen' },
] as const;

export const normalize = foldForSearch;

export interface settingsSearchResult {
	group: settingsGroup;
	label: string;
	sublabel: string;
	labelKey: plainMessageKey;
	controlId?: string;
}

// Quirk: Calling i18n.t with the whole key union cost the typechecker over a minute per build; checking
// the assignment once here and calling through it is instant.
export const translate: (key: plainMessageKey) => string = i18n.t;

export const searchSettings = (query: string, available?: ReadonlySet<ScoringModeChoice>, hidden?: ReadonlySet<settingsGroupId>, featuresOn?: ReadonlySet<settingsFeature>): settingsSearchResult[] => {
	const needle = normalize(query);
	if (!needle) return [];

	const shownGroups = settingsGroups.filter(group => !hidden?.has(group.id));
	const groupById = new Map(shownGroups.map(group => [group.id, group]));

	const groupHits = shownGroups
		.filter(group => normalize(`${translate(group.labelKey)} ${translate(group.descriptionKey)}`).includes(needle))
		.map(group => ({ group, label: translate(group.labelKey), sublabel: translate(group.descriptionKey), labelKey: group.labelKey }));

	const entryHits = settingsEntries.flatMap(entry => {
		const group = groupById.get(entry.group);
		if (!group || (entry.requires && available && !available.has(entry.requires))) return [];
		if (entry.needs && featuresOn && !featuresOn.has(entry.needs)) return [];

		const label = translate(entry.labelKey);
		if (!normalize(`${label} ${translate(entry.keywordsKey)}`).includes(needle)) return [];

		return [{ group, label, sublabel: translate(group.labelKey), labelKey: entry.labelKey, controlId: entry.controlId }];
	});

	const seen = new Set<string>();
	return [...groupHits, ...entryHits].filter(hit => {
		const key = `${hit.group.id}:${String(hit.labelKey)}`;
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
};
