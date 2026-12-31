import { favoriteVsRivalId } from '@arenaswap/core';
import type { ReasonFragment } from '@arenaswap/core/types';
import { capitalizeReason, ordinalFor } from './powerScoreReason';

type translate = (key: string, subs?: Record<string, string | number>) => string;

export interface boostReasonInput {
	id: string;
	details?: readonly ReasonFragment[];
	favoriteTeams: readonly string[];
	locale?: string;
}

export const boostDetailKeys: ReadonlySet<string> = new Set([
	'seriesClinch', 'seriesDecider', 'rankedMeeting',
	'raceTitle', 'raceRelegation', 'raceTopQualification', 'raceLine', 'raceClinch', 'raceElimination', 'raceHunt',
	'basesEmpty', 'runnerFirst', 'runnerSecond', 'runnerThird', 'runnersFirstSecond', 'runnersFirstThird', 'runnersSecondThird', 'basesLoaded',
	'inningOver', 'outsideRedZone', 'redZone', 'redZoneThirdAndShort', 'redZoneFourthDown', 'redZoneNotClose', 'noScoringPosition',
	'goAheadRun', 'tyingRun', 'winningRun', 'lastChance',
	'driveTied', 'driveTrailing', 'onsideKick', 'automaticRunner',
	'lastShotTied', 'lastShotClose',
	'playoffOvertime', 'playoffOvertimeDeep', 'hockeyShootout', 'penaltyShootout', 'shootoutTied', 'shootoutLeading',
	'footballOvertime', 'footballOvertimeDeep', 'twoPointTries',
	'emptyNet', 'powerPlayTied', 'powerPlayClose', 'powerPlayTeamTied', 'powerPlayTeamTrailing', 'powerPlayTeamLeading',
	'redCard', 'noHitter', 'doubleNoHitter',
	'underdogLeading', 'underdogLevel', 'underdogClose',
	'tableUnderdogLeading', 'tableUnderdogLevel', 'tableUnderdogClose',
	'regularSeason', 'postseasonBoostOff',
	'rivalrySide', 'rivalryClose', 'rivalryMargin',
]);

const tableUnderdogKeys: ReadonlySet<string> = new Set(['tableUnderdogLeading', 'tableUnderdogLevel', 'tableUnderdogClose']);

const underdogLabelKeys: Record<string, string> = {
	seed: 'boostDetail.underdogSeed',
	ranked: 'boostDetail.underdogRanked',
	unranked: 'boostDetail.underdogUnranked',
	place: 'boostDetail.underdogPlace',
	record: 'boostDetail.underdogRecord',
	conferenceRecord: 'boostDetail.underdogConferenceRecord',
};

const underdogLabel = (team: unknown, kind: unknown, value: unknown, t: translate, locale: string): string | undefined => {
	if (kind === 'plain') return String(team);
	const key = underdogLabelKeys[String(kind)];
	if (!key) return undefined;
	return t(key, { team: String(team), value: kind === 'place' ? ordinalFor(value, locale) : String(value ?? '') });
};

const tableUnderdogSentence = ({ key, params }: ReasonFragment, t: translate, locale: string): string | undefined => {
	const team = underdogLabel(params?.team, params?.teamLabel, params?.teamValue, t, locale);
	const other = underdogLabel(params?.other, params?.otherLabel, params?.otherValue, t, locale);
	if (team === undefined || other === undefined) return undefined;
	return capitalizeReason(t(`boostDetail.${key}`, { team, other, ...(params?.margin === undefined ? {} : { margin: params.margin }) }), locale);
};

const roundKeys = ['boostDetail.postseasonFinal', 'boostDetail.postseasonSemifinal', 'boostDetail.postseasonQuarterfinal', 'boostDetail.postseasonEarlyRound'];

const translateDetail = (detail: ReasonFragment, t: translate, locale: string): string | undefined => {
	const { key, params } = detail;
	if (tableUnderdogKeys.has(key)) return tableUnderdogSentence(detail, t, locale);
	if (key === 'postseasonRound') {
		const roundKey = roundKeys[Number(params?.round)];
		return roundKey ? t(roundKey) : undefined;
	}
	return boostDetailKeys.has(key) ? t(`boostDetail.${key}`, params) : undefined;
};

const favoriteSentence = (teams: readonly string[], t: translate): string | undefined => {
	if (teams.length === 0) return undefined;
	return teams.length === 1
		? t('boostDetail.favoriteOne', { team: teams[0]! })
		: t('boostDetail.favoriteBoth', { team: teams[0]!, other: teams[1]! });
};

export const boostReason = ({ id, details, favoriteTeams, locale = 'en' }: boostReasonInput, t: translate): string | undefined => {
	if (id === 'favoriteBoost') return favoriteSentence(favoriteTeams, t);
	if (id === 'gameBoost') return t('boostDetail.gameBoostSet');
	if (!details?.length) return undefined;
	const sentences = details.flatMap(detail => {
		if (detail.key !== 'rivalry') return [translateDetail(detail, t, locale)];
		return detail.params?.id === favoriteVsRivalId ? [t('boostDetail.rivalryFavoriteVsRival')] : [];
	});
	if (sentences.some(sentence => sentence === undefined)) return undefined;
	return sentences.join(t('boostDetail.joiner'));
};
