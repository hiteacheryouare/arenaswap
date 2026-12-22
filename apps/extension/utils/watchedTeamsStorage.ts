import { isPlainRecord, logWarn } from '@arenaswap/core';
import type { Game } from '@arenaswap/core/types';
import { loadProfiles } from './profiles';
import {
	forProfile, normalizePassed, normalizeWatches, passedTeamsKey, watchedTeamGamesKey, withGamesWatched, withTeamsPassed,
	type watchedTeamsSnapshot,
} from './watchedTeams';

const readMaps = async () => {
	const stored = await browser.storage.local.get({ [watchedTeamGamesKey]: {}, [passedTeamsKey]: {} });
	return {
		watches: isPlainRecord(stored[watchedTeamGamesKey]) ? stored[watchedTeamGamesKey] : {},
		passed: isPlainRecord(stored[passedTeamsKey]) ? stored[passedTeamsKey] : {},
	};
};

export const loadWatchedTeams = async (): Promise<watchedTeamsSnapshot> => {
	const [{ activeId }, maps] = await Promise.all([loadProfiles(), readMaps()]);
	return {
		watches: normalizeWatches(forProfile(maps.watches, activeId)),
		passed: normalizePassed(forProfile(maps.passed, activeId)),
	};
};

export const recordWatchedGames = async (games: readonly Game[], now = Date.now()): Promise<void> => {
	if (games.length === 0) return;
	try {
		const [{ activeId }, { watches }] = await Promise.all([loadProfiles(), readMaps()]);
		const next = withGamesWatched(normalizeWatches(watches[activeId]), games, now);
		await browser.storage.local.set({ [watchedTeamGamesKey]: { ...watches, [activeId]: next } });
	} catch (err) {
		logWarn('Could not record the teams in a watched game.', err);
	}
};

export const passTeams = async (teamKeys: readonly string[], now = Date.now()): Promise<void> => {
	if (teamKeys.length === 0) return;
	try {
		const [{ activeId }, { passed }] = await Promise.all([loadProfiles(), readMaps()]);
		const next = withTeamsPassed(normalizePassed(passed[activeId]), teamKeys, now);
		await browser.storage.local.set({ [passedTeamsKey]: { ...passed, [activeId]: next } });
	} catch (err) {
		logWarn('Could not save the teams passed on.', err);
	}
};
