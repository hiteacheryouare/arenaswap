import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const localesDir = join(__dirname, '../locales');

interface PluralStrings { 1: string; n: string }

interface StaleStrings {
	staleMinutes: PluralStrings;
	staleHours: PluralStrings;
}

const gameCardStrings = (file: string) => (
	JSON.parse(readFileSync(join(localesDir, file), 'utf8')) as { gameCard: StaleStrings }
).gameCard;

describe('the stale league note', () => {
	test('every locale writes both plural forms for minutes and for hours', () => {
		const broken: Record<string, string[]> = {};
		for (const file of readdirSync(localesDir).filter(name => name.endsWith('.json'))) {
			const { staleMinutes, staleHours } = gameCardStrings(file);
			const problems: string[] = [];
			for (const [label, forms] of [['minutes', staleMinutes], ['hours', staleHours]] as const) {
				if (!forms['1'].includes('1')) problems.push(`${label} singular lacks 1`);
				if (!forms.n.includes('$1')) problems.push(`${label} plural lacks $1`);
				if (forms['1'] === forms.n) problems.push(`${label} forms are identical`);
			}
			if (staleHours.n === staleMinutes.n) problems.push('hours equal minutes');
			if (problems.length) broken[file] = problems;
		}

		expect(broken).toEqual({});
	});
});
