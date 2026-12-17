import { buildCardShellProps, buildGameCardSurface, formatClock, formatGameClock, oddsSummary, powerScoreColor } from '../src/components/gameCardShared';
import { scoreMaxTotal } from '@arenaswap/core/constants';
import type { Game, LeagueId } from '@arenaswap/core/types';

const makeGame = (league: LeagueId, overrides: Partial<Game> = {}): Game => ({
	id: 'g1',
	league,
	sportType: 'basketball',
	status: 'in',
	period: 1,
	clockSeconds: 0,
	homeTeam: { id: 'h', name: 'Home', abbreviation: 'HOM', score: 0 },
	awayTeam: { id: 'a', name: 'Away', abbreviation: 'AWY', score: 0 },
	...overrides,
});

describe('the soccer clock', () => {
	test('reads like a broadcast: elapsed minutes rounded down, stoppage time as added minutes', () => {
		const soccer = (clockSeconds: number, clockStoppageMinutes?: number) => formatGameClock(makeGame('epl', { sportType: 'soccer', clockSeconds, clockStoppageMinutes }));
		expect(soccer(2_700)).toBe("45'");
		expect(soccer(2_880)).toBe("48'");
		expect(soccer(5_700)).toBe("95'");
		expect(soccer(2_699)).toBe("44'");
		expect(soccer(2_820, 2)).toBe("45+2'");
		expect(soccer(5_640, 4)).toBe("90+4'");
	});
});

describe('the clock of a clock sport', () => {
	test('reads mm:ss, with tenths under a minute', () => {
		expect(formatClock(402)).toBe('6:42');
		expect(formatClock(65)).toBe('1:05');
		expect(formatClock(0)).toBe('0:00');
		expect(formatGameClock(makeGame('nba', { clockSeconds: 402 }))).toBe('6:42');
		expect(formatGameClock(makeGame('nba', { clockSeconds: 45, clockTenths: 453 }))).toBe('45.3');
		expect(formatGameClock(makeGame('nba', { clockSeconds: 1, clockTenths: 8 }))).toBe('0.8');
		expect(formatGameClock(makeGame('nba', { clockSeconds: 0, clockTenths: 0 }))).toBe('0.0');
	});
});

describe('powerScoreColor', () => {
	const channels = (color: string): number[] => {
		const match = /^rgb\((\d{1,3}),(\d{1,3}),(\d{1,3})\)$/.exec(color);
		return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : [];
	};

	test('runs from a cool colour at zero to a warmer one at the ceiling, clamps above it, and never cools on the way up', () => {
		const cold = powerScoreColor(0, scoreMaxTotal);
		const hot = powerScoreColor(scoreMaxTotal, scoreMaxTotal);
		expect(channels(cold)).toHaveLength(3);
		expect(channels(hot)).toHaveLength(3);
		expect(cold).not.toBe(hot);
		expect(powerScoreColor(140, scoreMaxTotal)).toBe(hot);

		const unparseable: number[] = [];
		const cooling: number[] = [];
		let previous = channels(cold);
		for (let score = 0; score <= scoreMaxTotal; score++) {
			const current = channels(powerScoreColor(score, scoreMaxTotal));
			if (current.length !== 3) unparseable.push(score);
			else if (current[0]! < previous[0]! || current[2]! > previous[2]!) cooling.push(score);
			if (current.length === 3) previous = current;
		}
		expect(unparseable).toEqual([]);
		expect(cooling).toEqual([]);
	});
});

describe('oddsSummary', () => {
	const withOdds = (odds: Game['odds'], locale?: string) => oddsSummary(makeGame('nfl', { sportType: 'football', odds }), locale);

	test('prints the spread and the total, whichever half was sent, a whole total without a decimal', () => {
		expect(withOdds({ details: 'PHI -3.5', overUnder: 47.5 })).toBe('PHI -3.5 • O/U 47.5');
		expect(withOdds({ details: 'PHI -3.5' })).toBe('PHI -3.5');
		expect(withOdds({ overUnder: 47.5 })).toBe('O/U 47.5');
		expect(withOdds({ overUnder: 44 })).toBe('O/U 44');
		expect(withOdds({ overUnder: 44.5 })).toBe('O/U 44.5');
	});

	test('writes the spread and the total with the display language\'s decimal separator', () => {
		expect(withOdds({ details: 'PHI -3.5', overUnder: 224.5 }, 'de')).toBe('PHI -3,5 • O/U 224,5');
		expect(withOdds({ details: 'PHI -150', overUnder: 224.5 }, 'fr')).toBe('PHI -150 • O/U 224,5');
		expect(withOdds({ overUnder: 224.5 }, 'pt-BR')).toBe('O/U 224,5');
		expect(withOdds({ overUnder: 224.5 }, 'en')).toBe('O/U 224.5');
		expect(withOdds({ overUnder: 224 }, 'de')).toBe('O/U 224');
	});

	// Quirk: A pick'em really does arrive as zero.
	test('says nothing when there is nothing to say, but keeps a total of zero', () => {
		expect(withOdds(undefined)).toBeNull();
		expect(withOdds({})).toBeNull();
		expect(withOdds({ provider: { name: 'ESPN BET' } })).toBeNull();
		expect(withOdds({ overUnder: 0 })).toBe('O/U 0');
	});
});

const style = (game: Game) => buildGameCardSurface(game).style as Record<string, string>;

const team = (abbreviation: string, color: string, alternateColor?: string) => (
	{ id: abbreviation, name: abbreviation, abbreviation, score: 0, color, alternateColor }
);

describe('buildGameCardSurface', () => {
	test('paints the sides from the team colours, and from a neutral that is not a team default when none is published', () => {
		const surface = buildGameCardSurface(makeGame('nba', { awayTeam: team('AWY', '#FF0000'), homeTeam: team('HOM', '#00FF00') }));
		expect([surface.awayColor, surface.homeColor]).toEqual(['#FF0000', '#00FF00']);
		const { backgroundImage } = surface.style;
		expect(backgroundImage!.indexOf('#FF0000')).toBeGreaterThanOrEqual(0);
		expect(backgroundImage!.indexOf('#FF0000')).toBeLessThan(backgroundImage!.indexOf('#00FF00'));

		const plain = buildGameCardSurface(makeGame('nba'));
		expect(plain.awayColor).toBe(plain.homeColor);
		expect(['#60a5fa', '#f87171']).not.toContain(plain.awayColor);
		expect(style(makeGame('nba'))['--matchup-ink-left']).toBe('#ffffff');
	});

	test('keeps the two sides distinguishable when both clubs publish the same navy', () => {
		const derby = makeGame('mlb', { sportType: 'baseball', awayTeam: team('NYY', '#0C2340', '#FFFFFF'), homeTeam: team('DET', '#0C2340', '#FA4616') });
		const surface = buildGameCardSurface(derby);
		expect(surface.awayColor).not.toBe(surface.homeColor);
	});

	test('writes in near-black on a light team and in white on a dark one', () => {
		const inks = style(makeGame('nhl', { awayTeam: team('BUF', '#FDB71A'), homeTeam: team('PHI', '#0C2340') }));
		expect(inks['--matchup-ink-left']).toBe('#111827');
		expect(inks['--matchup-ink-right']).toBe('#ffffff');
		expect(inks['--matchup-shadow-left']).toBe('none');
		expect(inks['--matchup-shadow-right']).not.toBe('none');
	});

	test('puts the home side on the left for soccer and the away side everywhere else', () => {
		const teams = { awayTeam: team('AWY', '#FF0000'), homeTeam: team('HOM', '#00FF00') };
		const soccer = buildGameCardSurface(makeGame('epl', { sportType: 'soccer', ...teams }));
		expect([soccer.leftColor, soccer.rightColor]).toEqual(['#00FF00', '#FF0000']);
		expect(soccer.style.backgroundImage).toContain('linear-gradient(to right, #00FF00 0%');
		const hockey = buildGameCardSurface(makeGame('nhl', { sportType: 'hockey', ...teams }));
		expect([hockey.leftColor, hockey.rightColor]).toEqual(['#FF0000', '#00FF00']);
		const olympic = buildGameCardSurface(makeGame('olymih', { sportType: 'hockey', ...teams }));
		expect(olympic.leftColor).toBe('#00FF00');
	});

	test('names the card in the order its sides are drawn, so a screen reader hears soccer home first', () => {
		const t = (key: string) => (key === 'gameCard.vs' ? 'vs' : key);
		const label = (game: Game) => buildCardShellProps(game, t, () => {}, true)['aria-label'];
		expect(label(makeGame('epl', { sportType: 'soccer' }))).toBe('HOM vs AWY');
		expect(label(makeGame('olymih', { sportType: 'hockey' }))).toBe('HOM vs AWY');
		expect(label(makeGame('nba'))).toBe('AWY vs HOM');
	});

	test('hands a delay through to the card surface', () => {
		const game = makeGame('mlb', { awayTeam: team('AWY', '#FFB612'), homeTeam: team('HOM', '#003278') });
		expect(style(game)['--matchup-ink-left']).toBe('#111827');
		const delayed = buildGameCardSurface(game, true).style as Record<string, string>;
		expect(delayed.backgroundImage).not.toBe(buildGameCardSurface(game).style.backgroundImage);
		expect([delayed['--matchup-ink-left'], delayed['--matchup-ink-right'], delayed['--matchup-ink-center']]).toEqual(['#ffffff', '#ffffff', '#ffffff']);
	});
});
