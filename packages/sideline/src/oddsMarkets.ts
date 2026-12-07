import type { GameOdds, GameOddsQuote, GameOddsSide } from '@arenaswap/core';
import type { EspnCompetition } from './espnSchemas';

type EspnOdds = NonNullable<NonNullable<EspnCompetition['odds']>[number]>;
type EspnQuote = { line?: string; odds?: string | number } | undefined;

type OddsMarkets = Pick<GameOdds, 'away' | 'home' | 'over' | 'under' | 'draw'>;

const clean = (value: string | undefined): string | undefined => value?.trim() || undefined;

const americanPrice = (value: string | number | undefined): string | undefined => {
	if (typeof value !== 'number') return clean(value);
	if (!Number.isFinite(value)) return undefined;
	return value > 0 ? `+${value}` : String(value);
};

const quote = (raw: EspnQuote, line: string | undefined): GameOddsQuote | undefined => {
	const price = americanPrice(raw?.odds);
	if (!line && !price) return undefined;
	return { ...(line && { line }), ...(price && { price }) };
};

// Quirk: totals arrive as "o36.5" / "u36.5"; the table prints its own localized over/under mark.
const totalQuote = (raw: EspnQuote): GameOddsQuote | undefined => (
	quote(raw, clean(raw?.line?.replace(/^\s*[ou]\s*/i, '')))
);

const side = (spread: EspnQuote, moneyline: EspnQuote): GameOddsSide | undefined => {
	const parsedSpread = quote(spread, clean(spread?.line));
	const parsedMoneyline = americanPrice(moneyline?.odds);
	if (!parsedSpread && !parsedMoneyline) return undefined;
	return { ...(parsedSpread && { spread: parsedSpread }), ...(parsedMoneyline && { moneyline: parsedMoneyline }) };
};

export const parseOddsMarkets = (raw: EspnOdds): OddsMarkets => {
	const markets: OddsMarkets = {
		away: side(raw.pointSpread?.away?.close, raw.moneyline?.away?.close),
		home: side(raw.pointSpread?.home?.close, raw.moneyline?.home?.close),
		over: totalQuote(raw.total?.over?.close),
		under: totalQuote(raw.total?.under?.close),
		draw: americanPrice(raw.moneyline?.draw?.close?.odds),
	};
	return Object.fromEntries(Object.entries(markets).filter(([, value]) => value !== undefined)) as OddsMarkets;
};

export const hasOddsMarkets = (odds: GameOdds | undefined): boolean => (
	Boolean(odds?.away || odds?.home || odds?.over || odds?.under)
);
