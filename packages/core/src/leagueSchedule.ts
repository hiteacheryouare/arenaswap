import type { LeagueSchedule } from './types';

const dayMs = 24 * 60 * 60 * 1000;

/* Quirk: A future season's calendar is the regular season alone, with the postseason added once the
   bracket is set, so the last listed day is not the last day of games. */
export const offseasonGraceMs = 14 * dayMs;

export interface LeagueOffseason {
	returnsAt?: number;
}

export const resolveOffseason = (schedule: LeagueSchedule | undefined, now: number): LeagueOffseason | null => {
	if (!schedule) return null;
	const { startsAt, endsAt } = schedule;
	if (startsAt === undefined || endsAt === undefined) return {};
	if (now < startsAt) return { returnsAt: startsAt };
	return now > endsAt + offseasonGraceMs ? {} : null;
};
