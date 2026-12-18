import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { copyrightLine } from '../packages/core/src/copyright.ts';

const root = join(import.meta.dirname, '..');
const licenseFiles = ['LICENSE', 'packages/powerscore/LICENSE'];
const copyrightPattern = /^Copyright \(c\) [^\r\n]*/m;
const checkOnly = process.argv.includes('--check');

const stale = [];

for (const file of licenseFiles) {
	const path = join(root, file);
	const text = await readFile(path, 'utf8');
	if (!copyrightPattern.test(text)) {
		throw new Error(`${file} has no "Copyright (c) …" line to keep in step with packages/core/src/copyright.ts.`);
	}
	const synced = text.replace(copyrightPattern, copyrightLine);
	if (synced === text) continue;
	stale.push(file);
	if (!checkOnly) await writeFile(path, synced);
}

if (checkOnly && stale.length > 0) {
	console.error(`${stale.join(' and ')} ${stale.length === 1 ? 'is' : 'are'} out of step with packages/core/src/copyright.ts. Run \`npm run license:sync\`.`);
	process.exit(1);
}

if (!checkOnly) console.log(stale.length > 0 ? `Synced ${stale.join(' and ')}.` : 'LICENSE files already match.');
