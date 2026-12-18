export const products = ['arenaswap', 'youtubeTv', 'redZone', 'appleTv', 'directv', 'diy'] as const;

export type Product = (typeof products)[number];

export type Cell = 'yes' | 'no' | { note: string };

export interface Row {
	key: string;
	cells: Record<Product, Cell>;
}

export interface Group {
	key: string;
	rows: Row[];
}

const note = (key: string): Cell => ({ note: key });

export const comparison: Group[] = [
	{
		key: 'watching',
		rows: [
			{
				key: 'autoSwitch',
				cells: { arenaswap: 'yes', youtubeTv: 'no', redZone: note('producerPicks'), appleTv: 'no', directv: 'no', diy: 'no' },
			},
			{
				key: 'rates',
				cells: { arenaswap: 'yes', youtubeTv: 'no', redZone: 'no', appleTv: 'no', directv: 'no', diy: 'no' },
			},
			{
				key: 'sports',
				cells: { arenaswap: note('leagueCount'), youtubeTv: 'yes', redZone: note('nflOnly'), appleTv: note('oneSportPerScreen'), directv: 'yes', diy: 'yes' },
			},
			{
				key: 'whenever',
				cells: { arenaswap: 'yes', youtubeTv: 'yes', redZone: note('nflSundays'), appleTv: 'yes', directv: 'yes', diy: 'yes' },
			},
			{
				key: 'splitScreen',
				cells: { arenaswap: note('upToEight'), youtubeTv: note('upToFour'), redZone: note('producerPicks'), appleTv: note('upToFour'), directv: note('upToFour'), diy: 'no' },
			},
			{
				key: 'backup',
				cells: { arenaswap: 'yes', youtubeTv: 'no', redZone: 'no', appleTv: note('studioShow'), directv: 'no', diy: 'no' },
			},
			{
				key: 'host',
				cells: { arenaswap: 'no', youtubeTv: 'no', redZone: 'yes', appleTv: 'no', directv: 'no', diy: 'no' },
			},
		],
	},
	{
		key: 'subscriptions',
		rows: [
			{
				key: 'existing',
				cells: { arenaswap: 'yes', youtubeTv: note('ownChannels'), redZone: 'no', appleTv: note('ownGames'), directv: note('ownChannels'), diy: 'yes' },
			},
			{
				key: 'mixServices',
				cells: { arenaswap: 'yes', youtubeTv: 'no', redZone: 'no', appleTv: 'no', directv: 'no', diy: 'yes' },
			},
			{
				key: 'noNewSubscription',
				cells: { arenaswap: 'yes', youtubeTv: 'no', redZone: 'no', appleTv: 'no', directv: 'no', diy: 'yes' },
			},
		],
	},
	{
		key: 'preferences',
		rows: [
			{
				key: 'favorites',
				cells: { arenaswap: 'yes', youtubeTv: note('suggestions'), redZone: 'no', appleTv: 'no', directv: 'no', diy: 'yes' },
			},
			{
				key: 'rivals',
				cells: { arenaswap: 'yes', youtubeTv: 'no', redZone: 'no', appleTv: 'no', directv: 'no', diy: 'yes' },
			},
			{
				key: 'tuning',
				cells: { arenaswap: 'yes', youtubeTv: 'no', redZone: 'no', appleTv: 'no', directv: 'no', diy: 'yes' },
			},
			{
				key: 'collegeDivisions',
				cells: { arenaswap: 'yes', youtubeTv: 'no', redZone: 'no', appleTv: 'no', directv: 'no', diy: 'yes' },
			},
		],
	},
	{
		key: 'where',
		rows: [
			{
				key: 'free',
				cells: { arenaswap: 'yes', youtubeTv: 'no', redZone: 'no', appleTv: 'no', directv: 'no', diy: 'yes' },
			},
			{
				key: 'openSource',
				cells: { arenaswap: 'yes', youtubeTv: 'no', redZone: 'no', appleTv: 'no', directv: 'no', diy: note('notAnApp') },
			},
			{
				key: 'browser',
				cells: { arenaswap: 'yes', youtubeTv: 'no', redZone: 'yes', appleTv: 'no', directv: 'no', diy: 'yes' },
			},
			{
				key: 'tv',
				cells: { arenaswap: note('plugIn'), youtubeTv: 'yes', redZone: 'yes', appleTv: note('appleTvOnly'), directv: 'yes', diy: 'yes' },
			},
		],
	},
];
