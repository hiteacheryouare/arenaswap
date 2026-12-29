import config from '../wxt.config';

jest.mock('wxt', () => ({ defineConfig: (value: unknown) => value }));

const imageSources = (browser: string): string[] => {
	const manifest = (config.manifest as (env: { browser: string }) => { content_security_policy: { extension_pages: string } })({ browser });
	const directive = manifest.content_security_policy.extension_pages
		.split(';')
		.map(part => part.trim().split(/\s+/))
		.find(([name]) => name === 'img-src');
	return directive?.slice(1) ?? [];
};

describe('extension page CSP', () => {
	test.each(['chrome', 'edge', 'firefox'])('sets the extension page CSP for %s', browser => {
		expect(imageSources(browser)).toContain('https:');
		const manifest = (config.manifest as (env: { browser: string }) => { content_security_policy: { extension_pages: string } })({ browser });
		expect(manifest.content_security_policy.extension_pages).toMatch(/script-src 'self';/);
	});
});

describe('Multiview permissions', () => {
	interface permissionsManifest {
		permissions: string[];
		optional_permissions?: string[];
		optional_host_permissions?: string[];
		host_permissions: string[];
		browser_specific_settings?: { gecko?: { strict_min_version?: string } };
	}
	const manifestFor = (browser: string) => (config.manifest as (env: { browser: string }) => permissionsManifest)({ browser });

	test('gives the Firefox build no header rules or cookie access, only scripting and optional site access for the relay', () => {
		const manifest = manifestFor('firefox');
		expect(manifest.permissions).not.toContain('declarativeNetRequestWithHostAccess');
		expect(manifest.permissions).not.toContain('cookies');
		expect(manifest.permissions).toContain('scripting');
		expect(manifest.optional_host_permissions).toEqual(['<all_urls>']);
		expect(manifest.optional_permissions).toBeUndefined();
		expect(manifest.host_permissions).not.toContain('<all_urls>');
	});

	test('needs a Firefox that reads optional_host_permissions, which arrived in 128', () => {
		expect(manifestFor('firefox').browser_specific_settings?.gecko?.strict_min_version).toBe('128.0');
	});

	test.each(['chrome', 'edge'])('asks %s for every site only as an optional permission', browser => {
		const manifest = manifestFor(browser);
		expect(manifest.permissions).toEqual(expect.arrayContaining(['declarativeNetRequestWithHostAccess', 'scripting', 'cookies']));
		expect(manifest.optional_host_permissions).toEqual(['<all_urls>']);
		expect(manifest.optional_permissions).toEqual(['webNavigation']);
		expect(manifest.host_permissions).not.toContain('<all_urls>');
		expect(manifest.permissions).not.toContain('webNavigation');
	});
});
