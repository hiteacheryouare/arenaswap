import * as indexExports from '../src/index';

describe('index barrel exports', () => {
	test('leaves the demo payloads to their own subpaths', () => {
		expect(indexExports).not.toHaveProperty('mockBoxScorePayloads');
		expect(indexExports).not.toHaveProperty('mockStandingsPayloads');
		expect(indexExports).not.toHaveProperty('mockMatchupPayloads');
	});
});
