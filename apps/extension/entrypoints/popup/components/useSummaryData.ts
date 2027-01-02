import { useEffect, useRef, useState } from 'react';
import { leagueConfigMap } from '@arenaswap/core/constants';
import { logWarn, pollWinProbabilityMs } from '@arenaswap/core';
import {
	emptyBoxScore,
	emptyLineups,
	emptyMatchup,
	emptyStandings,
	fetchSharedLeagueStandings,
	fetchSummary,
	parseBoxScore,
	parseGameDurationMins,
	parseLeagueStandings,
	parseLineups,
	parseMatchup,
	parseStandings,
	parseTickets,
	parseVenueDetails,
	standingsForMatchup,
	usesFullLeagueStandings,
} from '@arenaswap/sideline';
import type { BoxScore, Lineups, Matchup, StandingsGroup, TicketLink, VenueDetails } from '@arenaswap/sideline';
import type { Game, LeagueId } from '@arenaswap/core/types';
import { emptyTeamRecords, type MonoLogos, type SeriesInfo, type TeamRecords } from '@arenaswap/ui/src/components/detailSummary';
import { hasBoxScoreContent } from './boxScoreColumns';
import { mockStandingsPayloads } from '@arenaswap/sideline/mockStandings';
import { emptyMonoLogos, parseMonoLogos, parseTeamRecords, pickSeriesEntry } from './summaryParsers';
import { generateMockWinProbs, mockGameDurationMins, mockRecordsMap, mockSeriesMap } from './demoSummary';

interface summaryDataResult {
	winProbability: number[];
	seriesInfo: SeriesInfo | null;
	records: TeamRecords;
	monoLogos: MonoLogos;
	boxScore: BoxScore;
	standings: StandingsGroup[];
	gameDurationMins: number | null;
	matchup: Matchup;
	tickets: TicketLink | null;
	venue: VenueDetails | null;
	lineups: Lineups;
}

const emptySummary: summaryDataResult = {
	winProbability: [],
	seriesInfo: null,
	records: emptyTeamRecords,
	monoLogos: emptyMonoLogos,
	boxScore: emptyBoxScore,
	standings: emptyStandings,
	gameDurationMins: null,
	matchup: emptyMatchup,
	tickets: null,
	venue: null,
	lineups: emptyLineups,
};

type SummaryGameArg = Pick<Game, 'id' | 'league' | 'status' | 'sportType' | 'dvr'> & {
	homeTeam: Pick<Game['homeTeam'], 'id' | 'score' | 'record' | 'abbreviation'>;
	awayTeam: Pick<Game['awayTeam'], 'id' | 'score' | 'record' | 'abbreviation'>;
};

const useSummaryData = (game: SummaryGameArg): summaryDataResult => {
	const { id: gameId, league, status } = game;
	const isPlayingDvr = game.dvr === 'playing';
	const [summary, setSummary] = useState(emptySummary);
	const resolvedRecords: TeamRecords = {
		home: game.homeTeam.record ?? summary.records.home,
		away: game.awayTeam.record ?? summary.records.away,
	};
	const teamIdsRef = useRef({ home: game.homeTeam.id, away: game.awayTeam.id });
	const abbreviationsRef = useRef({ home: game.homeTeam.abbreviation, away: game.awayTeam.abbreviation });
	const scoreRef = useRef({ home: game.homeTeam.score, away: game.awayTeam.score });
	const gameRef = useRef(game);
	useEffect(() => {
		teamIdsRef.current = { home: game.homeTeam.id, away: game.awayTeam.id };
		abbreviationsRef.current = { home: game.homeTeam.abbreviation, away: game.awayTeam.abbreviation };
		scoreRef.current = { home: game.homeTeam.score, away: game.awayTeam.score };
		gameRef.current = game;
	});

	const lastGameIdRef = useRef<string | null>(null);
	useEffect(() => {
		const sameGame = lastGameIdRef.current === gameId;
		lastGameIdRef.current = gameId;
		const update = (changes: Partial<summaryDataResult>) => setSummary(previous => ({ ...previous, ...changes }));

		if (!sameGame) {
			// oxlint-disable-next-line react/set-state-in-effect
			setSummary(emptySummary);
		}

		if (isPlayingDvr) return;

		if (gameId.startsWith('mock-')) {
			const canned = mockStandingsPayloads[gameId];
			update({
				records: mockRecordsMap[gameId] ?? emptyTeamRecords,
				gameDurationMins: mockGameDurationMins[gameId] ?? null,
				standings: usesFullLeagueStandings(league)
					? standingsForMatchup(parseLeagueStandings(canned, gameRef.current.sportType), league, teamIdsRef.current.home, teamIdsRef.current.away)
					: parseStandings(canned, gameRef.current.sportType, teamIdsRef.current.home, teamIdsRef.current.away),
			});
			if (status === 'pre') {
				let cancelled = false;
				import('@arenaswap/sideline/mockMatchup').then(({ mockMatchupPayloads }) => {
					const payload = mockMatchupPayloads[gameId];
					if (cancelled || !payload) return;
					update({ matchup: parseMatchup(payload, gameRef.current.sportType, teamIdsRef.current), tickets: parseTickets(payload) });
				}).catch(err => logWarn(`Failed to load demo matchup for ${gameId}.`, err));
				return () => { cancelled = true; };
			}
			update({
				winProbability: generateMockWinProbs(gameId, scoreRef.current.home, scoreRef.current.away),
				seriesInfo: mockSeriesMap[gameId] ?? null,
			});
			let cancelled = false;
			import('@arenaswap/sideline/mockBoxScores').then(({ mockBoxScorePayloads }) => {
				if (cancelled) return;
				update({ boxScore: parseBoxScore(
					mockBoxScorePayloads[gameId],
					teamIdsRef.current.home,
					teamIdsRef.current.away,
					abbreviationsRef.current.home,
					abbreviationsRef.current.away,
				) });
			}).catch(err => logWarn(`Failed to load demo box score for ${gameId}.`, err));
			return () => { cancelled = true; };
		}

		const config = leagueConfigMap[league as LeagueId];
		if (!config) return;

		let cancelled = false;
		let latestRequest = 0;
		const applySummary = (data: Record<string, unknown>) => {
			const wp = data?.winprobability;
			// Quirk: The feed returns [] during rain delays and brief interruptions even when earlier play
			// produced data, which would clear the chart mid-game and desync it from the score.
			if (Array.isArray(wp) && wp.length > 0) {
				update({ winProbability: wp.map((p: { homeWinPercentage?: number }) => p.homeWinPercentage ?? 0.5) });
			}
			update({ seriesInfo: pickSeriesEntry(data?.seasonseries as SeriesInfo[] | undefined) });
			update({ records: parseTeamRecords(data, teamIdsRef.current.home, teamIdsRef.current.away) });
			update({ monoLogos: parseMonoLogos(data, teamIdsRef.current.home, teamIdsRef.current.away) });
			update({ gameDurationMins: parseGameDurationMins(data) });
			update({ venue: parseVenueDetails(data, gameRef.current.sportType) });
			if (gameRef.current.sportType === 'soccer') {
				const nextLineups = parseLineups(data, teamIdsRef.current);
				if (nextLineups.away || nextLineups.home) update({ lineups: nextLineups });
			}
			if (!usesFullLeagueStandings(league)) {
				const nextStandings = parseStandings(
					data,
					gameRef.current.sportType,
					teamIdsRef.current.home,
					teamIdsRef.current.away,
				);
				if (nextStandings.length > 0) update({ standings: nextStandings });
			}
			const nextBoxScore = parseBoxScore(
				data,
				teamIdsRef.current.home,
				teamIdsRef.current.away,
				abbreviationsRef.current.home,
				abbreviationsRef.current.away,
			);
			setSummary(previous => (
				hasBoxScoreContent(gameRef.current.sportType, nextBoxScore) || !hasBoxScoreContent(gameRef.current.sportType, previous.boxScore)
					? { ...previous, boxScore: nextBoxScore }
					: previous
			));
			if (status === 'pre') {
				update({ matchup: parseMatchup(data, gameRef.current.sportType, teamIdsRef.current) });
				update({ tickets: parseTickets(data) });
			}
		};
		const loadSummary = () => {
			const request = ++latestRequest;
			fetchSummary(config.espnPath, gameId, status)
				.then(raw => {
					if (cancelled || request !== latestRequest) return;
					applySummary(raw as Record<string, unknown>);
				})
				.catch(err => {
					if (!cancelled) logWarn(`Failed to load summary data for ${gameId}.`, err);
				});
		};
		loadSummary();
		const refresh = status === 'in' ? setInterval(() => {
			if (!document.hidden) loadSummary();
		}, pollWinProbabilityMs) : undefined;

		if (usesFullLeagueStandings(league)) {
			fetchSharedLeagueStandings(config.espnPath)
				.then(data => {
					if (!cancelled) update({ standings: standingsForMatchup(
						parseLeagueStandings(data, gameRef.current.sportType),
						league,
						teamIdsRef.current.home,
						teamIdsRef.current.away,
					) });
				})
				.catch(err => {
					if (!cancelled) logWarn(`Failed to load standings for ${league}.`, err);
				});
		}

		return () => {
			cancelled = true;
			clearInterval(refresh);
		};
	}, [gameId, league, status, isPlayingDvr]);

	return isPlayingDvr
		? { ...emptySummary, records: { home: game.homeTeam.record ?? emptyTeamRecords.home, away: game.awayTeam.record ?? emptyTeamRecords.away } }
		: { ...summary, records: resolvedRecords };
};

export default useSummaryData;
