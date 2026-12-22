import { createFrameCookies, frameCookieRuleIdBase, planFrameCookieRules, siteOf } from '../utils/multiviewCookies';
import type { frameCookie } from '../utils/multiviewCookies';

const multiviewTabId = 50;

const cookie = (name: string, domain: string, extra: Partial<frameCookie> = {}): frameCookie => ({
	name,
	value: `${name}-value`,
	domain,
	hostOnly: !domain.startsWith('.'),
	path: '/',
	sameSite: 'lax',
	...extra,
});

const xfinityJar = [
	cookie('bm_sz', '.xfinity.com'),
	cookie('SESSION', 'login.xfinity.com'),
	cookie('kndctr', '.login.xfinity.com'),
	cookie('oauth_session', 'oauth.xfinity.com'),
	cookie('watch_state', 'www.xfinity.com'),
];

const headerFor = (rules: ReturnType<typeof planFrameCookieRules>, urlFilter: string) => (
	rules.find(rule => rule.condition.urlFilter === urlFilter)?.action.requestHeaders?.[0]?.value
);

describe('siteOf', () => {
	test.each([
		['www.xfinity.com', 'xfinity.com'],
		['oauth.xfinity.com', 'xfinity.com'],
		['tv.youtube.com', 'youtube.com'],
		['xfinity.com', 'xfinity.com'],
		['www.bbc.co.uk', 'bbc.co.uk'],
		['play.foxtel.com.au', 'foxtel.com.au'],
		['www.zdf.de', 'zdf.de'],
		['www.nba.tv', 'nba.tv'],
		['www.sky.it', 'sky.it'],
	])('%s belongs to %s', (host, site) => {
		expect(siteOf(host)).toBe(site);
	});
});

describe('planFrameCookieRules', () => {
	test('adds each sign-in host\'s own cookies on top of the ones every host on the site gets', () => {
		const rules = planFrameCookieRules({ tabId: multiviewTabId, boxHosts: ['www.xfinity.com'], cookies: xfinityJar });
		const siteWide = rules.find(rule => rule.condition.requestDomains);

		expect(siteWide?.condition).toMatchObject({ urlFilter: '|https://', requestDomains: ['xfinity.com'] });
		expect(siteWide?.action.requestHeaders?.[0]?.value).toBe('bm_sz=bm_sz-value');
		expect(headerFor(rules, '|https://login.xfinity.com/')).toBe('SESSION=SESSION-value; kndctr=kndctr-value');
		expect(headerFor(rules, '|https://oauth.xfinity.com/')).toBe('oauth_session=oauth_session-value');
		expect(headerFor(rules, '|https://www.xfinity.com/')).toBe('watch_state=watch_state-value');
	});

	test('appends to the browser\'s own Cookie header and leaves out the cookies it already sends', () => {
		const rules = planFrameCookieRules({
			tabId: multiviewTabId,
			boxHosts: ['www.xfinity.com'],
			cookies: [...xfinityJar, cookie('partitionable', 'oauth.xfinity.com', { sameSite: 'no_restriction' })],
		});

		expect(rules.flatMap(rule => rule.action.requestHeaders ?? []).map(header => header.operation)).toEqual(rules.map(() => 'append'));
		expect(rules.flatMap(rule => rule.action.requestHeaders ?? []).map(header => header.value).join()).not.toMatch(/partitionable/);
	});

	test('only touches frame requests inside the Multiview tab, with ids clear of the per-tab frame rule', () => {
		const rules = planFrameCookieRules({ tabId: multiviewTabId, boxHosts: ['www.xfinity.com'], cookies: xfinityJar });

		for (const rule of rules) {
			expect(rule.condition).toMatchObject({ tabIds: [multiviewTabId], resourceTypes: ['sub_frame'] });
			expect(rule.id).toBeGreaterThanOrEqual(frameCookieRuleIdBase);
		}
		expect(new Set(rules.map(rule => rule.id)).size).toBe(rules.length);
	});

	test('lists a cookie set for a deeper path first, the way the browser orders them', () => {
		const rules = planFrameCookieRules({
			tabId: multiviewTabId,
			boxHosts: ['oauth.xfinity.com'],
			cookies: [cookie('flow', 'oauth.xfinity.com'), cookie('flow', 'oauth.xfinity.com', { path: '/oauth', value: 'deeper' })],
		});

		expect(headerFor(rules, '|https://oauth.xfinity.com/')).toBe('flow=deeper; flow=flow-value');
	});

	test('leaves another site\'s cookies out of the rules', () => {
		const rules = planFrameCookieRules({
			tabId: multiviewTabId,
			boxHosts: ['www.xfinity.com'],
			cookies: [...xfinityJar, cookie('SID', '.google.com'), cookie('evil', 'notxfinity.com')],
		});

		expect(rules.flatMap(rule => rule.action.requestHeaders ?? []).map(header => header.value).join()).not.toMatch(/SID|evil/);
	});

	test('makes no rules when the site has no cookies', () => {
		expect(planFrameCookieRules({ tabId: multiviewTabId, boxHosts: ['tv.youtube.com'], cookies: [] })).toEqual([]);
	});
});

describe('createFrameCookies', () => {
	const createDeps = (jar: frameCookie[] = xfinityJar) => {
		let ruleIds: number[] = [multiviewTabId];
		return {
			readCookies: jest.fn().mockImplementation((site: string) => Promise.resolve(jar.filter(c => siteOf(c.domain.replace(/^\./, '')) === site))),
			sessionRuleIds: jest.fn().mockImplementation(() => Promise.resolve(ruleIds)),
			updateSessionRules: jest.fn().mockImplementation(({ removeRuleIds, addRules }: { removeRuleIds: number[]; addRules: { id: number }[] }) => {
				ruleIds = [...ruleIds.filter(id => !removeRuleIds.includes(id)), ...addRules.map(rule => rule.id)];
				return Promise.resolve();
			}),
			ruleIds: () => ruleIds,
		};
	};

	afterEach(() => {
		jest.useRealTimers();
	});

	test('reads only the boxed sites\' cookies, over https only', async () => {
		const deps = createDeps();
		await createFrameCookies(deps).share(multiviewTabId, ['https://www.xfinity.com/stream/live/a', 'http://insecure.example/b', 'not a url']);

		expect(deps.readCookies.mock.calls).toEqual([['xfinity.com']]);
	});

	test('replaces its own rules on every lineup and leaves the per-tab frame rule alone', async () => {
		const deps = createDeps();
		const frameCookies = createFrameCookies(deps);
		await frameCookies.share(multiviewTabId, ['https://www.xfinity.com/stream/live/a']);
		const first = deps.ruleIds();
		await frameCookies.share(multiviewTabId, ['https://www.xfinity.com/stream/live/a', 'https://www.xfinity.com/stream/live/b']);

		expect(deps.ruleIds()).toEqual(first);
		expect(deps.ruleIds()).toContain(multiviewTabId);
	});

	test('takes every cookie rule down when Multiview stops, keeping the frame rule for the caller', async () => {
		const deps = createDeps();
		const frameCookies = createFrameCookies(deps);
		await frameCookies.share(multiviewTabId, ['https://www.xfinity.com/stream/live/a']);
		await frameCookies.stop();

		expect(deps.ruleIds()).toEqual([multiviewTabId]);
	});

	test('refreshes the rules a second after a boxed site\'s cookie changes, and ignores other sites', async () => {
		jest.useFakeTimers();
		const deps = createDeps();
		const frameCookies = createFrameCookies(deps);
		await frameCookies.share(multiviewTabId, ['https://www.xfinity.com/stream/live/a']);
		deps.readCookies.mockClear();

		frameCookies.cookieChanged('.google.com');
		frameCookies.cookieChanged('login.xfinity.com');
		frameCookies.cookieChanged('.xfinity.com');
		await jest.advanceTimersByTimeAsync(1_000);

		expect(deps.readCookies.mock.calls).toEqual([['xfinity.com']]);
	});

	test('leaves no rules behind when Multiview stops while a lineup is still being shared', async () => {
		const deps = createDeps();
		const frameCookies = createFrameCookies(deps);
		const sharing = frameCookies.share(multiviewTabId, ['https://www.xfinity.com/stream/live/a']);
		const stopping = frameCookies.stop();
		await Promise.all([sharing, stopping]);

		expect(deps.ruleIds()).toEqual([multiviewTabId]);
	});

	test('stops refreshing once Multiview is gone', async () => {
		jest.useFakeTimers();
		const deps = createDeps();
		const frameCookies = createFrameCookies(deps);
		await frameCookies.share(multiviewTabId, ['https://www.xfinity.com/stream/live/a']);
		frameCookies.cookieChanged('login.xfinity.com');
		await frameCookies.stop();
		deps.readCookies.mockClear();
		await jest.advanceTimersByTimeAsync(1_000);

		expect(deps.readCookies).not.toHaveBeenCalled();
	});
});
