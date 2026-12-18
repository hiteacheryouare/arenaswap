import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { motionDuration, motionEase, motionLoop } from '../src/motion';

const scss = readFileSync(join(__dirname, '..', 'src', '_motion.scss'), 'utf8');
const scssMilliseconds = Object.fromEntries(
	Array.from(scss.matchAll(/\$motion-([a-z]+):\s+(\d+)ms;/g), ([, name, ms]) => [name, Number(ms)]),
);

describe('motion scale', () => {
	it('keeps TypeScript and SCSS on the same durations, loops and easing curve', () => {
		for (const [name, ms] of Object.entries({ ...motionDuration, ...motionLoop })) {
			expect({ name, ms: scssMilliseconds[name] }).toEqual({ name, ms });
		}
		expect({ easing: /\$motion-ease:\s+([^;]+);/.exec(scss)![1] }).toEqual({ easing: motionEase });
	});
});
