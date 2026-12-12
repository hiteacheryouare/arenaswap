import { espnTeamLogo } from '../teamLogo';
import { heroGames } from '../hero/heroGames';
import type { HeroBeat, HeroGameScript } from '../hero/heroGames';

export type DeadAir = 'commercial' | 'halftime' | 'blowout';

export interface StandbyGame {
	base: HeroGameScript['base'];
	video: string;
	tabTitle: string;
	tabHost: string;
	clockPerTick: number;
	periodSeconds: number;
}

export interface StandbyAct {
	deadAir: DeadAir;
	holdTicks: number;
	ticks: number;
	beats: HeroBeat[][];
}

export const standbyTickMs = 1000;
export const studioVideo = 'standby/studio';
export const halftimeVideo = 'standby/halftime';

const ncaaLogo = (id: string) => espnTeamLogo(`ncaa/500/${id}`);
const oregonAtWashingtonState = heroGames.find(script => script.base.id === 'hero-ncaaf')!;

export const standbyGames: StandbyGame[] = [
	{
		base: { ...oregonAtWashingtonState.base, id: 'standby-ncaaf-ore' },
		video: 'football',
		tabTitle: oregonAtWashingtonState.tabTitle,
		tabHost: oregonAtWashingtonState.tabHost,
		clockPerTick: 8,
		periodSeconds: 900,
	},
	{
		base: {
			id: 'standby-ncaaf-navy',
			league: 'ncaaf',
			sportType: 'football',
			status: 'in',
			broadcasts: ['CBS'],
			awayTeam: { id: '349', name: 'Army Black Knights', abbreviation: 'ARMY', logo: ncaaLogo('349'), color: '#000000', alternateColor: '#d6c38a' },
			homeTeam: { id: '2426', name: 'Navy Midshipmen', abbreviation: 'NAVY', logo: ncaaLogo('2426'), color: '#00225b', alternateColor: '#b5a36a' },
		},
		video: 'multiview/football',
		tabTitle: 'Army vs Navy',
		tabHost: 'paramountplus.com',
		clockPerTick: 8,
		periodSeconds: 900,
	},
	{
		base: {
			id: 'standby-wnba',
			league: 'wnba',
			sportType: 'basketball',
			status: 'in',
			broadcasts: ['ION'],
			awayTeam: { id: 'GS', name: 'Golden State Valkyries', abbreviation: 'GS', logo: espnTeamLogo('wnba/500/gs'), color: '#B38FCF', alternateColor: '#000000' },
			homeTeam: { id: 'IND', name: 'Indiana Fever', abbreviation: 'IND', logo: espnTeamLogo('wnba/500/5'), color: '#002D62', alternateColor: '#E03A3E' },
		},
		video: 'multiview/wnba',
		tabTitle: 'Golden State at Indiana',
		tabHost: 'wnba.com',
		clockPerTick: 6,
		periodSeconds: 600,
	},
];

export const standbyActs: StandbyAct[] = [
	{
		deadAir: 'commercial',
		holdTicks: 7,
		ticks: 13,
		beats: [
			[
				{ tick: 0, away: 7, home: 7, period: 1, clock: 40, downDistance: '3rd & 2', fieldPosition: 'WSU 34', down: 3, distance: 2 },
				{ tick: 1, clock: 0, intermission: true },
			],
			[
				{ tick: 0, away: 3, home: 0, period: 1, clock: 0, intermission: true },
				{ tick: 4, period: 2, clock: 900, intermission: false, home: 7, note: 'Navy breaks a long one to open the 2nd' },
			],
			[
				{ tick: 0, away: 18, home: 16, period: 1, clock: 0, intermission: true },
			],
		],
	},
	{
		deadAir: 'halftime',
		holdTicks: 4,
		ticks: 10,
		beats: [
			[
				{ tick: 0, away: 7, home: 20, period: 2, clock: 0, intermission: true },
			],
			[
				{ tick: 0, away: 10, home: 10, period: 2, clock: 25, downDistance: '2nd & 7', fieldPosition: 'NAVY 41', down: 2, distance: 7 },
				{ tick: 1, clock: 0, intermission: true },
			],
			[
				{ tick: 0, away: 41, home: 40, period: 2, clock: 0, intermission: true },
				{ tick: 4, period: 3, clock: 600, intermission: false, away: 44, note: 'GS opens the 3rd with a three' },
			],
		],
	},
	{
		deadAir: 'blowout',
		holdTicks: 2,
		ticks: 8,
		beats: [
			[
				{ tick: 0, away: 7, home: 27, period: 3, clock: 300, downDistance: '1st & 10', fieldPosition: 'ORE 25', down: 1, distance: 10 },
				{ tick: 4, away: 14, clock: 130, note: 'ORE touchdown, the comeback starts' },
			],
			[
				{ tick: 0, away: 10, home: 38, period: 4, clock: 480 },
			],
			[
				{ tick: 0, away: 60, home: 77, period: 4, clock: 330 },
				{ tick: 1, home: 80 },
			],
		],
	},
];

export const actScripts = (act: StandbyAct): HeroGameScript[] => standbyGames.map((game, index) => ({
	base: game.base,
	video: game.video,
	poster: game.video,
	tabTitle: game.tabTitle,
	tabHost: game.tabHost,
	clockPerTick: game.clockPerTick,
	periodSeconds: game.periodSeconds,
	beats: act.beats[index],
}));
