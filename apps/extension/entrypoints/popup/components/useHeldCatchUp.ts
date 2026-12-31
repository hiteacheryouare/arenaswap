import { useEffect, useState } from 'react';
import type { CatchUp, ExtensionMessage } from '@arenaswap/core/types';

interface heldCatchUp {
	gameId: string;
	catchUp: CatchUp | null;
}

const useHeldCatchUp = (gameId: string, incoming: CatchUp | null | undefined): CatchUp | null => {
	const fresh = incoming?.gameId === gameId ? incoming : null;
	const [held, setHeld] = useState<heldCatchUp>({ gameId, catchUp: fresh });
	if (held.gameId !== gameId || (held.catchUp === null && fresh !== null)) setHeld({ gameId, catchUp: fresh });

	useEffect(() => {
		if (!fresh) return;
		browser.runtime.sendMessage({ type: 'CATCH_UP_SEEN', gameId } satisfies ExtensionMessage).catch(() => {});
	}, [fresh, gameId]);

	return held.gameId === gameId ? held.catchUp : fresh;
};

export default useHeldCatchUp;
