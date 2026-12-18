import { resetRequestSlots } from '@arenaswap/sideline';
import { resetPrefetchIntent } from '../../../entrypoints/popup/components/prefetchIntent';

export const resetSharedModules = () => {
	resetPrefetchIntent();
	resetRequestSlots();
};
