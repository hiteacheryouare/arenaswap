import { useEffect, useState } from 'react';
import type { CatchUp, ExtensionMessage } from '@arenaswap/core/types';

interface heldCatchUp {
	gameId: string;
	catchUp: CatchUp | null;
}

const isSameReturn = (a: CatchUp | null, b: CatchUp): boolean => (
	a !== null && a.from.home === b.from.home && a.from.away === b.from.away && a.to.home === b.to.home && a.to.away === b.to.away
);

const useHeldCatchUp = (gameId: string, incoming: CatchUp | null | undefined): CatchUp | null => {
	const fresh = incoming?.gameId === gameId ? incoming : null;
	const [held, setHeld] = useState<heldCatchUp>({ gameId, catchUp: fresh });
	if (held.gameId !== gameId || (fresh !== null && !isSameReturn(held.catchUp, fresh))) setHeld({ gameId, catchUp: fresh });

	useEffect(() => {
		if (!fresh) return;
		browser.runtime.sendMessage({ type: 'CATCH_UP_SEEN', gameId } satisfies ExtensionMessage).catch(() => {});
	}, [fresh, gameId]);

	return held.gameId === gameId ? held.catchUp : fresh;
};

export default useHeldCatchUp;
