import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../..');
const fixesFile = path.join(here, 'collegeSchoolFixes.json');
const outFile = path.join(repo, 'packages/core/src/collegeSchools.json');

const sourceBase = 'https://site.api.espn.com/apis/site/v2/sports';
const sharedLeagues = ['basketball/mens-college-basketball', 'basketball/womens-college-basketball', 'football/college-football', 'hockey/mens-college-hockey'];
const ownIdLeagues = { cbase: 'baseball/college-baseball', csoft: 'baseball/college-softball' };
const notSchools = new Set(['TBD', 'Team USA']);

const fetchTeams = async (sportPath) => {
	const res = await fetch(`${sourceBase}/${sportPath}/teams?limit=1000`);
	if (!res.ok) throw new Error(`${sportPath}: HTTP ${res.status}`);
	const body = await res.json();
	return (body.sports?.[0]?.leagues?.[0]?.teams ?? []).map(entry => entry.team).filter(team => team?.id && !notSchools.has(team.displayName));
};

const plain = (text) => (text ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

const lookups = [team => team.slug, team => plain(team.displayName), team => plain(team.location)];

const buildIndex = (leagues) => lookups.map(keyOf => {
	const index = new Map();
	for (const teams of leagues) {
		const fromThisLeague = new Map();
		for (const team of teams) {
			const key = keyOf(team);
			if (!key || index.has(key)) continue;
			fromThisLeague.set(key, fromThisLeague.has(key) && fromThisLeague.get(key) !== team.id ? null : team.id);
		}
		for (const [key, id] of fromThisLeague) index.set(key, id);
	}
	return index;
});

const sharedIdOf = (indexes, team) => {
	for (const [step, index] of indexes.entries()) {
		const id = index.get(lookups[step](team));
		if (id) return id;
	}
	return undefined;
};

const numeric = (a, b) => Number(a) - Number(b);

const sharedTeams = await Promise.all(sharedLeagues.map(fetchTeams));
const indexes = buildIndex(sharedTeams);
const fixes = JSON.parse(readFileSync(fixesFile, 'utf8'));
const schools = {};

for (const [league, sportPath] of Object.entries(ownIdLeagues)) {
	const map = new Map();
	const unmatched = [];
	for (const team of await fetchTeams(sportPath)) {
		const id = sharedIdOf(indexes, team);
		if (id) map.set(team.id, id);
		else unmatched.push(`${team.id} ${team.displayName}`);
	}
	for (const [sharedId, fix] of Object.entries(fixes)) {
		for (const ownId of [fix[league] ?? []].flat()) map.set(ownId, sharedId);
	}
	schools[league] = Object.fromEntries([...map].sort(([a], [b]) => numeric(a, b)));
	console.log(`${league}: ${map.size} schools mapped, ${unmatched.length} left on their own ids`);
	if (process.argv.includes('--verbose')) console.log(unmatched.map(line => `  ${line}`).join('\n'));
}

writeFileSync(outFile, `${JSON.stringify(schools, null, '\t').replace(/\n/g, '\r\n')}\r\n`);
console.log(`Wrote ${path.relative(repo, outFile)}`);
