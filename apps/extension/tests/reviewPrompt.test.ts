import {
	createDefaultReviewPromptState,
	getReviewMarketplace,
	getReviewPromptUrl,
	markReviewPromptDismissed,
	markReviewPromptReviewed,
	normalizeReviewPromptState,
	recordSuccessfulReviewPromptSwitch,
	reviewPromptMinUsageMs,
	reviewPromptRepeatGapMs,
	reviewPromptSwitchThreshold,
	shouldShowReviewPrompt,
} from '../utils/reviewPrompt';

describe('review prompt thresholds', () => {
	test('waits for enough successful switches and usage time', () => {
		let state = createDefaultReviewPromptState();
		const startedAt = 1_000_000;

		for (let i = 0; i < reviewPromptSwitchThreshold; i++) {
			state = recordSuccessfulReviewPromptSwitch(state, startedAt + i);
		}

		expect(shouldShowReviewPrompt(state, startedAt + reviewPromptMinUsageMs - 1)).toBe(false);
		expect(shouldShowReviewPrompt(state, startedAt + reviewPromptMinUsageMs)).toBe(true);
	});

	test('does not show after dismissal or review click', () => {
		const state = {
			successfulSwitchCount: reviewPromptSwitchThreshold,
			firstSuccessfulSwitchAt: 1,
			dismissedAt: 2,
			switchesSinceDismissal: 0,
			reviewedAt: null,
		};
		expect(shouldShowReviewPrompt(state, 1 + reviewPromptMinUsageMs)).toBe(false);
	});
});

const earnedReviewPromptState = () => {
	let state = createDefaultReviewPromptState();
	for (let i = 0; i < reviewPromptSwitchThreshold; i++) {
		state = recordSuccessfulReviewPromptSwitch(state, 1_000_000 + i);
	}
	return state;
};
const wellPast = 1_000_000 + reviewPromptMinUsageMs + 1;

const watchGames = (state: ReturnType<typeof createDefaultReviewPromptState>, count: number, from: number) => {
	let next = state;
	for (let i = 0; i < count; i++) next = recordSuccessfulReviewPromptSwitch(next, from + i);
	return next;
};

describe('a user who dismissed the review prompt', () => {
	test('is left alone until the gap has passed, however many games they watch', () => {
		const state = watchGames(markReviewPromptDismissed(earnedReviewPromptState(), wellPast), 50, wellPast);

		expect(shouldShowReviewPrompt(state, wellPast + reviewPromptRepeatGapMs - 1)).toBe(false);
		expect(shouldShowReviewPrompt(state, wellPast + reviewPromptRepeatGapMs)).toBe(true);
	});

	test('is not asked again after the gap unless they kept watching', () => {
		const dismissed = markReviewPromptDismissed(earnedReviewPromptState(), wellPast);
		const later = wellPast + reviewPromptRepeatGapMs * 2;

		expect(shouldShowReviewPrompt(dismissed, later)).toBe(false);
		expect(shouldShowReviewPrompt(watchGames(dismissed, reviewPromptSwitchThreshold - 1, later), later)).toBe(false);
		expect(shouldShowReviewPrompt(watchGames(dismissed, reviewPromptSwitchThreshold, later), later)).toBe(true);
	});

	test('starts the clock over each time they dismiss it again', () => {
		const firstAsk = watchGames(markReviewPromptDismissed(earnedReviewPromptState(), wellPast), reviewPromptSwitchThreshold, wellPast);
		const secondDismissal = wellPast + reviewPromptRepeatGapMs;
		const again = watchGames(markReviewPromptDismissed(firstAsk, secondDismissal), reviewPromptSwitchThreshold, secondDismissal);

		expect(shouldShowReviewPrompt(again, secondDismissal + reviewPromptRepeatGapMs - 1)).toBe(false);
		expect(shouldShowReviewPrompt(again, secondDismissal + reviewPromptRepeatGapMs)).toBe(true);
	});

	test('counts a dismissal saved before the cycle existed, once they watch again', () => {
		const legacy = normalizeReviewPromptState({ successfulSwitchCount: 12, firstSuccessfulSwitchAt: 1, dismissedAt: 1_500_000, reviewedAt: null });
		const later = 1_500_000 + reviewPromptRepeatGapMs;

		expect(legacy.switchesSinceDismissal).toBe(0);
		expect(shouldShowReviewPrompt(legacy, later)).toBe(false);
		expect(shouldShowReviewPrompt(watchGames(legacy, reviewPromptSwitchThreshold, later), later)).toBe(true);
	});
});

describe('a user who went to the store', () => {
	test('is never asked again, however long they keep watching', () => {
		const state = watchGames(markReviewPromptReviewed(earnedReviewPromptState(), wellPast), 50, wellPast);

		expect(shouldShowReviewPrompt(state, wellPast + reviewPromptRepeatGapMs * 10)).toBe(false);
	});

	test('is never asked again even after an earlier dismissal came due', () => {
		const dueAgain = watchGames(markReviewPromptDismissed(earnedReviewPromptState(), wellPast), reviewPromptSwitchThreshold, wellPast);
		const reviewed = markReviewPromptReviewed(dueAgain, wellPast + reviewPromptRepeatGapMs);

		expect(shouldShowReviewPrompt(reviewed, wellPast + reviewPromptRepeatGapMs * 10)).toBe(false);
	});
});

describe('a review prompt record coming back out of storage', () => {
	test('keeps the dismissal and the games watched since', () => {
		const dismissed = watchGames(markReviewPromptDismissed(earnedReviewPromptState(), wellPast), 2, wellPast);
		const restored = normalizeReviewPromptState(JSON.parse(JSON.stringify(dismissed)));

		expect(restored).toEqual(dismissed);
		expect(shouldShowReviewPrompt(restored, wellPast + 1)).toBe(false);
	});
});

describe('a review prompt record that cannot be trusted', () => {
	test.each([null, undefined, 'dismissed', 42, []])('starts clean rather than throwing on %p', value => {
		expect(normalizeReviewPromptState(value)).toEqual(createDefaultReviewPromptState());
	});

	test('does not let a nonsense counter force the banner up', () => {
		const state = normalizeReviewPromptState({
			successfulSwitchCount: Number.NaN,
			firstSuccessfulSwitchAt: Number.POSITIVE_INFINITY,
			dismissedAt: 'never',
			reviewedAt: {},
		});

		expect(state).toEqual(createDefaultReviewPromptState());
		expect(shouldShowReviewPrompt(state, Date.now())).toBe(false);
	});
});

describe('review prompt marketplace detection', () => {
	test('detects firefox and edge before falling back to chrome', () => {
		expect(getReviewMarketplace('Mozilla/5.0 Firefox/120.0')).toBe('firefox');
		expect(getReviewMarketplace('Mozilla/5.0 Chrome/120.0 Edg/120.0')).toBe('edge');
		expect(getReviewMarketplace('Mozilla/5.0 Chrome/120.0')).toBe('chrome');
	});

	test('sends each browser to the store it actually installed from', () => {
		expect(getReviewPromptUrl('id', 'Mozilla/5.0 Firefox/120.0')).toContain('addons.mozilla.org');
		expect(getReviewPromptUrl('id', 'Mozilla/5.0 Chrome/120.0 Edg/120.0')).toContain('microsoftedge.microsoft.com');
		expect(getReviewPromptUrl('id', 'Mozilla/5.0 Chrome/120.0')).toContain('chromewebstore.google.com');
	});
});
