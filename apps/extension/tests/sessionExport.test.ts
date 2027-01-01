import { gunzipSync } from 'node:zlib';
import { gzipLine } from '../utils/gzipLine';
import { readRecordedLines } from '../utils/recordingStore';
import { buildSessionFile, withoutPrivateData } from '../utils/sessionExport';

jest.mock('../utils/recordingStore', () => ({ readRecordedLines: jest.fn() }));

const privatePage = 'https://www.example.com/watch/abc?user=ryan';

test('cuts every address to its site, wherever it is kept', () => {
	expect(withoutPrivateData({
		tabMemory: { games: [{ gameId: 'g1', url: privatePage }] },
		dismissals: { [privatePage]: 1 },
		note: `Opened ${privatePage} and file:///Users/someone/game.mp4`,
	})).toEqual({
		tabMemory: { games: [{ gameId: 'g1', url: 'https://www.example.com' }] },
		dismissals: { 'https://www.example.com': 1 },
		note: 'Opened https://www.example.com and file://',
	});
});

test('leaves out the boss button page and private windows altogether', () => {
	expect(withoutPrivateData({
		prefs: { sensitivity: 5, bossDecoyUrl: privatePage },
		profileSetups: { work: { prefs: { bossDecoyUrl: privatePage } } },
		strandedTiles: { tiles: [{ gameId: 'g1', url: privatePage, incognito: true }, { gameId: 'g2', url: privatePage }] },
	})).toEqual({
		prefs: { sensitivity: 5 },
		profileSetups: { work: { prefs: {} } },
		strandedTiles: { tiles: [{ gameId: 'g2', url: 'https://www.example.com' }] },
	});
});

test('the file is the recording followed by the state, and still saves when the worker does not answer', async () => {
	jest.mocked(readRecordedLines).mockResolvedValue([await gzipLine({ t: 'meta', ts: 1 }), await gzipLine({ t: 'games', ts: 2 })]);
	const area = (values: object) => ({ get: async () => values });
	(globalThis as unknown as { browser: unknown }).browser = {
		runtime: { getManifest: () => ({ version: '3.1.0' }), sendMessage: async () => { throw new Error('asleep'); } },
		storage: { sync: area({ prefs: { bossDecoyUrl: privatePage } }), local: area({ tab: privatePage }), session: area({}) },
	};

	const text = gunzipSync(Buffer.from(await (await buildSessionFile()).arrayBuffer())).toString();
	const lines = text.trim().split('\n').map(line => JSON.parse(line));

	expect(lines.map(line => line.t)).toEqual(['meta', 'games', 'state']);
	expect(lines[2]).toMatchObject({ extensionVersion: '3.1.0', state: null, debug: null, storage: { sync: { prefs: {} }, local: { tab: 'https://www.example.com' } } });
	expect(text).not.toContain('ryan');
});
