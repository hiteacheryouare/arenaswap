import { BackgroundStateSchema } from '../src/backgroundSchema';

const empty = {
	games: [],
	scores: [],
	leagueLogos: {},
	scoreHistory: {},
	powerScoreHistory: {},
	gameBoosts: {},
	onStandbyStream: false,
	standbyStreamTabId: null,
	slateShedLeagues: [],
	leagueLastGoodAt: {},
	stuckSince: {},
	heldSwitch: null,
	missingTabs: [],
	catchUp: null,
	hiddenResults: { gameIds: [], teamKeys: [] },
};

describe('BackgroundStateSchema', () => {
	it('fills every missing field in, and falls back to an empty state for anything that is not an object', () => {
		expect(BackgroundStateSchema.parse({})).toEqual(empty);
		for (const raw of [undefined, null, 0, '', 'nope', []]) {
			expect(BackgroundStateSchema.parse(raw)).toEqual(empty);
		}
	});

	it('normalizes each field rather than rejecting the whole state', () => {
		expect(BackgroundStateSchema.parse({
			games: 'not an array',
			leagueLogos: 7,
			onStandbyStream: 'true',
			standbyStreamTabId: '4',
			slateShedLeagues: ['nba', 3, 'nfl'],
			heldSwitch: { gameId: 'g1', sport: 'soccer' },
			catchUp: { gameId: 'g1', from: { home: 1, away: 0 }, to: { home: 2, away: 0 }, plays: [{ teamId: 'a', kind: 'dunk' }], more: 0 },
		})).toEqual({ ...empty, slateShedLeagues: ['nba', 'nfl'] });
	});

	it('keeps only stuck games with a real timestamp and a held switch the popup can name', () => {
		expect(BackgroundStateSchema.parse({ stuckSince: { g1: 1_000, g2: 'soon', g3: null } }).stuckSince).toEqual({ g1: 1_000 });
		expect(BackgroundStateSchema.parse({ stuckSince: ['g1'] }).stuckSince).toEqual({});
		expect(BackgroundStateSchema.parse({ heldSwitch: { gameId: 'g1', sport: 'hockey', holdUntil: 5 } }).heldSwitch).toEqual({ gameId: 'g1', sport: 'hockey' });
	});

	it('keeps only tabs it could reopen in the offer of tabs that did not come back', () => {
		expect(BackgroundStateSchema.parse({ missingTabs: [
			{ url: 'https://standby.example/' },
			{ url: 'https://stream.example/a', gameId: 'g1', channelPicks: ['g2', 3] },
			{ url: '', gameId: 'g3' },
			{ gameId: 'g4' },
			'https://stray.example/',
		] }).missingTabs).toEqual([
			{ url: 'https://standby.example/' },
			{ url: 'https://stream.example/a', gameId: 'g1', channelPicks: ['g2'] },
		]);
		expect(BackgroundStateSchema.parse({ missingTabs: 'nope' }).missingTabs).toEqual([]);
	});

	it('keeps the values it is given and drops undeclared keys', () => {
		const games = [{ id: '1' }];
		expect(BackgroundStateSchema.parse({
			games,
			onStandbyStream: true,
			standbyStreamTabId: 12,
			stray: 'dropped',
		})).toEqual({ ...empty, games, onStandbyStream: true, standbyStreamTabId: 12 });
	});

	it('carries a rival beatdown and the score without the favorite boost through to the popup', () => {
		const rivalry = { kind: 'beatdown', side: 'away', before: 65, after: 95 };
		const score = {
			gameId: 'g1',
			total: 95,
			totalWithoutFavorite: 93,
			breakdown: { modeId: 'blowouts', signals: [], boosts: [], reasons: [], frozen: false, scaledSubtotal: 65, signalCeiling: 100, rivalry },
		};
		const [parsed] = BackgroundStateSchema.parse(JSON.parse(JSON.stringify({ scores: [score] }))).scores;
		expect(parsed?.breakdown?.rivalry).toEqual(rivalry);
		expect(parsed?.totalWithoutFavorite).toBe(93);
	});

	it('drops a rivalry it cannot read rather than the whole breakdown', () => {
		const breakdown = { modeId: 'blowouts', signals: [], boosts: [], reasons: [], rivalry: { kind: 'grudge', before: 'a lot' } };
		const [parsed] = BackgroundStateSchema.parse({ scores: [{ gameId: 'g1', total: 50, breakdown }] }).scores;
		expect(parsed?.breakdown?.modeId).toBe('blowouts');
		expect(parsed?.breakdown).not.toHaveProperty('rivalry');
	});
});
