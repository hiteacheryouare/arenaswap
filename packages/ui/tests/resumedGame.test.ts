import { isResumedGame } from '../src/components/gameCardShared';

const now = Date.parse('2026-08-26T23:00:00Z');
const twoMonthsAgo = '2026-06-26T23:07:00Z';

describe('isResumedGame', () => {
	test('a live baseball game that started days ago is a suspended game picking back up, one in its first few hours is not', () => {
		expect(isResumedGame({ status: 'in', league: 'mlb', startTime: twoMonthsAgo }, now)).toBe(true);
		expect(isResumedGame({ status: 'in', league: 'mlb', startTime: '2026-08-26T20:10:00Z' }, now)).toBe(false);
	});

	test('only live baseball with a start time resumes on a later day, so anything else old is a stuck feed or a final', () => {
		expect(isResumedGame({ status: 'in', league: 'nba', startTime: twoMonthsAgo }, now)).toBe(false);
		expect(isResumedGame({ status: 'post', league: 'mlb', startTime: twoMonthsAgo }, now)).toBe(false);
		expect(isResumedGame({ status: 'in', league: 'mlb' }, now)).toBe(false);
	});
});
