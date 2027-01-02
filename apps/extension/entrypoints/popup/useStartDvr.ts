import { useEffect, useState } from 'react';
import type { ExtensionMessage, Game } from '@arenaswap/core/types';
import useFollowVideo from './useFollowVideo';

const sendStart = ({ id, league, startTime }: Game) => {
	void browser.runtime.sendMessage({ type: 'START_DVR', game: { id, league, startTime } } satisfies ExtensionMessage).catch(() => {});
};

export default () => {
	const [guideSeen, setGuideSeen] = useState(true);
	const [guidedGame, setGuidedGame] = useState<Game | null>(null);
	const { allowed, askToFollow } = useFollowVideo();

	useEffect(() => {
		void browser.storage.local.get({ dvrOnboardingDone: false }).then(stored => setGuideSeen(stored.dvrOnboardingDone === true), () => {});
	}, []);

	const finishGuide = () => {
		if (guidedGame) sendStart(guidedGame);
		setGuidedGame(null);
		setGuideSeen(true);
		void browser.storage.local.set({ dvrOnboardingDone: true });
	};

	return {
		guidedGameId: guidedGame?.id,
		needsAccess: allowed !== true,
		startDvr: (game: Game) => {
			if (guideSeen) sendStart(game);
			else setGuidedGame(game);
		},
		finishGuide,
		allowAndFinish: () => {
			askToFollow();
			finishGuide();
		},
	};
};
