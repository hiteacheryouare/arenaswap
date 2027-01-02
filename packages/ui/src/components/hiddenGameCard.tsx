import { isHomeFirst, isTeamListed } from '@arenaswap/core/constants';
import type { GameCardDisplayProps } from './gameCardTypes';
import GameMorph from './gameMorph';
import { buildCardShellProps, buildGameCardSurface, CardDetailsButton, CardStatusRow, ConferenceMark, DvrLabel, GameMeta, SeasonLabel, TeamColumn } from './gameCardShared';
import { useT } from './i18nContext';
import PowerScoreRow from './powerScoreRow';
import useSwitchCrest from './useSwitchCrest';

const hiddenGameCard = ({ game, favoriteTeamIds, onToggleFavoriteTeam, onOpenGameDetail, leagueSlot, interactive = true }: GameCardDisplayProps) => {
	const t = useT();
	useSwitchCrest(game?.awayTeam ?? {}, game?.homeTeam ?? {});
	if (!game) return null;

	const surface = buildGameCardSurface(game, false);
	const isLive = game.status === 'in';
	const homeFirst = isHomeFirst(game);
	const morphGameId = interactive ? game.id : undefined;
	const column = (side: 'away' | 'home') => {
		const team = side === 'away' ? game.awayTeam : game.homeTeam;
		return <TeamColumn leagueId={game.league} seeded={game.collegeSeeded} team={team} isFavorited={isTeamListed(favoriteTeamIds, game.league, team.id)} onToggleFavoriteTeam={onToggleFavoriteTeam} side={side} surface={side === 'away' ? surface.awayColor : surface.homeColor} interactive={interactive} morphGameId={morphGameId} />;
	};

	return (
		<GameMorph gameId={morphGameId} part='surface'>
			<div
				className={`game-card${interactive ? ' game-card-clickable' : ' game-card-lift'} is-team-colored`}
				style={surface.style}
				{...buildCardShellProps(game, t, onOpenGameDetail, interactive)}
			>
				{interactive && <CardDetailsButton game={game} onOpenGameDetail={onOpenGameDetail} />}
				{(leagueSlot || game.postseasonLabel || game.isPreseason || game.conference || isLive) && (
					<CardStatusRow league={leagueSlot} conference={<ConferenceMark game={game} />} status={isLive ? <DvrLabel /> : undefined}>
						<SeasonLabel game={game} />
					</CardStatusRow>
				)}

				<div className='d-flex align-items-center justify-content-center game-card-matchup'>
					{column(homeFirst ? 'home' : 'away')}
					<div className='d-flex flex-column align-items-center game-card-center'>
						<span className='pre-game-vs'>{t('gameCard.vs')}</span>
						<span className='text-center text-nowrap pre-game-start-time'>{t(isLive ? 'gameCard.live' : 'gameCard.final')}</span>
					</div>
					{column(homeFirst ? 'away' : 'home')}
				</div>

				<GameMeta game={game} hideBroadcasts dark interactive={interactive} />
				<div className='game-card-footer'>
					{game.wholeGameScore !== undefined && <PowerScoreRow total={game.wholeGameScore} />}
				</div>
			</div>
		</GameMorph>
	);
};

export default hiddenGameCard;
