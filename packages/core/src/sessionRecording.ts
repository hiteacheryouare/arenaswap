import type { BackgroundState, DebugState, Game, LeagueId } from './types';

export interface RecordedGamesLine {
	t: 'games';
	ts: number;
	league: LeagueId;
	games: Game[];
	unchanged: string[];
}

export interface RecordedStateLine {
	t: 'state';
	ts: number;
	extensionVersion: string;
	state: BackgroundState | null;
	debug: DebugState | null;
	storage: Record<'sync' | 'local' | 'session', Record<string, unknown>>;
}
