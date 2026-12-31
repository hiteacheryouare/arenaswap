import { useState } from 'react';
import { assignBannerSlots, type optionalBanner } from '../../utils/bannerSlots';

const sameSlots = (a: readonly optionalBanner[], b: readonly optionalBanner[]) => (
	a.length === b.length && a.every((banner, index) => banner === b[index])
);

const useBannerSlots = (eligible: Record<optionalBanner, boolean>, settled: boolean): ((banner: optionalBanner) => boolean) => {
	const [assigned, setAssigned] = useState<readonly optionalBanner[]>([]);
	const eligibleSet = new Set((Object.keys(eligible) as optionalBanner[]).filter(banner => eligible[banner]));
	const next = assignBannerSlots(assigned, eligibleSet, settled);
	if (!sameSlots(next, assigned)) setAssigned(next);
	return banner => eligible[banner] && next.includes(banner);
};

export default useBannerSlots;
