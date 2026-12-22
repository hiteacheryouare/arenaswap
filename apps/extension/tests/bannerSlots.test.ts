import { assignBannerSlots, type optionalBanner } from '../utils/bannerSlots';

const eligible = (...banners: optionalBanner[]) => new Set(banners);

describe('optional banner slots', () => {
	test('before the list settles, the two most important banners take the slots', () => {
		expect(assignBannerSlots([], eligible('proTip', 'reviewPrompt', 'releaseNotes', 'suggestions'), false))
			.toEqual(['suggestions', 'releaseNotes']);
		expect(assignBannerSlots(['suggestions', 'proTip'], eligible('reviewPrompt', 'proTip'), false))
			.toEqual(['reviewPrompt', 'proTip']);
	});

	test('a closed banner keeps its slot used, so nothing slides into the gap', () => {
		const settled = assignBannerSlots([], eligible('suggestions', 'releaseNotes', 'reviewPrompt'), false);
		expect(assignBannerSlots(settled, eligible('suggestions', 'reviewPrompt'), true)).toEqual(['suggestions', 'releaseNotes']);
	});

	test('a late banner fills a slot that was never used', () => {
		expect(assignBannerSlots(['releaseNotes'], eligible('releaseNotes', 'proTip', 'reviewPrompt'), true))
			.toEqual(['releaseNotes', 'reviewPrompt']);
	});

	test('a late banner never pushes out one already showing, however important', () => {
		const full: optionalBanner[] = ['releaseNotes', 'reviewPrompt'];
		expect(assignBannerSlots(full, eligible('suggestions', 'releaseNotes', 'reviewPrompt'), true)).toBe(full);
	});
});
