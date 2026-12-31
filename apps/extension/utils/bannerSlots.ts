export type optionalBanner = 'missingTabs' | 'suggestions' | 'releaseNotes' | 'reviewPrompt' | 'proTip';

export const optionalBannerPrecedence: readonly optionalBanner[] = ['missingTabs', 'suggestions', 'releaseNotes', 'reviewPrompt', 'proTip'];

export const maxOptionalBanners = 2;

export const assignBannerSlots = (
	assigned: readonly optionalBanner[],
	eligible: ReadonlySet<optionalBanner>,
	settled: boolean,
): readonly optionalBanner[] => {
	if (!settled) return optionalBannerPrecedence.filter(banner => eligible.has(banner)).slice(0, maxOptionalBanners);
	const openSlots = maxOptionalBanners - assigned.length;
	if (openSlots <= 0) return assigned;
	const arrivals = optionalBannerPrecedence.filter(banner => eligible.has(banner) && !assigned.includes(banner)).slice(0, openSlots);
	return arrivals.length === 0 ? assigned : [...assigned, ...arrivals];
};
