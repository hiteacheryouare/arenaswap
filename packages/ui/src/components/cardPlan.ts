import { leagueConfigMap } from '@arenaswap/core/constants';
import type { Game, Team } from '@arenaswap/core/types';

export type CardExtra = 'staleNote' | 'timeouts' | 'networks' | 'odds' | 'weather' | 'venue';
export type StarRow = 'under' | 'name' | 'timeouts';

interface cardPlanContext {
	bettingEnabled?: boolean;
	isStale?: boolean;
	tabAssigned?: boolean;
	showsWeather?: boolean;
}

export interface cardPlan {
	isRoomy: boolean;
	shows: (extra: CardExtra) => boolean;
	starRow: StarRow;
}

const roomyExtras = 3;
const widestNameBesideStar = 7;
const rankCharacterWidth = 0.8;

const isFinalPeriod = (game: Game): boolean => game.period >= (leagueConfigMap[game.league]?.regularPeriods ?? 4);

const mostImportantFirst = (game: Game, tabAssigned: boolean): CardExtra[] => {
	const late = isFinalPeriod(game);
	return [
		'staleNote',
		...(late ? ['timeouts' as const] : []),
		...(tabAssigned ? [] : ['networks' as const]),
		'odds',
		'weather',
		'venue',
		...(tabAssigned ? ['networks' as const] : []),
		...(late ? [] : ['timeouts' as const]),
	];
};

const nameWidth = ({ abbreviation, rank }: Team): number => (
	abbreviation.length + (rank === undefined ? 0 : `#${rank}`.length * rankCharacterWidth)
);

const pickStarRow = (game: Game, showsTimeouts: boolean): StarRow => {
	const fitsBesideName = Math.max(nameWidth(game.awayTeam), nameWidth(game.homeTeam)) <= widestNameBesideStar;
	if (fitsBesideName) return 'name';
	return showsTimeouts ? 'timeouts' : 'under';
};

export const planCard = (game: Game, { bettingEnabled = false, isStale = false, tabAssigned = false, showsWeather = false }: cardPlanContext): cardPlan => {
	const isLive = game.status === 'in';
	const { odds } = game;
	const present: Record<CardExtra, boolean> = {
		staleNote: isLive && isStale,
		timeouts: isLive && (game.awayTeam.timeouts !== undefined || game.homeTeam.timeouts !== undefined),
		networks: isLive && Boolean(game.broadcasts?.length),
		odds: bettingEnabled && Boolean(odds?.details || odds?.overUnder !== undefined || odds?.provider?.name),
		weather: showsWeather && game.weather !== undefined,
		venue: Boolean(game.venueName),
	};
	const ranked = mostImportantFirst(game, tabAssigned).filter(extra => present[extra]);
	const steadyThroughTheGame = ranked.filter(extra => extra !== 'staleNote');
	const isRoomy = steadyThroughTheGame.length >= roomyExtras;
	const shown = new Set(isRoomy ? ranked.slice(0, roomyExtras) : ranked);

	return {
		isRoomy,
		shows: extra => shown.has(extra),
		starRow: isRoomy ? pickStarRow(game, shown.has('timeouts')) : 'under',
	};
};
