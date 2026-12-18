export const espnBase = 'https://site.api.espn.com/apis/site/v2/sports';
export const coreApiBase = 'https://sports.core.api.espn.com/v2/sports';
export const espnStandingsBase = 'https://site.api.espn.com/apis/v2/sports';
export const espnSearchBase = 'https://site.api.espn.com/apis/search/v2';

/* Quirk: combining two signals needs `AbortSignal.any`, which Chrome 110 and Firefox 121 (the
   manifest minimums) do not have. */
export const requestTimeoutMs = 10_000;
export const requestSignal = (): AbortSignal => AbortSignal.timeout(requestTimeoutMs);

export const summaryUrl = (espnPath: string, gameId: string) => (
	`${espnBase}/${espnPath}/summary?event=${encodeURIComponent(gameId)}`
);

export const standingsUrl = (espnPath: string) => (
	`${espnStandingsBase}/${espnPath}/standings?level=3`
);

export const espnGet = (url: string, init: { signal?: AbortSignal; cache?: RequestCache } = {}) => fetch(url, {
	headers: { Accept: 'application/json' },
	...(init.cache ? { cache: init.cache } : {}),
	signal: init.signal ?? requestSignal(),
});
