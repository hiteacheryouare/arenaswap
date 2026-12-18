import { parseGameDurationMins } from '../src/apiClient';

const withDuration = (gameDuration: unknown) => ({ gameInfo: { gameDuration } });

describe('parseGameDurationMins', () => {
	test('reads game durations', () => {
		expect(parseGameDurationMins(withDuration('3:14'))).toBe(194);
		expect(parseGameDurationMins(withDuration('0:59'))).toBe(59);
		expect(parseGameDurationMins(withDuration('10:05'))).toBe(605);
		expect(parseGameDurationMins(withDuration('  3:14 '))).toBe(194);
	});

	test('ignores durations it cannot trust', () => {
		const unreadable: Record<string, unknown> = {
			'a clock time with no minutes': '3:',
			'minutes over sixty': '3:75',
			'a bare number': '194',
			'an empty string': '',
			'a number rather than a string': 194,
			'null': null,
		};
		expect(Object.fromEntries(Object.entries(unreadable).map(([label, raw]) => [label, parseGameDurationMins(withDuration(raw))])))
			.toEqual(Object.fromEntries(Object.keys(unreadable).map(label => [label, null])));
		expect(parseGameDurationMins({})).toBeNull();
		expect(parseGameDurationMins(null)).toBeNull();
		expect(parseGameDurationMins(undefined)).toBeNull();
		expect(parseGameDurationMins({ gameInfo: { attendance: 42793 } })).toBeNull();
	});
});
