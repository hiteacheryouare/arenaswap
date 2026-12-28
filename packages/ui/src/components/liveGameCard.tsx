import {
	isTeamListed,
	isHomeFirst,
	leagueConfigMap,
	scoreMaxTotal,
	sportTypeConfigMap,
} from '@arenaswap/core/constants';
import BaseDiamond from './baseDiamond';
import BsoIndicator from './bsoIndicator';
import FlipScore from './flipScore';
import GameMorph from './gameMorph';
import InningHalfIcon from './inningHalfIcon';
import type { GameCardDisplayProps } from './gameCardTypes';
import { buildCardShellProps, buildGameCardSurface, CardDetailsButton, CardStatusRow, ConferenceMark, formatBreak, formatGameClock, formatPeriod, GameMeta, SeasonLabel, powerScoreColor, TeamColumn } from './gameCardShared';
import { useT } from './i18nContext';
import useCountTo from './useCountTo';
import { planCard } from './cardPlan';
import { StaleLeagueNote, useStaleMinutes } from './staleLeagueNote';
import useSwitchCrest from './useSwitchCrest';
import { timeoutAllotment } from './timeoutDots';

const liveGameCard = ({ game, excitementResult, favoriteTeamIds, onToggleFavoriteTeam, onOpenGameDetail, bettingPrefs, tabSlot, leagueSlot, tabAssigned = false, interactive = true }: GameCardDisplayProps) => {
	const t = useT();
	useSwitchCrest(game?.awayTeam ?? {}, game?.homeTeam ?? {});
	const shownPowerScore = useCountTo(excitementResult?.total ?? 0);
	const isStale = useStaleMinutes(game?.league, game?.id) !== undefined;
	if (!game) return null;

	const isOt = game.period > (leagueConfigMap[game.league]?.regularPeriods ?? 4);
	const isDelayed = game.delayed === true;
	const totalPowerScore = excitementResult?.total ?? 0;
	const sportTypeConfig = sportTypeConfigMap[game.sportType];
	const isInningSport = leagueConfigMap[game.league]?.periodFormat === 'innings';
	const hasClock = sportTypeConfig.clockBased;
	const awayFavorited = isTeamListed(favoriteTeamIds, game.league, game.awayTeam.id);
	const homeFavorited = isTeamListed(favoriteTeamIds, game.league, game.homeTeam.id);
	const homeFirst = isHomeFirst(game);
	const [leftTeam, rightTeam] = homeFirst ? [game.homeTeam, game.awayTeam] : [game.awayTeam, game.homeTeam];
	const shootout = leftTeam.shootoutScore !== undefined && rightTeam.shootoutScore !== undefined
		? t('gameCard.shootout', { away: leftTeam.shootoutScore, home: rightTeam.shootoutScore })
		: null;
	const downDistanceLine = game.downDistance && game.fieldPosition
		? t('gameCard.downDistanceAt', { downDistance: game.downDistance, fieldPosition: game.fieldPosition })
		: game.downDistance;
	const onBreak = !isInningSport && game.intermission === true;
	const psBarPercent = Math.min((totalPowerScore / scoreMaxTotal) * 100, 100);
	const psColor = powerScoreColor(totalPowerScore, scoreMaxTotal);
	const shellProps = buildCardShellProps(game, t, onOpenGameDetail, interactive);
	const surface = buildGameCardSurface(game, isDelayed);
	const timeoutsMax = timeoutAllotment(game);
	const morphGameId = interactive ? game.id : undefined;
	const plan = planCard(game, { bettingEnabled: bettingPrefs.bettingEnabled, isStale, tabAssigned });
	const [leftSide, rightSide] = homeFirst ? ['home', 'away'] as const : ['away', 'home'] as const;

	const awayColumn = <TeamColumn leagueId={game.league} seeded={game.collegeSeeded} team={game.awayTeam} isFavorited={awayFavorited} onToggleFavoriteTeam={onToggleFavoriteTeam} side='away' surface={surface.awayColor} timeoutsMax={timeoutsMax} interactive={interactive} morphGameId={morphGameId} starRow={plan.starRow} hideTimeouts={!plan.shows('timeouts')} />;
	const homeColumn = <TeamColumn leagueId={game.league} seeded={game.collegeSeeded} team={game.homeTeam} isFavorited={homeFavorited} onToggleFavoriteTeam={onToggleFavoriteTeam} side='home' surface={surface.homeColor} timeoutsMax={timeoutsMax} interactive={interactive} morphGameId={morphGameId} starRow={plan.starRow} hideTimeouts={!plan.shows('timeouts')} />;

	const powerScoreRow = excitementResult && (
		<div className='d-flex align-items-center gap-3 game-card-ps-bar-row'>
			<span className='game-card-ps-label'>{t('gameCard.powerScore')}</span>
			<div className='progress flex-grow-1 game-card-ps-progress'>
				<div
					className='progress-bar'
					role='progressbar'
					aria-label={t('gameCard.powerScore')}
					style={{ width: `${psBarPercent}%`, backgroundColor: psColor }}
					aria-valuenow={totalPowerScore}
					aria-valuemin={0}
					aria-valuemax={scoreMaxTotal}
				/>
			</div>
			<span className='game-card-ps-score'>
				{shownPowerScore} / {scoreMaxTotal}
			</span>
		</div>
	);

	return (
		<GameMorph gameId={morphGameId} part='surface'>
			<div
				className={`game-card${interactive ? ' game-card-clickable' : ' game-card-lift'} is-team-colored${isOt ? ' is-ot' : ''}${isDelayed ? ' is-delayed' : ''}${plan.isRoomy ? ' is-roomy' : ''}`}
				style={surface.style}
				{...shellProps}
			>
				{interactive && <CardDetailsButton game={game} onOpenGameDetail={onOpenGameDetail} />}
				<CardStatusRow
					league={leagueSlot}
					conference={<ConferenceMark game={game} />}
					status={isDelayed ? (
						<span className='d-flex align-items-center gap-1 fw-bold text-uppercase delay-status-label'>
							<i className='bi bi-pause-fill' />
							{game.delayDescription ?? t('gameCard.delay')}
						</span>
					) : (
						<span className='d-flex align-items-center gap-1 fw-bold text-uppercase live-status-label'>
							<span className='live-dot' />
							{t('gameCard.live')}
						</span>
					)}
				>
					<SeasonLabel game={game} />
				</CardStatusRow>

				<div className='d-flex align-items-center justify-content-center game-card-matchup'>
					{homeFirst ? homeColumn : awayColumn}
					<div className='d-flex flex-column align-items-center game-card-center'>
						<div className='game-score-row'>
							<GameMorph gameId={morphGameId} part={`${leftSide}-score`}>
								<FlipScore value={leftTeam.score} className='fw-bold lh-1 game-score-value' />
							</GameMorph>
							{isInningSport
								? <BaseDiamond
										first={game.baseRunners?.first ?? false}
										second={game.baseRunners?.second ?? false}
										third={game.baseRunners?.third ?? false}
									/>
								: <span className='game-score-sep' aria-hidden='true' />
							}
							<GameMorph gameId={morphGameId} part={`${rightSide}-score`}>
								<FlipScore value={rightTeam.score} className='fw-bold lh-1 game-score-value' />
							</GameMorph>
						</div>
						<GameMorph gameId={morphGameId} part='status'>
							<div className='d-flex flex-column align-items-center'>
								{!isInningSport && hasClock && !onBreak && (
									<span className='game-clock'>{formatGameClock(game)}</span>
								)}
								{!shootout && (
									<span className='game-period'>
										{isInningSport && <InningHalfIcon topOfInning={game.topOfInning} />}
										{onBreak ? formatBreak(game, t) : formatPeriod(game, t)}
									</span>
								)}
								{shootout && (
									<span className='game-shootout-score'>{shootout}</span>
								)}
							</div>
						</GameMorph>
						{isInningSport && game.bso && <BsoIndicator {...game.bso} />}
						{game.sportType === 'football' && game.downDistance && (
							<span className='game-period'>{downDistanceLine}</span>
						)}
					</div>
					{homeFirst ? awayColumn : homeColumn}
				</div>

				<GameMeta
					game={game}
					bettingPrefs={bettingPrefs}
					hideVenue={!plan.shows('venue')}
					hideBroadcasts={!plan.shows('networks')}
					hideOdds={!plan.shows('odds')}
					dark
					interactive={interactive}
				/>
				<StaleLeagueNote league={game.league} gameId={game.id} />

				{!plan.isRoomy && powerScoreRow}
				<div className='game-card-footer'>
					{plan.isRoomy && powerScoreRow}
					{tabSlot}
				</div>
			</div>
		</GameMorph>
	);
};

export default liveGameCard;
