import { useEffect, useState } from 'react';
import { fetchTeamsWithFailures } from '@arenaswap/sideline';
import type { EspnTeamEntry, TeamsFetchResult } from '@arenaswap/sideline';
import type { LeagueId } from '@arenaswap/core/types';

export type teamCache = Map<LeagueId, EspnTeamEntry[]>;

export interface teamsState {
	teams: EspnTeamEntry[];
	isLoading: boolean;
	hasError: boolean;
	retry: () => void;
}

interface fetchResult {
	request: string;
	teams: EspnTeamEntry[];
	hasError: boolean;
}

const leaguesOf = (request: string): LeagueId[] => {
	const leagues = request.slice(0, request.lastIndexOf('#'));
	return leagues ? leagues.split(',') as LeagueId[] : [];
};

const nothingFetched: TeamsFetchResult = { teams: [], failedLeagues: [] };

const useTeams = (leagues: readonly LeagueId[], cache?: teamCache): teamsState => {
	const [attempt, setAttempt] = useState(0);
	const [result, setResult] = useState<fetchResult | null>(null);
	const request = `${leagues.join(',')}#${attempt}`;

	useEffect(() => {
		let cancelled = false;
		const wanted = leaguesOf(request);
		const missing = cache ? wanted.filter(league => !cache.has(league)) : wanted;

		(missing.length > 0 ? fetchTeamsWithFailures(missing) : Promise.resolve(nothingFetched))
			.then(fetched => {
				if (cache) {
					for (const league of missing) {
						if (!fetched.failedLeagues.includes(league)) cache.set(league, fetched.teams.filter(team => team.leagueId === league));
					}
				}
				const teams = cache ? wanted.flatMap(league => cache.get(league) ?? []) : fetched.teams;
				if (!cancelled) setResult({ request, teams, hasError: fetched.failedLeagues.length > 0 });
			})
			.catch(() => {
				if (!cancelled) setResult(previous => ({ request, teams: previous?.teams ?? [], hasError: true }));
			});
		return () => { cancelled = true; };
	}, [request, cache]);

	const isLoading = result?.request !== request;
	return {
		teams: result?.teams ?? [],
		isLoading,
		hasError: !isLoading && result?.hasError === true,
		retry: () => setAttempt(previous => previous + 1),
	};
};

export default useTeams;
