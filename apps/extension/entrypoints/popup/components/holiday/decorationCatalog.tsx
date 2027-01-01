import type { ReactNode } from 'react';
import { i18n } from '#i18n';
import type { DecorationPrefs, DecorationSwitch } from '@arenaswap/core';
import type { Game, ResolvedTheme } from '@arenaswap/core/types';
import HolidayStockings from '@arenaswap/ui/src/components/holidayStockings';
import {
	accumulationDepth,
	bowlGameOf,
	hasBunting,
	hasFireworks,
	isChristmasGame,
	isDecember,
	isSnowing,
	isThanksgivingWeek,
	type bowlGame,
} from '../../../../utils/holidayDecorations';
import type { fallingKind } from '../fallingArt';
import GameFireworks from './gameFireworks';
import GameLights from './gameLights';
import HolidayBeads from './holidayBeads';
import HolidayBunting from './holidayBunting';
import HolidayDrift from './holidayDrift';
import HolidayFall from './holidayFall';
import HolidayPapelPicado from './holidayPapelPicado';

export type decorationPlace = 'backdrop' | 'aboveHero' | 'overHero' | 'underHero' | 'pageFoot';

export interface decorationScene {
	game: Game;
	theme: ResolvedTheme;
	awayColor: string;
	homeColor: string;
	favoriteTeamIds: ReadonlySet<string>;
	lateGame: number;
	breakPenalty: number;
	showsPoster: boolean;
}

export interface decoration {
	id: string;
	setting: DecorationSwitch;
	onlyOne?: 'falling' | 'overhead';
	appliesTo: (game: Game, now: Date) => boolean;
	draw: Partial<Record<decorationPlace, (scene: decorationScene) => ReactNode>>;
}

const atBowl = (bowl: bowlGame) => (game: Game): boolean => bowlGameOf(game) === bowl;

const falling = (kind: fallingKind): Pick<decoration, 'id' | 'onlyOne' | 'draw'> => ({
	id: kind,
	onlyOne: 'falling',
	draw: {
		backdrop: ({ theme }) => <HolidayFall kind={kind} theme={theme} />,
		pageFoot: ({ game, theme }) => <HolidayDrift kind={kind} depth={accumulationDepth(game)} theme={theme} />,
	},
});

// Quirk: Order matters twice: the first match takes an `onlyOne` spot, and decorations sharing a place stack in this order.
export const decorationCatalog: readonly decoration[] = [
	{ ...falling('roses'), setting: 'holidayBowlsEnabled', appliesTo: atBowl('rose') },
	{ ...falling('peaches'), setting: 'holidayBowlsEnabled', appliesTo: atBowl('peach') },
	{ ...falling('cotton'), setting: 'holidayBowlsEnabled', appliesTo: atBowl('cotton') },
	{ ...falling('oranges'), setting: 'holidayBowlsEnabled', appliesTo: atBowl('orange') },
	{
		...falling('leaves'),
		setting: 'holidayLeavesEnabled',
		appliesTo: (game, now) => game.sportType === 'football' && isThanksgivingWeek(now),
	},
	{ ...falling('snow'), setting: 'holidaySnowEnabled', appliesTo: isSnowing },
	{
		id: 'papelPicado',
		setting: 'holidayBowlsEnabled',
		onlyOne: 'overhead',
		appliesTo: atBowl('fiesta'),
		draw: { aboveHero: () => <HolidayPapelPicado /> },
	},
	{
		id: 'lights',
		setting: 'holidayLightsEnabled',
		onlyOne: 'overhead',
		appliesTo: (_game, now) => isDecember(now),
		draw: {
			aboveHero: ({ game, favoriteTeamIds, awayColor, homeColor, lateGame, breakPenalty }) => (
				<GameLights
					game={game}
					favoriteTeamIds={favoriteTeamIds}
					awayColor={awayColor}
					homeColor={homeColor}
					lateGame={lateGame}
					breakPenalty={breakPenalty}
				/>
			),
		},
	},
	{
		id: 'fireworks',
		setting: 'holidayFireworksEnabled',
		appliesTo: hasFireworks,
		draw: { overHero: ({ game }) => <GameFireworks game={game} /> },
	},
	{
		id: 'christmas',
		setting: 'holidayChristmasEnabled',
		appliesTo: isChristmasGame,
		draw: {
			underHero: ({ game, awayColor, homeColor, showsPoster }) => (
				<HolidayStockings
					game={game}
					awayColor={awayColor}
					homeColor={homeColor}
					posterDivider={showsPoster ? i18n.t('gameCard.vs') : undefined}
				/>
			),
		},
	},
	{
		id: 'bunting',
		setting: 'holidayBuntingEnabled',
		appliesTo: hasBunting,
		draw: { underHero: () => <HolidayBunting /> },
	},
	{
		id: 'beads',
		setting: 'holidayBowlsEnabled',
		appliesTo: atBowl('sugar'),
		draw: { underHero: () => <HolidayBeads /> },
	},
];

export const resolveDecorations = (
	game: Game,
	now: Date,
	prefs: DecorationPrefs,
	catalog: readonly decoration[] = decorationCatalog,
): decoration[] => {
	if (!prefs.holidayDecorationsEnabled) return [];
	const taken = new Set<decoration['onlyOne']>();
	return catalog.filter(({ setting, onlyOne, appliesTo }) => {
		if (!prefs[setting] || taken.has(onlyOne) || !appliesTo(game, now)) return false;
		if (onlyOne) taken.add(onlyOne);
		return true;
	});
};
