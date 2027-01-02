import { useEffect, useState } from 'react';
import type { Game } from '@arenaswap/core/types';
import { canPlayDvr } from '../../../utils/dvr';
import { checkDvr } from '../../../utils/dvrMessages';

export default (game: Game): boolean | null => {
	const isCandidate = canPlayDvr(game);
	const [answer, setAnswer] = useState<{ gameId: string; playable: boolean } | null>(null);
	const { id, league, startTime } = game;

	useEffect(() => {
		if (!isCandidate) return;
		let isCurrent = true;
		void checkDvr({ id, league, startTime }).then(playable => {
			if (isCurrent) setAnswer({ gameId: id, playable });
		});
		return () => { isCurrent = false; };
	}, [isCandidate, id, league, startTime]);

	if (!isCandidate) return false;
	return answer?.gameId === id ? answer.playable : null;
};
