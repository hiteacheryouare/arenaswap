import { parseOddsMarkets } from '../src/oddsMarkets';
import { parseScoreboardEvents } from '../src/scoreboardEvent';
import samples from './fixtures/oddsMarkets.json';
import scoreboardEvent from './fixtures/oddsScoreboardEvent.json';

type Sample = (typeof samples)[number];
const sample = (event: string): Sample['odds'] => samples.find(entry => entry.event === event)!.odds;

describe('odds markets', () => {
	test('reads each side of a football line', () => {
		expect(parseOddsMarkets(sample('HOU @ PIT'))).toEqual({
			away: { spread: { line: '-2.5', price: '-103' }, moneyline: '-130' },
			home: { spread: { line: '+2.5', price: '-116' }, moneyline: '+110' },
			over: { line: '36.5', price: '-111' },
			under: { line: '36.5', price: '-108' },
		});
	});

	test('keeps the soccer draw price', () => {
		const markets = parseOddsMarkets(sample('FEY @ VFK'));
		expect(markets.draw).toBe('+295');
		expect(markets.home).toEqual({ spread: { line: '-0.5', price: '+130' }, moneyline: '+145' });
		expect(markets.over).toEqual({ line: '3.5', price: '-110' });
	});

	test('uses the current line, not the opener', () => {
		expect(parseOddsMarkets(sample('WPG @ ANA')).over).toEqual({ line: '6.5', price: '-130' });
	});

	test('drops blank quotes and keeps half a market', () => {
		expect(parseOddsMarkets({
			moneyline: { home: { close: { odds: ' ' } }, away: { close: { odds: '+150' } } },
			total: { over: { close: { line: 'o', odds: '-110' } } },
		})).toEqual({
			away: { moneyline: '+150' },
			over: { price: '-110' },
		});
	});

	test('reads quotes that arrive as numbers', () => {
		expect(parseOddsMarkets({
			moneyline: { home: { close: { odds: 110 } }, away: { close: { odds: -130 } } },
			pointSpread: { away: { close: { line: '-2.5', odds: -103 } } },
		})).toEqual({
			away: { spread: { line: '-2.5', price: '-103' }, moneyline: '-130' },
			home: { moneyline: '+110' },
		});
	});

	test('returns nothing when the feed sends only the summary line', () => {
		expect(parseOddsMarkets({ details: 'KC -3.5', overUnder: 47.5 })).toEqual({});
	});

	test('a malformed market costs only that market', () => {
		const event = structuredClone(scoreboardEvent);
		event.competitions[0]!.odds[0]!.total = { over: { close: { line: ['36.5'] } } } as never;
		const [game] = parseScoreboardEvents({ events: [event] }, 'nfl');
		expect(game?.odds?.away?.moneyline).toBe('-130');
		expect(game?.odds?.over).toBeUndefined();
		expect(game?.odds?.details).toBe('HOU -2.5');
	});
});
