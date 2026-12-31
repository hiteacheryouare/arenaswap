import { channelPrefsOf, computeGameProgress } from '@arenaswap/core';
import type { Game, TabRegistration } from '@arenaswap/core/types';

const minuteMs = 60_000;
export const channelGapLimitMs = 2 * 60 * minuteMs;
export const finalStretchProgress = 0.75;
const sameSlotMs = 30 * minuteMs;
const hopHorizonMs = 6 * 60 * minuteMs;
const maxSlots = 6;

export const channelPickDetailKey = 'channelPickDetail';
const pickDetailFreshMs = 10 * minuteMs;

export const readChannelPickDetail = (value: unknown, now: number): string | null => {
	if (!value || typeof value !== 'object') return null;
	const { gameId, at } = value as { gameId?: unknown; at?: unknown };
	return typeof gameId === 'string' && typeof at === 'number' && now - at < pickDetailFreshMs ? gameId : null;
};

export interface ChannelSpot {
	networks: readonly string[];
	startsAt: number;
}

export interface ChannelSlot {
	startsAt: number;
	channelGames: Game[];
	followed?: Game;
	network?: string;
	stopped: boolean;
}

export interface ChannelArrival {
	tabId: number;
	slotStartsAt: number;
	after?: Game;
	network?: string;
	coming: boolean;
}

export interface ChannelRollover {
	tabId: number;
	fromGame: Game;
	toGame: Game;
	network?: string;
}

export interface ChannelNudge {
	tabId: number;
	game: Game;
	slot: ChannelSlot;
}

export interface ResolveChannelRolloversParams {
	registry: readonly TabRegistration[];
	finishedGames: readonly Game[];
	games: readonly Game[];
	openTabIds: ReadonlySet<number>;
	now: number;
}

const startOf = (game: Game): number => (game.startTime ? Date.parse(game.startTime) : Number.NaN);

export const isStillToCome = (game: Game): boolean => game.status !== 'post' && !game.disruption;

export const isInSlot = (slotStartsAt: number, game: Game): boolean => Math.abs(startOf(game) - slotStartsAt) < sameSlotMs;

export const spotOf = (game: Game): ChannelSpot | null => {
	const startsAt = startOf(game);
	return game.tvNetworks?.length && !Number.isNaN(startsAt) ? { networks: game.tvNetworks, startsAt } : null;
};

const onSpot = (spot: ChannelSpot, game: Game): boolean => game.tvNetworks?.some(network => spot.networks.includes(network)) ?? false;

const networkOf = (spot: ChannelSpot, games: readonly Game[]): string | undefined => {
	const shared = new Set(games.flatMap(game => game.tvNetworks?.filter(network => spot.networks.includes(network)) ?? []));
	return shared.size === 1 ? [...shared][0] : undefined;
};

type ListedSlot = Omit<ChannelSlot, 'followed' | 'stopped'>;

const isStopped = ({ channelStopAt }: TabRegistration, slotStartsAt: number): boolean => (
	channelStopAt !== undefined && slotStartsAt > channelStopAt - sameSlotMs
);

export const nextChannelSlot = (spot: ChannelSpot, games: readonly Game[]): ListedSlot | null => {
	const following = games.filter(game => {
		const startsAt = startOf(game);
		return isStillToCome(game) && onSpot(spot, game)
			&& startsAt >= spot.startsAt + sameSlotMs
			&& startsAt <= spot.startsAt + hopHorizonMs;
	});
	if (following.length === 0) return null;

	const startsAt = Math.min(...following.map(startOf));
	const channelGames = following
		.filter(game => startOf(game) - startsAt < sameSlotMs)
		.toSorted((a, b) => startOf(a) - startOf(b) || a.id.localeCompare(b.id));
	return { startsAt, channelGames, network: networkOf(spot, channelGames) };
};

const followedIn = (
	slot: ListedSlot,
	gamesById: ReadonlyMap<string, Game>,
	picks: readonly string[],
	claimed: ReadonlySet<string>,
): Game | undefined => {
	const picked = picks
		.map(id => gamesById.get(id))
		.find(game => game && isStillToCome(game) && isInSlot(slot.startsAt, game) && !claimed.has(game.id));
	if (picked) return picked;
	const [only] = slot.channelGames;
	return slot.channelGames.length === 1 && only && !claimed.has(only.id) ? only : undefined;
};

const claimedBesides = (registry: readonly TabRegistration[], tabId: number): Set<string> => (
	new Set(registry.filter(entry => entry.tabId !== tabId).map(entry => entry.gameId))
);

export const channelLineup = (game: Game, games: readonly Game[], registry: readonly TabRegistration[]): ChannelSlot[] => {
	const entry = registry.find(reg => reg.gameId === game.id);
	let spot = spotOf(game);
	if (!entry || !spot) return [];

	const gamesById = new Map(games.map(other => [other.id, other]));
	const claimed = claimedBesides(registry, entry.tabId);
	const lineup: ChannelSlot[] = [];
	while (spot && lineup.length < maxSlots) {
		const slot = nextChannelSlot(spot, games);
		if (!slot) break;
		const stopped = isStopped(entry, slot.startsAt);
		const followed = stopped ? undefined : followedIn(slot, gamesById, entry.channelPicks ?? [], claimed);
		lineup.push({ ...slot, followed, stopped });
		if (stopped) break;
		spot = {
			networks: [...new Set([...spot.networks, ...followed?.tvNetworks ?? []])],
			startsAt: followed ? startOf(followed) : slot.startsAt,
		};
	}
	return lineup;
};

export const channelArrivals = (games: readonly Game[], registry: readonly TabRegistration[]): Map<string, ChannelArrival[]> => {
	const arrivals = new Map<string, ChannelArrival[]>();
	const add = (gameId: string, arrival: ChannelArrival) => arrivals.set(gameId, [...arrivals.get(gameId) ?? [], arrival]);

	for (const entry of registry) {
		const game = games.find(other => other.id === entry.gameId);
		if (!game || game.status === 'post') continue;
		const claimed = claimedBesides(registry, entry.tabId);
		let after: Game | undefined = game;
		for (const slot of channelLineup(game, games, registry)) {
			if (slot.stopped) break;
			const reachable = new Set([...slot.channelGames, ...slot.followed ? [slot.followed] : []]);
			for (const target of reachable) {
				if (claimed.has(target.id)) continue;
				add(target.id, { tabId: entry.tabId, slotStartsAt: slot.startsAt, after, network: slot.network, coming: target.id === slot.followed?.id });
			}
			after = slot.followed;
		}
	}
	return arrivals;
};

export const resolveChannelRollovers = ({
	registry,
	finishedGames,
	games,
	openTabIds,
	now,
}: ResolveChannelRolloversParams): ChannelRollover[] => {
	const finishedById = new Map(finishedGames.map(game => [game.id, game]));
	const gamesById = new Map(games.map(game => [game.id, game]));
	const claimed = new Set(registry.map(entry => entry.gameId));
	const rollovers: ChannelRollover[] = [];

	for (const entry of registry) {
		const fromGame = finishedById.get(entry.gameId);
		const spot = fromGame && spotOf(fromGame);
		if (!fromGame || !spot || !openTabIds.has(entry.tabId)) continue;

		const slot = nextChannelSlot(spot, games);
		if (!slot || isStopped(entry, slot.startsAt)) continue;
		const toGame = followedIn(slot, gamesById, entry.channelPicks ?? [], claimed);
		if (!toGame || (toGame.status !== 'in' && startOf(toGame) > now + channelGapLimitMs)) continue;

		claimed.add(toGame.id);
		rollovers.push({ tabId: entry.tabId, fromGame, toGame, network: slot.network });
	}
	return rollovers;
};

export const applyChannelRollovers = (
	registry: readonly TabRegistration[],
	rollovers: readonly ChannelRollover[],
): TabRegistration[] => {
	const byTabId = new Map(rollovers.map(rollover => [rollover.tabId, rollover.toGame.id]));
	return registry.map(entry => {
		const gameId = byTabId.get(entry.tabId);
		if (gameId === undefined) return entry;
		const channelPicks = entry.channelPicks?.filter(id => id !== gameId);
		return { tabId: entry.tabId, gameId, ...channelPrefsOf({ ...entry, channelPicks }) };
	});
};

export const pickForSlot = (
	registry: readonly TabRegistration[],
	tabId: number,
	slotStartsAt: number,
	gameId: string | undefined,
	games: readonly Game[],
): TabRegistration[] => {
	const gamesById = new Map(games.map(game => [game.id, game]));
	return registry.map(entry => {
		if (entry.tabId !== tabId) return entry;
		const kept = (entry.channelPicks ?? []).filter(id => {
			const picked = gamesById.get(id);
			return picked !== undefined && isStillToCome(picked) && !isInSlot(slotStartsAt, picked);
		});
		const channelPicks = gameId === undefined ? kept : [...kept, gameId];
		const resumes = gameId !== undefined && isStopped(entry, slotStartsAt);
		const channelStopAt = resumes ? undefined : entry.channelStopAt;
		return { tabId, gameId: entry.gameId, ...channelPrefsOf({ channelPicks, channelStopAt }) };
	});
};

export const stopAtSlot = (
	registry: readonly TabRegistration[],
	tabId: number,
	slotStartsAt: number,
	games: readonly Game[],
): TabRegistration[] => pickForSlot(registry, tabId, slotStartsAt, undefined, games)
	.map(entry => (entry.tabId === tabId ? { ...entry, channelStopAt: slotStartsAt } : entry));

export const channelNudges = (
	registry: readonly TabRegistration[],
	liveGames: readonly Game[],
	games: readonly Game[],
	alreadyNudged: ReadonlySet<string>,
): ChannelNudge[] => liveGames.flatMap(game => {
	const entry = registry.find(reg => reg.gameId === game.id);
	if (!entry || alreadyNudged.has(game.id) || computeGameProgress(game) < finalStretchProgress) return [];
	const [slot] = channelLineup(game, games, registry);
	const claimed = claimedBesides(registry, entry.tabId);
	const open = slot?.channelGames.filter(candidate => !claimed.has(candidate.id)) ?? [];
	return slot && !slot.stopped && !slot.followed && open.length > 0 ? [{ tabId: entry.tabId, game, slot }] : [];
});
