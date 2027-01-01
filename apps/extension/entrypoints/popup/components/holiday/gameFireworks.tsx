import { useEffect, useRef, useState } from 'react';
import type { Game } from '@arenaswap/core/types';
import { scorelineOf, scoringBursts, type gameScoreline } from '../../../../utils/favoriteScoreFlash';
import HolidayFireworks, { type fireworkVolley } from './holidayFireworks';

interface gameFireworksProps {
	game: Game;
}

const gameFireworks = ({ game }: gameFireworksProps) => {
	const [volley, setVolley] = useState<fireworkVolley | null>(null);
	const previousScoreline = useRef<gameScoreline | null>(null);

	useEffect(() => {
		const bursts = scoringBursts(previousScoreline.current, game);
		previousScoreline.current = scorelineOf(game);
		if (bursts.length > 0) setVolley(last => ({ id: (last?.id ?? 0) + 1, bursts }));
	}, [game]);

	return <HolidayFireworks volley={volley} />;
};

export default gameFireworks;
