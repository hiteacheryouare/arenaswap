import type { Game, TabRegistration } from '@arenaswap/core/types';

const minuteMs = 60_000;
export const channelRolloverWindowMs = 30 * minuteMs;
const sameSlotMs = 30 * minuteMs;
const followingHorizonMs = 6 * 60 * minuteMs;

export interface ChannelRollover {
	tabId: number;
	fromGame: Game;
	toGame: Game;
	network: string;
}

export interface ResolveChannelRolloversParams {
	registry: readonly TabRegistration[];
	finishedGames: readonly Game[];
	games: readonly Game[];
	openTabIds: ReadonlySet<number>;
	now: number;
}

const startOf = (game: Game): number => (game.startTime ? Date.parse(game.startTime) : Number.NaN);

export const sharedNetwork = (from: Game, to: Game): string | undefined => (
	from.tvNetworks?.find(network => to.tvNetworks?.includes(network))
);

export const nextOnChannel = (game: Game, games: readonly Game[]): Game[] => {
	const start = startOf(game);
	if (!game.tvNetworks?.length || Number.isNaN(start)) return [];

	const following = games.filter(other => {
		const otherStart = startOf(other);
		return other.id !== game.id
			&& other.status !== 'post'
			&& !other.disruption
			&& sharedNetwork(game, other) !== undefined
			&& otherStart >= start + sameSlotMs
			&& otherStart <= start + followingHorizonMs;
	});
	if (following.length === 0) return [];

	const slot = Math.min(...following.map(startOf));
	return following
		.filter(other => startOf(other) - slot < sameSlotMs)
		.toSorted((a, b) => startOf(a) - startOf(b) || a.id.localeCompare(b.id));
};

export const channelOf = (game: Game, next: readonly Game[]): string | undefined => {
	const networks = new Set(next.map(other => sharedNetwork(game, other)));
	return networks.size === 1 ? [...networks][0] : undefined;
};

const isOnSoon = (game: Game, now: number): boolean => (
	game.status === 'in' || startOf(game) <= now + channelRolloverWindowMs
);

export const resolveChannelRollovers = ({
	registry,
	finishedGames,
	games,
	openTabIds,
	now,
}: ResolveChannelRolloversParams): ChannelRollover[] => {
	const finishedById = new Map(finishedGames.map(game => [game.id, game]));
	const claimed = new Set(registry.map(entry => entry.gameId));
	const rollovers: ChannelRollover[] = [];

	for (const entry of registry) {
		const fromGame = finishedById.get(entry.gameId);
		if (!fromGame || !openTabIds.has(entry.tabId)) continue;

		const next = nextOnChannel(fromGame, games);
		const toGame = next.length === 1 ? next[0] : next.find(game => game.id === entry.nextGameId);
		if (!toGame || claimed.has(toGame.id) || !isOnSoon(toGame, now)) continue;

		claimed.add(toGame.id);
		rollovers.push({ tabId: entry.tabId, fromGame, toGame, network: sharedNetwork(fromGame, toGame)! });
	}
	return rollovers;
};

export const applyChannelRollovers = (
	registry: readonly TabRegistration[],
	rollovers: readonly ChannelRollover[],
): TabRegistration[] => {
	const targetByTabId = new Map(rollovers.map(rollover => [rollover.tabId, rollover.toGame.id]));
	return registry.map(entry => {
		const gameId = targetByTabId.get(entry.tabId);
		return gameId === undefined ? entry : { tabId: entry.tabId, gameId };
	});
};

export const pickNextGame = (
	registry: readonly TabRegistration[],
	tabId: number,
	nextGameId: string | undefined,
): TabRegistration[] => registry.map(entry => {
	if (entry.tabId !== tabId) return entry;
	const { nextGameId: _previous, ...rest } = entry;
	return nextGameId === undefined ? rest : { ...rest, nextGameId };
});
