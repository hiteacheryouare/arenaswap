import { useEffect, useState } from 'react';
import type { ExtensionMessage } from '@arenaswap/core/types';
import useFollowVideo from './useFollowVideo';

const sendStart = (gameId: string) => {
	void browser.runtime.sendMessage({ type: 'START_DVR', gameId } satisfies ExtensionMessage).catch(() => {});
};

export default () => {
	const [guideSeen, setGuideSeen] = useState(true);
	const [guidedGameId, setGuidedGameId] = useState<string | null>(null);
	const { allowed, askToFollow } = useFollowVideo();

	useEffect(() => {
		void browser.storage.local.get({ dvrOnboardingDone: false }).then(stored => setGuideSeen(stored.dvrOnboardingDone === true), () => {});
	}, []);

	const finishGuide = () => {
		if (guidedGameId) sendStart(guidedGameId);
		setGuidedGameId(null);
		setGuideSeen(true);
		void browser.storage.local.set({ dvrOnboardingDone: true });
	};

	return {
		guidedGameId,
		needsAccess: allowed !== true,
		startDvr: (gameId: string) => {
			if (guideSeen) sendStart(gameId);
			else setGuidedGameId(gameId);
		},
		finishGuide,
		allowAndFinish: () => {
			askToFollow();
			finishGuide();
		},
	};
};
