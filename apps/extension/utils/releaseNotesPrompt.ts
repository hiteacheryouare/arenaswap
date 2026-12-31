export const releaseNotesSeenVersionKey = 'releaseNotesSeenVersion';

export type releaseNotesCheck = 'show' | 'record' | 'none';

interface releaseLine {
	major: number;
	minor: number;
}

const parseReleaseLine = (version: string): releaseLine | null => {
	const [major = Number.NaN, minor = Number.NaN] = version.split('.').map(Number);
	if (!Number.isInteger(major) || !Number.isInteger(minor)) return null;
	return { major, minor };
};

const isNewerLine = (next: releaseLine, previous: releaseLine): boolean => (
	next.major > previous.major || (next.major === previous.major && next.minor > previous.minor)
);

export const checkReleaseNotes = (seenVersion: unknown, currentVersion: string, returningUser: boolean): releaseNotesCheck => {
	if (typeof seenVersion !== 'string') return returningUser ? 'show' : 'record';
	if (seenVersion === currentVersion) return 'none';
	const seen = parseReleaseLine(seenVersion);
	const current = parseReleaseLine(currentVersion);
	if (!seen || !current) return 'record';
	return isNewerLine(current, seen) ? 'show' : 'record';
};

export const releaseLineLabel = (version: string): string => version.split('.').slice(0, 2).join('.');

export const releaseNotesPath = (version: string): string => `releases/${releaseLineLabel(version)}.0/`;
