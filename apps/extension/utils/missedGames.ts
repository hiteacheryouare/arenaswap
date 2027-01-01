import { logWarn } from '@arenaswap/core';

export const missedGameGapMs = 30_000;
const afterFailureMs = 5 * 60_000;

interface missedGamesDeps {
	nextJob: () => (() => Promise<unknown>) | undefined;
}

export const createMissedGames = ({ nextJob }: missedGamesDeps) => {
	let isWaiting = false;

	const wakeIn = (delayMs: number) => {
		if (isWaiting || !nextJob()) return;
		isWaiting = true;
		setTimeout(() => {
			void Promise.resolve(nextJob()?.()).then(() => missedGameGapMs, err => {
				logWarn('Failed to catch up on a finished game.', err);
				return afterFailureMs;
			}).then(nextDelayMs => {
				isWaiting = false;
				wakeIn(nextDelayMs);
			});
		}, delayMs);
	};

	return { wake: () => wakeIn(missedGameGapMs) };
};
