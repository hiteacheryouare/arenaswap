import { useCallback, useEffect, useRef, useState } from 'react';
import { activeProfileIdKey } from '../../utils/profiles';
import { passedTeamsKey, watchedTeamGamesKey, type watchedTeamsSnapshot } from '../../utils/watchedTeams';
import { loadWatchedTeams, passTeams } from '../../utils/watchedTeamsStorage';

const nothingWatched: watchedTeamsSnapshot = { watches: [], passed: {} };
const reloadOn = [watchedTeamGamesKey, passedTeamsKey, activeProfileIdKey];

interface watchedTeams {
	snapshot: watchedTeamsSnapshot;
	pass: (teamKeys: readonly string[]) => void;
}

const useWatchedTeams = (): watchedTeams => {
	const [snapshot, setSnapshot] = useState(nothingWatched);
	const mounted = useRef(true);

	const reload = useCallback(() => {
		void loadWatchedTeams().then(next => {
			if (mounted.current) setSnapshot(next);
		}).catch(() => {});
	}, []);

	useEffect(() => {
		mounted.current = true;
		const onChanged = (changes: Record<string, { newValue?: unknown }>) => {
			if (reloadOn.some(key => key in changes)) reload();
		};
		reload();
		browser.storage.local.onChanged.addListener(onChanged);
		return () => {
			mounted.current = false;
			browser.storage.local.onChanged.removeListener(onChanged);
		};
	}, [reload]);

	const pass = useCallback((teamKeys: readonly string[]) => {
		void passTeams(teamKeys).then(reload);
	}, [reload]);

	return { snapshot, pass };
};

export default useWatchedTeams;
