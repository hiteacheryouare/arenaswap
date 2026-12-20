import { i18n } from '#i18n';
import type { BracketKind, BracketRoundKey, BracketSection } from '@arenaswap/sideline';
import { roundLabelFor, type roundNameId, type roundShortId } from '../../../../utils/bracketLayout';

const roundNames = (): Record<roundNameId, string> => ({
	firstRound: i18n.t('bracket.round.firstRound'),
	secondRound: i18n.t('bracket.round.secondRound'),
	sweet16: i18n.t('bracket.round.sweet16'),
	elite8: i18n.t('bracket.round.elite8'),
	finalFour: i18n.t('bracket.round.finalFour'),
	quarterfinals: i18n.t('bracket.round.quarterfinals'),
	semifinals: i18n.t('bracket.round.semifinals'),
	nationalChampionship: i18n.t('bracket.round.nationalChampionship'),
	wildCard: i18n.t('bracket.round.wildCard'),
	wildCardSeries: i18n.t('bracket.round.wildCardSeries'),
	divisionalRound: i18n.t('bracket.round.divisionalRound'),
	divisionSeries: i18n.t('bracket.round.divisionSeries'),
	conferenceSemifinals: i18n.t('bracket.round.conferenceSemifinals'),
	conferenceFinals: i18n.t('bracket.round.conferenceFinals'),
	conferenceChampionship: i18n.t('bracket.round.conferenceChampionship'),
	championshipSeries: i18n.t('bracket.round.championshipSeries'),
	nbaFinals: i18n.t('bracket.round.nbaFinals'),
	stanleyCupFinal: i18n.t('bracket.round.stanleyCupFinal'),
	superBowl: i18n.t('bracket.round.superBowl'),
	worldSeries: i18n.t('bracket.round.worldSeries'),
});

const roundShorts = (): Record<roundShortId, string> => ({
	roundOne: i18n.t('bracket.short.roundOne'),
	firstRound: i18n.t('bracket.short.firstRound'),
	secondRound: i18n.t('bracket.short.secondRound'),
	sweet16: i18n.t('bracket.short.sweet16'),
	elite8: i18n.t('bracket.short.elite8'),
	semis: i18n.t('bracket.short.semis'),
	quarterfinals: i18n.t('bracket.short.quarterfinals'),
	semifinals: i18n.t('bracket.short.semifinals'),
	finalInitial: i18n.t('bracket.short.finalInitial'),
	final: i18n.t('bracket.short.final'),
	finals: i18n.t('bracket.short.finals'),
	wildCard: i18n.t('bracket.short.wildCard'),
	divisional: i18n.t('bracket.short.divisional'),
	conference: i18n.t('bracket.short.conference'),
	divisionSeries: i18n.t('bracket.short.divisionSeries'),
	championshipSeries: i18n.t('bracket.short.championshipSeries'),
	superBowl: i18n.t('bracket.short.superBowl'),
	worldSeries: i18n.t('bracket.short.worldSeries'),
});

export interface roundLabel {
	name: string;
	short: string;
}

export const roundLabelsOf = (kind: BracketKind, keys: readonly BracketRoundKey[]): roundLabel[] => {
	const names = roundNames();
	const shorts = roundShorts();
	return keys.map(key => {
		const ids = roundLabelFor(kind, key);
		return { name: names[ids.name], short: shorts[ids.short] };
	});
};

export const sectionLabel = (section: BracketSection): string => (
	section.id === 'finalFour' ? i18n.t('bracket.finalFour') : section.name ?? section.id
);

export const bracketTitle = (kind: BracketKind): string => {
	switch (kind) {
		case 'cfp': return i18n.t('bracket.title.cfp');
		case 'ncaab': return i18n.t('bracket.title.ncaab');
		case 'ncaaw': return i18n.t('bracket.title.ncaaw');
		case 'nfl': return i18n.t('bracket.title.nfl');
		case 'nba': return i18n.t('bracket.title.nba');
		case 'nhl': return i18n.t('bracket.title.nhl');
		case 'mlb': return i18n.t('bracket.title.mlb');
	}
};
