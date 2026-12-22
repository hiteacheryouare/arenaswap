import type { LeagueId, TeamMonoLogoMap, TeamMonoMarks } from '@arenaswap/core';
import { getEnabledLeagueConfigs } from './apiClient';
import { warnOnDroppedCountChange } from './dropWarnings';
import { parseTeams } from './espnSchemas';
import { espnBase, espnGet } from './endpoints';
import { settledInPool, takeRequestSlot } from './requestPool';

export interface EspnTeamEntry {
	leagueId: LeagueId;
	id: string;
	name: string;
	shortName?: string;
	abbreviation: string;
	logo?: string;
}

const espnImageHost = 'https://a.espncdn.com';

// Quirk: The feed draws the mono marks at 4096x4096, 225KB apiece. Its combiner is a resizer that
// hands the same transparent PNG back at about 6KB.
export const monoLogoUrl = (href: string | undefined, size: number): string | undefined => {
	if (!href || !href.startsWith(`${espnImageHost}/`)) return undefined;
	return `${espnImageHost}/combiner/i?img=${href.slice(espnImageHost.length)}&w=${size}&h=${size}`;
};

const onColorLogoSize = 500;

export const monoMarksFromLogos = (
	logos: { href?: string; rel?: string[] }[] | undefined,
	size = 120,
): TeamMonoMarks | null => {
	const of = (rel: string, at = size) => monoLogoUrl(logos?.find(logo => logo.rel?.includes(rel))?.href, at);
	const white = of('primary_logo_white');
	const black = of('primary_logo_black');
	const onPrimary = of('primary_logo_on_primary_color', onColorLogoSize);
	const onSecondary = of('primary_logo_on_secondary_color', onColorLogoSize);
	if (!white && !black && !onPrimary && !onSecondary) return null;
	const marks: TeamMonoMarks = {};
	if (white) marks.white = white;
	if (black) marks.black = black;
	if (onPrimary || onSecondary) {
		marks.onColor = {};
		if (onPrimary) marks.onColor.primary = onPrimary;
		if (onSecondary) marks.onColor.secondary = onSecondary;
	}
	return marks;
};

// Quirk: The scoreboard carries a single logo per competitor and no variants at all, so the white
// mark has to come from `/teams`.
export const fetchTeamMonoLogos = async (leagueIds: LeagueId[], size = 120): Promise<TeamMonoLogoMap> => {
	const configs = getEnabledLeagueConfigs(leagueIds);
	if (configs.length === 0) return {};

	const results = await settledInPool(configs, async (config) => {
		const url = `${espnBase}/${config.espnPath}/teams?limit=1000`;
		await takeRequestSlot();
		const res = await espnGet(url);
		if (!res.ok) throw new Error(`Failed to fetch team logos for ${config.id}: HTTP ${res.status}`);
		const parsed = parseTeams(await res.json());
		const entries = parsed.teams.reduce<Record<string, TeamMonoMarks>>((acc, { team }) => {
			const marks = monoMarksFromLogos(team.logos, size);
			if (team.id && marks) acc[team.id] = marks;
			return acc;
		}, {});
		return [config.id, entries] as const;
	});

	return results.reduce<TeamMonoLogoMap>((acc, result) => {
		if (result.status === 'fulfilled' && Object.keys(result.value[1]).length > 0) {
			acc[result.value[0]] = result.value[1];
		}
		return acc;
	}, {});
};

export interface TeamsFetchResult {
	teams: EspnTeamEntry[];
	failedLeagues: LeagueId[];
}

export const fetchTeamsWithFailures = async (leagueIds: LeagueId[]): Promise<TeamsFetchResult> => {
	if (leagueIds.length === 0) return { teams: [], failedLeagues: [] };

	const leagueConfigs = getEnabledLeagueConfigs(leagueIds);
	if (leagueConfigs.length === 0) return { teams: [], failedLeagues: [] };

	const results = await settledInPool(leagueConfigs, async (config): Promise<EspnTeamEntry[]> => {
		// Quirk: College football alone has 762 teams, and `/teams` ignores `groups`.
		const url = `${espnBase}/${config.espnPath}/teams?limit=1000`;
		await takeRequestSlot();
		const res = await espnGet(url);
		if (!res.ok) throw new Error(`Failed to fetch teams for ${config.id}: HTTP ${res.status}`);
		const parsed = parseTeams(await res.json());
		warnOnDroppedCountChange(
			`teams:${config.id}`,
			parsed.droppedTeams,
			() => `Skipped ${parsed.droppedTeams} unparseable ${config.id} team(s); kept ${parsed.teams.length}.`,
		);
		return parsed.teams
			.filter(({ team }) => team.id && team.displayName)
			.map(({ team }) => ({
				leagueId: config.id,
				id: team.id,
				name: team.displayName,
				...(team.shortDisplayName ? { shortName: team.shortDisplayName } : {}),
				abbreviation: team.abbreviation || team.displayName.slice(0, 3).toUpperCase(),
				logo: team.logos?.[0]?.href,
			}));
	});

	const fulfilled = results
		.filter((result): result is PromiseFulfilledResult<EspnTeamEntry[]> => result.status === 'fulfilled')
		.flatMap(result => result.value);
	const failedLeagues = leagueConfigs
		.filter((_, index) => results[index]?.status === 'rejected')
		.map(config => config.id);
	if (fulfilled.length > 0) return { teams: fulfilled, failedLeagues };

	const firstError = results.find((result): result is PromiseRejectedResult => result.status === 'rejected');
	throw (firstError?.reason instanceof Error
		? firstError.reason
		: new Error('Failed to fetch teams for selected leagues'));
};

export const fetchTeamsForLeagues = async (leagueIds: LeagueId[]): Promise<EspnTeamEntry[]> =>
	(await fetchTeamsWithFailures(leagueIds)).teams;
