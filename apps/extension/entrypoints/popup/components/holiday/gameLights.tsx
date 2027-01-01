import { useEffect, useRef, useState } from 'react';
import { isHomeFirst } from '@arenaswap/core/constants';
import type { Game } from '@arenaswap/core/types';
import { favoriteScoreFlashColors, scorelineOf, type gameScoreline } from '../../../../utils/favoriteScoreFlash';
import { lightsScoreEvent, resolveLightsMood, winnerOf } from '../../../../utils/holidayLightsMood';
import HolidayLights, { type lightsScoreCue } from './holidayLights';

interface gameLightsProps {
	game: Game;
	favoriteTeamIds: ReadonlySet<string>;
	awayColor: string;
	homeColor: string;
	lateGame: number;
	breakPenalty: number;
}

const favoriteFlashMs = 5000;

const gameLights = ({ game, favoriteTeamIds, awayColor, homeColor, lateGame, breakPenalty }: gameLightsProps) => {
	const [flashColors, setFlashColors] = useState<string[] | null>(null);
	const [score, setScore] = useState<lightsScoreCue | null>(null);
	const previousScoreline = useRef<gameScoreline | null>(null);
	const flashTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	useEffect(() => {
		const colors = favoriteScoreFlashColors(previousScoreline.current, game, favoriteTeamIds);
		const scored = lightsScoreEvent(previousScoreline.current, game);
		previousScoreline.current = scorelineOf(game);
		if (!colors) {
			if (scored) setScore(cue => ({ id: (cue?.id ?? 0) + 1, ...scored }));
			return;
		}
		setFlashColors(colors);
		clearTimeout(flashTimer.current);
		flashTimer.current = setTimeout(() => setFlashColors(null), favoriteFlashMs);
	}, [game, favoriteTeamIds]);

	useEffect(() => () => clearTimeout(flashTimer.current), []);

	return (
		<HolidayLights
			flashColors={flashColors}
			mood={resolveLightsMood(game, lateGame, breakPenalty)}
			score={score}
			awayColor={awayColor}
			homeColor={homeColor}
			homeFirst={isHomeFirst(game)}
			winner={winnerOf(game)}
		/>
	);
};

export default gameLights;
