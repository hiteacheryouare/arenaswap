import { checkReleaseNotes, releaseLineLabel, releaseNotesPath } from '../utils/releaseNotesPrompt';

describe('release notes pointer', () => {
	test('a fresh install records the version without pointing at the notes', () => {
		expect(checkReleaseNotes(undefined, '3.1.0', false)).toBe('record');
	});

	test('someone upgrading from a version that never recorded one sees the pointer', () => {
		expect(checkReleaseNotes(undefined, '3.1.0', true)).toBe('show');
	});

	test('a minor or major update points at the notes', () => {
		expect(checkReleaseNotes('3.0.0', '3.1.0', true)).toBe('show');
		expect(checkReleaseNotes('3.0.2', '3.2.1', true)).toBe('show');
		expect(checkReleaseNotes('2.3.0', '3.0.0', true)).toBe('show');
	});

	test('a patch update is recorded quietly', () => {
		expect(checkReleaseNotes('3.1.0', '3.1.1', true)).toBe('record');
	});

	test('the same version needs nothing', () => {
		expect(checkReleaseNotes('3.1.0', '3.1.0', true)).toBe('none');
	});

	test('going back to an older version stays quiet', () => {
		expect(checkReleaseNotes('3.2.0', '3.1.4', true)).toBe('record');
	});

	test('a stored value that is not a version is replaced quietly', () => {
		expect(checkReleaseNotes('banana', '3.1.0', true)).toBe('record');
	});

	test('the notes link always lands on the minor release that carries the full notes', () => {
		expect(releaseLineLabel('3.2.1')).toBe('3.2');
		expect(releaseNotesPath('3.2.1')).toBe('releases/3.2.0/');
		expect(releaseNotesPath('4.0.0')).toBe('releases/4.0.0/');
	});
});
