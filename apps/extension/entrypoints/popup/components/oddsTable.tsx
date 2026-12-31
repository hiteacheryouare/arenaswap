import { i18n } from '#i18n';
import type { Game, GameOdds, GameOddsQuote } from '@arenaswap/core/types';
import { isHomeFirst } from '@arenaswap/core/constants';
import { OddsProvider, teamsInOrder } from '@arenaswap/ui/src/components/gameCardShared';
import { useDisplayLocale } from '@arenaswap/ui/src/components/i18nContext';
import OnColorCrest from '@arenaswap/ui/src/components/onColorCrest';
import TeamIdentity from './teamIdentity';

interface oddsTableProps {
	game: Game;
	odds: GameOdds;
	dark: boolean;
}

const darkTableSurface = '#0d1117';

const formatLine = (line: string, locale: string | undefined, signed: boolean): string => {
	const value = Number(line);
	if (!Number.isFinite(value)) return line;
	const decimals = line.split('.')[1]?.length ?? 0;
	return value.toLocaleString(locale, {
		minimumFractionDigits: decimals,
		maximumFractionDigits: decimals,
		signDisplay: signed ? 'exceptZero' : 'auto',
	});
};

const QuoteCell = ({ line, price }: { line?: string; price?: string }) => (
	<td>
		{line && <span className='game-odds-line'>{line}</span>}
		{price && <span className='game-odds-price'>{price}</span>}
		{!line && !price && '–'}
	</td>
);

const OddsTable = ({ game, odds, dark }: oddsTableProps) => {
	const locale = useDisplayLocale();
	const [first, second] = teamsInOrder(game);
	const [firstSide, secondSide] = isHomeFirst(game) ? [odds.home, odds.away] : [odds.away, odds.home];
	const summaryTotal: GameOddsQuote | undefined = odds.overUnder === undefined ? undefined : { line: String(odds.overUnder) };
	const over = odds.over ?? summaryTotal;
	const under = odds.under ?? summaryTotal;
	const totalLine = (total: GameOddsQuote | undefined, key: 'detail.oddsOver' | 'detail.oddsUnder') => (
		total?.line ? i18n.t(key, { line: formatLine(total.line, locale, false) }) : undefined
	);
	const teamRows = [
		{ key: 'first', team: first, side: firstSide, total: over, totalText: totalLine(over, 'detail.oddsOver') },
		{ key: 'second', team: second, side: secondSide, total: under, totalText: totalLine(under, 'detail.oddsUnder') },
	];

	return (
		<section className='game-info-panel game-odds-panel'>
			<div className='game-info-heading'>{i18n.t('detail.oddsHeading')}</div>
			<table className='table table-sm game-odds-table'>
				<thead>
					<tr>
						{/* oxlint-disable-next-line jsx-a11y/control-has-associated-label */}
						<td className='game-odds-team' />
						<th scope='col'>{i18n.t('detail.oddsSpread')}</th>
						<th scope='col'>{i18n.t('detail.oddsTotal')}</th>
						<th scope='col'>{i18n.t('detail.oddsMoneyline')}</th>
					</tr>
				</thead>
				<tbody>
					{teamRows.map(({ key, team, side, total, totalText }) => {
						const spreadLine = side?.spread?.line;
						return (
							<tr key={key}>
								<th scope='row' className='game-odds-team'>
									<TeamIdentity
										abbreviation={team.abbreviation}
										crest={<OnColorCrest team={team} surface={dark ? darkTableSurface : undefined} className='gd-team-id-crest' fallback='blank' loading='lazy' />}
									/>
								</th>
								<QuoteCell line={spreadLine && formatLine(spreadLine, locale, true)} price={side?.spread?.price} />
								<QuoteCell line={totalText} price={total?.price} />
								<QuoteCell price={side?.moneyline} />
							</tr>
						);
					})}
					{odds.draw && (
						<tr>
							<th scope='row' className='game-odds-team'>{i18n.t('detail.oddsDraw')}</th>
							{/* oxlint-disable-next-line jsx-a11y/control-has-associated-label */}
							<td />
							{/* oxlint-disable-next-line jsx-a11y/control-has-associated-label */}
							<td />
							<QuoteCell price={odds.draw} />
						</tr>
					)}
				</tbody>
			</table>
			{odds.provider?.name && (
				<div className='game-odds-credit'>
					<span>{i18n.t('gameCard.oddsProvidedBy')}</span>
					<OddsProvider game={game} dark={dark} />
				</div>
			)}
		</section>
	);
};

export default OddsTable;
