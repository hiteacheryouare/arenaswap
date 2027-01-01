import { createFavoriteTeamKey } from './leagues';
import type { Game, HiddenResults, Team } from './types';

export const noHiddenResults: HiddenResults = { gameIds: [], teamKeys: [] };

const teamWithoutResult = (team: Team): Team => ({
	id: team.id,
	name: team.name,
	score: 0,
	nickname: team.nickname,
	shortName: team.shortName,
	abbreviation: team.abbreviation,
	logo: team.logo,
	onColorLogos: team.onColorLogos,
	color: team.color,
	alternateColor: team.alternateColor,
	conferenceId: team.conferenceId,
});

// Quirk: This lists what is safe to show instead of removing what isn't, so a field added to Game later
// stays hidden until someone decides it gives nothing away.
export const withoutResult = (game: Game): Game => ({
	id: game.id,
	league: game.league,
	sportType: game.sportType,
	homeTeam: teamWithoutResult(game.homeTeam),
	awayTeam: teamWithoutResult(game.awayTeam),
	status: game.status,
	period: 0,
	clockSeconds: 0,
	venueName: game.venueName,
	venueLocation: game.venueLocation,
	startTime: game.startTime,
	broadcasts: game.broadcasts,
	tvNetworks: game.tvNetworks,
	broadcastLogos: game.broadcastLogos,
	weather: game.weather,
	isPostseason: game.isPostseason,
	postseasonRound: game.postseasonRound,
	postseasonLabel: game.postseasonLabel,
	isPreseason: game.isPreseason,
	doubleheaderGame: game.doubleheaderGame,
	isMakeup: game.isMakeup,
	collegeGroups: game.collegeGroups,
	collegeTitleRound: game.collegeTitleRound,
	collegeSeeded: game.collegeSeeded,
	neutralSite: game.neutralSite,
	conference: game.conference,
	wholeGameScore: game.wholeGameScore,
	dvr: game.dvr,
	dvrFrom: game.dvrFrom,
	scoreHidden: true,
});

const teamWithoutRecord = ({ record: _record, homeRecord: _homeRecord, conferenceRecord: _conferenceRecord, ...team }: Team): Team => team;

const teamKeysOf = (game: Game): string[] => [game.homeTeam, game.awayTeam].map(team => createFavoriteTeamKey(game.league, team.id));

export const involvesHiddenTeam = (game: Game, teamKeys: ReadonlySet<string>): boolean => teamKeysOf(game).some(key => teamKeys.has(key));

export const hiddenResultsIn = (games: readonly Game[], isHidden: (game: Game) => boolean): HiddenResults => {
	const hidden = games.filter(isHidden);
	return { gameIds: hidden.map(game => game.id), teamKeys: [...new Set(hidden.flatMap(teamKeysOf))] };
};

export const withholdResults = (games: readonly Game[], { gameIds, teamKeys }: HiddenResults): Game[] => {
	if (gameIds.length === 0 && teamKeys.length === 0) return [...games];
	const hiddenIds = new Set(gameIds);
	const hiddenTeams = new Set(teamKeys);
	return games.map(game => {
		if (hiddenIds.has(game.id)) return withoutResult(game);
		if (!involvesHiddenTeam(game, hiddenTeams)) return game;
		const { series: _series, ...rest } = game;
		return { ...rest, homeTeam: teamWithoutRecord(game.homeTeam), awayTeam: teamWithoutRecord(game.awayTeam) };
	});
};

const stringsIn = (value: unknown): string[] => (Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : []);

export const normalizeHiddenResults = (value: unknown): HiddenResults => {
	const stored = value as Partial<HiddenResults> | null;
	return { gameIds: stringsIn(stored?.gameIds), teamKeys: stringsIn(stored?.teamKeys) };
};
