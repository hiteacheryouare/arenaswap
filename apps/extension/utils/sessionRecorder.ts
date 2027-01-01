import { isPlainRecord, logWarn } from '@arenaswap/core';
import type { RecordedGamesLine } from '@arenaswap/core';
import type { Game, LeagueId, SessionRecording } from '@arenaswap/core/types';
import { recordedSummaryOf } from '@arenaswap/sideline';

export const sessionRecordingKey = 'sessionRecording';
export const recordingLimitMs = 24 * 60 * 60 * 1000;

interface sessionRecorderDeps {
	append: (line: object) => Promise<void>;
	clear: () => Promise<void>;
	save: (recording: SessionRecording) => Promise<void>;
}

interface polledSlate {
	polledLeague: LeagueId | null;
	enabledLeagues: readonly LeagueId[];
	games: readonly Game[];
	finals: readonly Game[];
}

const readRecording = (stored: unknown): SessionRecording | null => {
	if (!isPlainRecord(stored) || typeof stored.startedAt !== 'number') return null;
	return { startedAt: stored.startedAt, stoppedAt: typeof stored.stoppedAt === 'number' ? stored.stoppedAt : null };
};

export const createSessionRecorder = ({ append, clear, save }: sessionRecorderDeps) => {
	const lastWritten = new Map<string, string>();
	const wasLive = new Map<LeagueId, boolean>();
	let recording: SessionRecording | null = null;
	let queue: Promise<void> = Promise.resolve();

	const isRecording = () => recording !== null && recording.stoppedAt === null;

	const stop = async () => {
		if (!recording || recording.stoppedAt !== null) return;
		recording = { ...recording, stoppedAt: Date.now() };
		await save(recording);
	};

	// Quirk: The replay reads lines in order, and compressing a small line finishes before a large one.
	const write = (line: object): Promise<void> => {
		queue = queue.then(() => append(line)).catch(async err => {
			logWarn('Failed to write to the session recording, so it has stopped.', err);
			await stop().catch(() => {});
		});
		return queue;
	};

	const start = async () => {
		if (isRecording()) return;
		await queue;
		await clear();
		lastWritten.clear();
		wasLive.clear();
		const startedAt = Date.now();
		recording = { startedAt, stoppedAt: null };
		await write({ t: 'meta', v: 1, ts: startedAt, source: 'session' });
		await save(recording);
	};

	const recordLeague = (league: LeagueId, { games, finals }: Pick<polledSlate, 'games' | 'finals'>, ts: number) => {
		const live = games.filter(game => game.league === league && game.status === 'in');
		const ended = finals.filter(game => game.league === league && lastWritten.has(game.id));
		if (live.length === 0 && wasLive.get(league) === false) return;
		wasLive.set(league, live.length > 0);

		const line: RecordedGamesLine = { t: 'games', ts, league, games: [...ended], unchanged: [] };
		for (const game of live) {
			const serialized = JSON.stringify(game);
			if (lastWritten.get(game.id) === serialized) {
				line.unchanged.push(game.id);
				continue;
			}
			lastWritten.set(game.id, serialized);
			line.games.push(game);
		}
		for (const game of ended) lastWritten.delete(game.id);
		void write(line);
	};

	const recordPoll = (slate: polledSlate) => {
		if (!recording || !isRecording()) return;
		const ts = Date.now();
		if (ts - recording.startedAt >= recordingLimitMs) {
			void stop().catch(err => logWarn('Failed to save that the session recording stopped.', err));
			return;
		}
		const leagues = slate.polledLeague
			? [slate.polledLeague]
			: new Set([...slate.enabledLeagues, ...slate.games.map(game => game.league), ...wasLive.keys()]);
		for (const league of leagues) recordLeague(league, slate, ts);
	};

	const recordSummary = (game: Pick<Game, 'id' | 'league'>, summary: unknown) => {
		if (isRecording()) void write({ t: 'summary', ts: Date.now(), league: game.league, gameId: game.id, raw: recordedSummaryOf(summary) });
	};

	const recordSituation = (game: Pick<Game, 'id' | 'league'>, raw: unknown) => {
		if (isRecording()) void write({ t: 'situation', ts: Date.now(), league: game.league, gameId: game.id, raw });
	};

	const recordStandings = (league: LeagueId, raw: unknown) => {
		if (isRecording()) void write({ t: 'standings', ts: Date.now(), league, raw });
	};

	return {
		restore: (stored: unknown) => { recording = readRecording(stored); },
		current: () => recording,
		start,
		stop,
		recordPoll,
		recordSummary,
		recordSituation,
		recordStandings,
	};
};
