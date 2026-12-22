import { i18n } from '#i18n';
import { isCollegeLeagueId } from '@arenaswap/core';
import { leagueLabels } from '@arenaswap/core/constants';
import type { EspnTeamEntry } from '@arenaswap/sideline';
import { translate, type plainMessageKey } from '../settingsCatalog';
import { defaultStarterName } from '../../../../utils/rivalryName';
import { teamShortName, type rivalryGroup, type rivalryRow } from '../../../../utils/rivalryRows';

export const sideFirst = (row: rivalryRow): readonly [EspnTeamEntry, EspnTeamEntry] => (
	row.sideIndex === 1 ? [row.teams[1], row.teams[0]] : row.teams
);

export const versusLine = (row: rivalryRow): string => {
	const [first, second] = sideFirst(row);
	return i18n.t('rivalries.versus', { team: teamShortName(first), other: teamShortName(second) });
};

export const defaultRivalryName = (row: rivalryRow): string | undefined => (
	row.starter ? defaultStarterName(row.starter.id, key => translate(key as plainMessageKey)) : undefined
);

export const rivalryName = (row: rivalryRow): string | undefined => (
	row.name === undefined ? defaultRivalryName(row) : row.name || undefined
);

export const rivalryTitle = (row: rivalryRow): string => rivalryName(row) ?? versusLine(row);

export const groupLabel = (group: rivalryGroup): string => {
	if (group === 'custom') return i18n.t('rivalries.addedByYou');
	return group === 'college' ? i18n.t('rivalries.college') : leagueLabels[group];
};

export const rowLeagueLabel = (row: rivalryRow): string => teamLeagueLabel(row.teams[0]);

export const teamLeagueLabel = (team: EspnTeamEntry): string => (
	isCollegeLeagueId(team.leagueId) ? i18n.t('rivalries.college') : leagueLabels[team.leagueId]
);
