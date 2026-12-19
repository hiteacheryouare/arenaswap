import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { basename } from 'node:path';
import { it } from 'node:test';

const routePages = /^apps\/docs\/src\/pages\//;
const camelCase = /^_?[a-z][a-zA-Z0-9]*\.(?:scss|astro)$/;

it('names every stylesheet and Astro component in camelCase', () => {
	const files = execFileSync('git', ['ls-files', '*.scss', '*.astro'], { encoding: 'utf8' }).split('\n').filter(Boolean);
	const offenders = files.filter((file) => !routePages.test(file) && !camelCase.test(basename(file)));
	assert.deepEqual(offenders, []);
});
