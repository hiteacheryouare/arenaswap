import {
	buildLiveGameSnapshots,
	createTeamColorShadePalette,
	createTeamConfettiPalette,
	findFavoriteTeamScoreConfettiBursts,
} from '../entrypoints/popup/scoreConfettiHelpers';
import { createFavoriteTeamKey } from '@arenaswap/core/constants';
import type { Game } from '@arenaswap/core/types';

const makeLiveGame = (overrides: Partial<Game> = {}): Game => ({
	id: overrides.id ?? 'g1',
	league: overrides.league ?? 'nba',
	sportType: overrides.sportType ?? 'basketball',
	homeTeam: {
		id: 'home-1',
		name: 'Home',
		abbreviation: 'HOM',
		score: 10,
		color: '#112233',
		...overrides.homeTeam,
	},
	awayTeam: {
		id: 'away-1',
		name: 'Away',
		abbreviation: 'AWY',
		score: 8,
		color: '#aabbcc',
		...overrides.awayTeam,
	},
	period: 1,
	clockSeconds: 600,
	status: 'in',
	...overrides,
});

const numeric = (hex: string): number => parseInt(hex.slice(1), 16);

describe('createTeamColorShadePalette', () => {
	test('returns five unique normalized shades for a six-digit hex color, or fewer when clipped', () => {
		const palette = createTeamColorShadePalette('#f75c03');
		expect(palette).toHaveLength(5);
		expect(new Set(palette).size).toBe(5);
		palette.forEach(color => expect(color).toMatch(/^#[0-9A-F]{6}$/));

		const clipped = createTeamColorShadePalette('#fafafa');
		expect(clipped.length).toBeLessThanOrEqual(5);
		expect(new Set(clipped).size).toBe(clipped.length);
	});

	test('reads every input form on its mid-shade, and falls back to the default gray for the rest', () => {
		expect(createTeamColorShadePalette('#abc')[2]).toBe('#AABBCC');
		expect(createTeamColorShadePalette('not-a-color')[2]).toBe('#DEE2E6');
		expect(() => createTeamColorShadePalette(undefined)).not.toThrow();
		expect(createTeamColorShadePalette(undefined)[2]).toBe('#DEE2E6');
		expect(createTeamColorShadePalette('#abcd')[2]).toBe('#DEE2E6');
		expect(createTeamColorShadePalette('  #aBcDeF  ')[2]).toBe('#ABCDEF');
		expect(createTeamColorShadePalette('#0f1a2b')[2]).toBe('#0F1A2B');
	});

	test('produces shades darker-to-lighter across the offsets', () => {
		const palette = createTeamColorShadePalette('#808080');
		const ascending = palette.every((c, i) => i === 0 || numeric(c) >= numeric(palette[i - 1]!));
		expect(ascending).toBe(true);
	});
});

describe('buildLiveGameSnapshots', () => {
	test('includes only in-progress games, with their scores and league', () => {
		const live = makeLiveGame({ id: 'live-1' });
		const pre = makeLiveGame({ id: 'pre-1', status: 'pre' });
		const post = makeLiveGame({ id: 'post-1', status: 'post' });

		const snapshots = buildLiveGameSnapshots([live, pre, post]);

		expect([...snapshots.keys()]).toEqual(['live-1']);
		expect(snapshots.get('live-1')).toMatchObject({
			homeScore: 10,
			awayScore: 8,
			league: 'nba',
		});
		expect(buildLiveGameSnapshots([makeLiveGame({ status: 'post' })]).size).toBe(0);

		const mixed = buildLiveGameSnapshots([
			makeLiveGame({ id: 'live-1' }),
			makeLiveGame({ id: 'live-2', league: 'nfl', sportType: 'football' }),
			makeLiveGame({ id: 'pre-1', status: 'pre' }),
		]);
		expect([...mixed.keys()].toSorted()).toEqual(['live-1', 'live-2']);
	});

	test('carries period, team ids and the celebration colors, dropping a near-black one only when something brighter exists', () => {
		const snapshots = buildLiveGameSnapshots([makeLiveGame({ id: 'g1', period: 4 })]);
		expect(snapshots.get('g1')).toMatchObject({
			league: 'nba',
			period: 4,
			homeTeamId: 'home-1',
			awayTeamId: 'away-1',
			homeScore: 10,
			awayScore: 8,
			homeColors: ['#112233'],
			awayColors: ['#AABBCC'],
		});

		const colorsOf = (color?: string, alternateColor?: string) => buildLiveGameSnapshots([
			makeLiveGame({
				id: 'g1',
				homeTeam: { id: 'home-1', name: 'Home', abbreviation: 'HOM', score: 1, color, alternateColor },
			}),
		]).get('g1')?.homeColors;
		expect(colorsOf('#006bb6', '#ED174C')).toEqual(['#006BB6', '#ED174C']);
		expect(colorsOf('#000000', '#FDB71A')).toEqual(['#FDB71A']);
		expect(colorsOf('#000000', '#000')).toEqual(['#000000']);
		expect(colorsOf()).toEqual([]);
	});
});

describe('findFavoriteTeamScoreConfettiBursts', () => {
	const favoriteHomeKey = createFavoriteTeamKey('nba', 'home-1');
	const favoriteAwayKey = createFavoriteTeamKey('nba', 'away-1');

	const homeScores = (to: number, overrides: Partial<Game> = {}) => makeLiveGame({
		id: 'g1',
		homeTeam: { id: 'home-1', name: 'Home', abbreviation: 'HOM', score: to, color: '#112233' },
		...overrides,
	});

	const ordinaryBurst = () => findFavoriteTeamScoreConfettiBursts(
		buildLiveGameSnapshots([makeLiveGame({ id: 'g1' })]),
		buildLiveGameSnapshots([homeScores(12)]),
		new Set([favoriteHomeKey]),
	)[0]!;

	test('bursts for a favorite who scores', () => {
		const bursts = findFavoriteTeamScoreConfettiBursts(
			buildLiveGameSnapshots([makeLiveGame({ id: 'g1' })]),
			buildLiveGameSnapshots([homeScores(12)]),
			new Set([favoriteHomeKey]),
		);

		expect(bursts).toHaveLength(1);
		expect(bursts[0]).toMatchObject({ gameId: 'g1', side: 'home' });
		expect(bursts[0]!.colors.length).toBeGreaterThan(0);
	});

	test('a go-ahead score makes a bigger burst than an ordinary one', () => {
		const behind = (home: number) => makeLiveGame({
			id: 'g1',
			homeTeam: { id: 'home-1', name: 'Home', abbreviation: 'HOM', score: home, color: '#112233' },
			awayTeam: { id: 'away-1', name: 'Away', abbreviation: 'AWY', score: 10, color: '#aabbcc' },
		});
		const burst = findFavoriteTeamScoreConfettiBursts(
			buildLiveGameSnapshots([behind(8)]),
			buildLiveGameSnapshots([behind(11)]),
			new Set([favoriteHomeKey]),
		)[0]!;
		const ordinary = ordinaryBurst();

		expect(burst.particleCount).toBeGreaterThan(ordinary.particleCount);
		expect(burst.spread).toBeGreaterThan(ordinary.spread);
	});

	test('overtime doubles the ordinary burst, NHL period 4 included', () => {
		const ordinary = ordinaryBurst();
		const overtime = findFavoriteTeamScoreConfettiBursts(
			buildLiveGameSnapshots([makeLiveGame({ id: 'g1', period: 5 })]),
			buildLiveGameSnapshots([homeScores(12, { period: 5 })]),
			new Set([favoriteHomeKey]),
		)[0]!;
		expect(overtime.particleCount).toBe(2 * ordinary.particleCount);

		const nhlGame = (homeScore: number): Game => makeLiveGame({
			id: 'nhl-1',
			league: 'nhl',
			sportType: 'hockey',
			period: 4,
			homeTeam: { id: 'home-1', name: 'Home', abbreviation: 'HOM', score: homeScore, color: '#112233' },
		});
		const nhl = findFavoriteTeamScoreConfettiBursts(
			buildLiveGameSnapshots([nhlGame(2)]),
			buildLiveGameSnapshots([nhlGame(3)]),
			new Set([createFavoriteTeamKey('nhl', 'home-1')]),
		)[0]!;
		expect(nhl.particleCount).toBe(2 * ordinary.particleCount);
	});

	test('names the game and the away side, in the away team\'s colors, mixing both of its colors', () => {
		const previous = buildLiveGameSnapshots([makeLiveGame({ id: 'g1' })]);
		const awayScores = (colors: { color: string; alternateColor?: string }) => buildLiveGameSnapshots([
			makeLiveGame({
				id: 'g1',
				awayTeam: { id: 'away-1', name: 'Away', abbreviation: 'AWY', score: 14, ...colors },
			}),
		]);

		const bursts = findFavoriteTeamScoreConfettiBursts(previous, awayScores({ color: '#FF0000' }), new Set([favoriteAwayKey]));
		expect(bursts).toHaveLength(1);
		expect(bursts[0]).toMatchObject({ gameId: 'g1', side: 'away' });
		expect(bursts[0]!.colors).toEqual(createTeamColorShadePalette('#FF0000'));

		const mixed = findFavoriteTeamScoreConfettiBursts(previous, awayScores({ color: '#FF0000', alternateColor: '#0000FF' }), new Set([favoriteAwayKey]))[0]!;
		expect(mixed.colors).toEqual([...createTeamColorShadePalette('#FF0000'), ...createTeamColorShadePalette('#0000FF')]);
	});

	test('bursts for both favorites in one game, and across unrelated games on the same poll', () => {
		const previous = buildLiveGameSnapshots([makeLiveGame({ id: 'g1' })]);
		const next = buildLiveGameSnapshots([
			homeScores(12, {
				awayTeam: { id: 'away-1', name: 'Away', abbreviation: 'AWY', score: 10, color: '#aabbcc' },
			}),
		]);
		expect(findFavoriteTeamScoreConfettiBursts(previous, next, new Set([favoriteHomeKey, favoriteAwayKey]))).toHaveLength(2);

		const manyPrevious = buildLiveGameSnapshots([makeLiveGame({ id: 'g1' }), makeLiveGame({ id: 'g2' })]);
		const manyNext = buildLiveGameSnapshots([
			homeScores(14),
			makeLiveGame({
				id: 'g2',
				homeTeam: { id: 'home-1', name: 'Home', abbreviation: 'HOM', score: 11, color: '#112233' },
			}),
		]);
		expect(findFavoriteTeamScoreConfettiBursts(manyPrevious, manyNext, new Set([favoriteHomeKey]))).toHaveLength(2);
	});

	test('stays quiet with no favorite in the matchup, no previous snapshot, nothing scored, an opponent scoring, a downward correction or a vanished game', () => {
		const previous = buildLiveGameSnapshots([makeLiveGame({ id: 'g1' })]);
		const homeUp = buildLiveGameSnapshots([homeScores(12)]);
		expect(findFavoriteTeamScoreConfettiBursts(previous, homeUp, new Set([createFavoriteTeamKey('nba', 'someone-else')]))).toEqual([]);
		expect(findFavoriteTeamScoreConfettiBursts(new Map(), buildLiveGameSnapshots([makeLiveGame({ id: 'new-game' })]), new Set([favoriteHomeKey]))).toEqual([]);
		expect(findFavoriteTeamScoreConfettiBursts(previous, buildLiveGameSnapshots([makeLiveGame({ id: 'g1' })]), new Set([favoriteHomeKey, favoriteAwayKey]))).toEqual([]);
		const awayUp = buildLiveGameSnapshots([
			makeLiveGame({ id: 'g1', awayTeam: { id: 'away-1', name: 'Away', abbreviation: 'AWY', score: 14, color: '#aabbcc' } }),
		]);
		expect(findFavoriteTeamScoreConfettiBursts(previous, awayUp, new Set([favoriteHomeKey]))).toEqual([]);
		expect(findFavoriteTeamScoreConfettiBursts(previous, buildLiveGameSnapshots([homeScores(8)]), new Set([favoriteHomeKey]))).toEqual([]);

		const twoGames = buildLiveGameSnapshots([makeLiveGame({ id: 'g1' }), makeLiveGame({ id: 'g2', league: 'nfl', sportType: 'football' })]);
		expect(findFavoriteTeamScoreConfettiBursts(twoGames, buildLiveGameSnapshots([makeLiveGame({ id: 'g1' })]), new Set([favoriteHomeKey]))).toEqual([]);
	});
});

describe('createTeamConfettiPalette', () => {
	test('falls back to the default gray for a team with no colors, and never repeats a shade two colors share', () => {
		expect(createTeamConfettiPalette([])).toEqual(createTeamColorShadePalette(undefined));
		const palette = createTeamConfettiPalette(['#FFFFFF', '#F0F0F0']);
		expect(new Set(palette).size).toBe(palette.length);
	});
});
