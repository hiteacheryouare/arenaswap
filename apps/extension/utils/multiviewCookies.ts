import type { Browser } from 'wxt/browser';

export const frameCookieRuleIdBase = 2_000_000_000;
const cookieRulePriority = 2;
const resyncDelayMs = 1_000;

export interface frameCookie {
	name: string;
	value: string;
	domain: string;
	hostOnly: boolean;
	path: string;
	sameSite: string;
}

type sessionRule = Browser.declarativeNetRequest.Rule;

const countrySecondLevels = new Set(['ac', 'co', 'com', 'edu', 'gob', 'go', 'gov', 'ne', 'net', 'or', 'org']);

export const siteOf = (host: string): string => {
	const labels = host.split('.');
	const [second = '', top = ''] = labels.slice(-2);
	const underCountry = labels.length > 2 && top.length === 2 && countrySecondLevels.has(second);
	return labels.slice(underCountry ? -3 : -2).join('.');
};

const bareDomain = (cookie: frameCookie): string => cookie.domain.replace(/^\./, '');

const isWithin = (host: string, site: string): boolean => host === site || host.endsWith(`.${site}`);

const reaches = (cookie: frameCookie, host: string): boolean => {
	const domain = bareDomain(cookie);
	return cookie.hostOnly ? domain === host : isWithin(host, domain);
};

const cookieHeader = (cookies: frameCookie[]): string => cookies
	.toSorted((a, b) => b.path.length - a.path.length)
	.map(cookie => `${cookie.name}=${cookie.value}`)
	.join('; ');

// Quirk: the browser already sends SameSite=None cookies to nested frames, so only the rest are
// appended; a frame the Multiview page embeds directly gets those twice, with the browser's copy first.
const withheld = (cookie: frameCookie): boolean => cookie.sameSite !== 'no_restriction';

const appendCookieRule = (id: number, tabId: number, value: string, target: Partial<Browser.declarativeNetRequest.RuleCondition>): sessionRule => ({
	id,
	priority: cookieRulePriority,
	action: {
		type: 'modifyHeaders' as Browser.declarativeNetRequest.RuleActionType,
		requestHeaders: [{ header: 'cookie', operation: 'append' as Browser.declarativeNetRequest.HeaderOperation, value }],
	},
	condition: { tabIds: [tabId], resourceTypes: ['sub_frame' as Browser.declarativeNetRequest.ResourceType], ...target },
});

// Quirk: every matching append rule applies, so the site-wide rule takes the cookies all of the site's
// hosts get and each host's rule only the rest; the layers never repeat a cookie.
export const planFrameCookieRules = ({ tabId, boxHosts, cookies }: { tabId: number; boxHosts: string[]; cookies: frameCookie[] }): sessionRule[] => {
	const rules: sessionRule[] = [];
	const nextId = () => frameCookieRuleIdBase + rules.length;
	for (const site of new Set(boxHosts.map(siteOf))) {
		const siteCookies = cookies.filter(cookie => withheld(cookie) && isWithin(bareDomain(cookie), site));
		const everywhere = siteCookies.filter(cookie => !cookie.hostOnly && bareDomain(cookie) === site);
		const siteWide = cookieHeader(everywhere);
		if (siteWide) rules.push(appendCookieRule(nextId(), tabId, siteWide, { urlFilter: '|https://', requestDomains: [site] }));
		const hosts = new Set([...boxHosts.filter(host => siteOf(host) === site), ...siteCookies.map(bareDomain)]);
		for (const host of hosts) {
			const header = cookieHeader(siteCookies.filter(cookie => !everywhere.includes(cookie) && reaches(cookie, host)));
			if (header) rules.push(appendCookieRule(nextId(), tabId, header, { urlFilter: `|https://${host}/` }));
		}
	}
	return rules;
};

export interface frameCookieDeps {
	readCookies: (site: string) => Promise<frameCookie[]>;
	sessionRuleIds: () => Promise<number[]>;
	updateSessionRules: (options: { removeRuleIds: number[]; addRules: sessionRule[] }) => Promise<void>;
}

export const createFrameCookies = (deps: frameCookieDeps) => {
	let shared: { tabId: number; boxHosts: string[] } | null = null;
	let resync: ReturnType<typeof setTimeout> | undefined;

	const ownRuleIds = async () => (await deps.sessionRuleIds()).filter(id => id >= frameCookieRuleIdBase);

	const replaceRules = async () => {
		const removeRuleIds = await ownRuleIds();
		let addRules: sessionRule[] = [];
		if (shared) {
			const { tabId, boxHosts } = shared;
			const cookies = (await Promise.all([...new Set(boxHosts.map(siteOf))].map(site => deps.readCookies(site)))).flat();
			addRules = planFrameCookieRules({ tabId, boxHosts, cookies });
		}
		if (removeRuleIds.length > 0 || addRules.length > 0) await deps.updateSessionRules({ removeRuleIds, addRules });
	};

	let queue: Promise<void> = Promise.resolve();
	const apply = () => {
		const run = queue.then(replaceRules);
		queue = run.catch(() => {});
		return run;
	};

	const share = (tabId: number, urls: string[]) => {
		const boxHosts = [...new Set(urls.flatMap(url => {
			try {
				const parsed = new URL(url);
				return parsed.protocol === 'https:' ? [parsed.hostname] : [];
			} catch {
				return [];
			}
		}))];
		shared = { tabId, boxHosts };
		return apply();
	};

	const stop = () => {
		shared = null;
		clearTimeout(resync);
		return apply();
	};

	const cookieChanged = (domain: string) => {
		if (!shared) return;
		const host = domain.replace(/^\./, '');
		if (!shared.boxHosts.some(boxHost => isWithin(host, siteOf(boxHost)))) return;
		clearTimeout(resync);
		resync = setTimeout(() => apply().catch(() => {}), resyncDelayMs);
	};

	return { share, stop, cookieChanged };
};
