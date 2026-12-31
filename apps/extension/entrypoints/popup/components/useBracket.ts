import { useEffect, useState } from 'react';
import { logWarn } from '@arenaswap/core';
import { fetchBracket, type Bracket, type BracketGame } from '@arenaswap/sideline';

export type bracketLoad =
	| { status: 'loading' }
	| { status: 'ready'; bracket: Bracket }
	| { status: 'empty' }
	| { status: 'error' };

const refreshMs = 30_000;

const lastBracket = new Map<string, Bracket>();

const settledLoad = (gameId: string): bracketLoad => {
	const known = lastBracket.get(gameId);
	return known ? { status: 'ready', bracket: known } : { status: 'loading' };
};

const useBracket = (game: BracketGame): { load: bracketLoad; retry: () => void } => {
	const [attempt, setAttempt] = useState(0);
	const [load, setLoad] = useState<{ key: string; value: bracketLoad }>(() => ({ key: `${game.id}:0`, value: settledLoad(game.id) }));
	const key = `${game.id}:${attempt}`;
	const current = load.key === key ? load.value : settledLoad(game.id);

	useEffect(() => {
		const controller = new AbortController();
		const refresh = () => fetchBracket(game, { signal: controller.signal })
			.then(bracket => {
				if (controller.signal.aborted) return;
				if (bracket) lastBracket.set(game.id, bracket);
				const known = lastBracket.get(game.id);
				setLoad({ key, value: known ? { status: 'ready', bracket: known } : { status: 'empty' } });
			})
			.catch((error: unknown) => {
				if (controller.signal.aborted) return;
				logWarn(`Failed to load the bracket for ${game.id}.`, error);
				setLoad({ key, value: lastBracket.has(game.id) ? { status: 'ready', bracket: lastBracket.get(game.id)! } : { status: 'error' } });
			});
		void refresh();
		const timer = setInterval(() => void refresh(), refreshMs);
		return () => {
			clearInterval(timer);
			controller.abort();
		};
	}, [game, key]);

	return { load: current, retry: () => setAttempt(value => value + 1) };
};

export default useBracket;
