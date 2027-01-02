import { isHomeFirst, isTeamListed } from '@arenaswap/core/constants';
import type { GameCardDisplayProps } from './gameCardTypes';
import GameMorph from './gameMorph';
import { CardStatusRow, ConferenceMark, DvrLabel, GameMeta, SeasonLabel, TeamColumn, CardDetailsButton, buildCardShellProps, buildGameCardSurface, formatStartDateTime, formatStartTime } from './gameCardShared';
import { conditionIcon, formatTemperature } from './weatherUtils';
import { useDisplayLocale, useT } from './i18nContext';
import useSwitchCrest from './useSwitchCrest';
import { planCard } from './cardPlan';

const preGameCard = ({ game, favoriteTeamIds, onToggleFavoriteTeam, onOpenGameDetail, bettingPrefs, weatherPrefs, tabSlot, leagueSlot, dayNamedAbove = false, interactive = true }: GameCardDisplayProps) => {
	const t = useT();
	const locale = useDisplayLocale();
	useSwitchCrest(game?.awayTeam ?? {}, game?.homeTeam ?? {});
	if (!game) return null;

	const awayFavorited = isTeamListed(favoriteTeamIds, game.league, game.awayTeam.id);
	const homeFavorited = isTeamListed(favoriteTeamIds, game.league, game.homeTeam.id);
	const isDelayed = game.delayed === true;
	const shellProps = buildCardShellProps(game, t, onOpenGameDetail, interactive);
	const surface = buildGameCardSurface(game, isDelayed);
	const homeFirst = isHomeFirst(game);
	const plan = planCard(game, { bettingEnabled: bettingPrefs.bettingEnabled, showsWeather: weatherPrefs !== undefined });
	const morphGameId = interactive ? game.id : undefined;

	const awayColumn = <TeamColumn leagueId={game.league} seeded={game.collegeSeeded} team={game.awayTeam} isFavorited={awayFavorited} onToggleFavoriteTeam={onToggleFavoriteTeam} side='away' surface={surface.awayColor} interactive={interactive} morphGameId={morphGameId} starRow={plan.starRow} />;
	const homeColumn = <TeamColumn leagueId={game.league} seeded={game.collegeSeeded} team={game.homeTeam} isFavorited={homeFavorited} onToggleFavoriteTeam={onToggleFavoriteTeam} side='home' surface={surface.homeColor} interactive={interactive} morphGameId={morphGameId} starRow={plan.starRow} />;

	return (
		<GameMorph gameId={morphGameId} part='surface'>
			<div
				className={`game-card${interactive ? ' game-card-clickable' : ' game-card-lift'} is-team-colored${isDelayed ? ' is-delayed' : ''}${plan.isRoomy ? ' is-roomy' : ''}`}
				style={surface.style}
				{...shellProps}
			>
				{interactive && <CardDetailsButton game={game} onOpenGameDetail={onOpenGameDetail} />}
				{(leagueSlot || game.postseasonLabel || game.isPreseason || game.conference || isDelayed || game.dvr) && (
					<CardStatusRow
						league={leagueSlot}
						conference={<ConferenceMark game={game} />}
						status={isDelayed ? (
							<span className='d-flex align-items-center gap-1 fw-bold text-uppercase delay-status-label'>
								<i className='bi bi-pause-fill' />
								{game.delayDescription ?? t('gameCard.delay')}
							</span>
						) : game.dvr ? <DvrLabel /> : undefined}
					>
						<SeasonLabel game={game} />
					</CardStatusRow>
				)}

				<div className='d-flex align-items-center justify-content-center game-card-matchup'>
					{homeFirst ? homeColumn : awayColumn}
					<div className='d-flex flex-column align-items-center game-card-center'>
						<span className='pre-game-vs'>{t('gameCard.vs')}</span>
						{game.startTime && (
							<span className='text-center text-nowrap pre-game-start-time'>
								{dayNamedAbove ? formatStartTime(game.startTime, locale) : formatStartDateTime(game.startTime, locale)}
							</span>
						)}
						{game.weather && weatherPrefs && (
							<div className='pre-game-weather' aria-hidden='true'>
								<i className={`bi ${conditionIcon(game.weather.conditionLabel, game.weather.conditionCode)}`} />
								<span>{formatTemperature(game.weather.temperatureF, weatherPrefs.temperatureUnit)}</span>
							</div>
						)}
					</div>
					{homeFirst ? awayColumn : homeColumn}
				</div>
				<GameMeta game={game} bettingPrefs={bettingPrefs} hideBroadcasts dark interactive={interactive} />
				<div className='game-card-footer'>{tabSlot}</div>
			</div>
		</GameMorph>
	);
};

export default preGameCard;
