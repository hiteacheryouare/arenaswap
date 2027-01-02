import { i18n } from '#i18n';
import { isHomeFirst, isTeamListed } from '@arenaswap/core/constants';
import type { Game, LeagueId, Team } from '@arenaswap/core/types';
import { SeasonLabel } from '@arenaswap/ui/src/components/gameCardShared';
import GameMorph from '@arenaswap/ui/src/components/gameMorph';
import HeroBracketButton from '@arenaswap/ui/src/components/heroBracketButton';
import OnColorCrest from '@arenaswap/ui/src/components/onColorCrest';
import SeriesDots from '@arenaswap/ui/src/components/seriesDots';
import StartCountdownDisplay from './startCountdownDisplay';
import type { CSSProperties, ReactNode } from 'react';
import type { SeriesInfo, TeamRecords } from '@arenaswap/ui/src/components/detailSummary';

interface detailPosterHeroProps {
	game: Game;
	seriesInfo: SeriesInfo | null;
	records: TeamRecords;
	statusText: string;
	heroStyle: CSSProperties;
	awayColor: string;
	homeColor: string;
	favoriteTeamIds: ReadonlySet<string>;
	onToggleFavoriteTeam: (leagueId: LeagueId, teamId: string) => void;
	morphGameId?: string;
	onOpenBracket?: () => void;
	children?: ReactNode;
}

const PosterTeam = ({
	team,
	side,
	color,
	record,
	leagueId,
	isFavorited,
	onToggleFavoriteTeam,
	morphGameId,
}: {
	team: Team;
	side: 'away' | 'home';
	color: string;
	record: string | null;
	leagueId: LeagueId;
	isFavorited: boolean;
	onToggleFavoriteTeam: (leagueId: LeagueId, teamId: string) => void;
	morphGameId?: string;
}) => (
	<div className='gd-poster-team'>
		<span className='gd-poster-crest is-bare'>
			<GameMorph gameId={morphGameId} part={`${side}-crest`}>
				<OnColorCrest team={team} surface={color} className='gd-poster-crest-logo' />
			</GameMorph>
		</span>
		<div className='gd-poster-name'>{team.name || team.abbreviation}</div>
		<div className='gd-poster-meta'>
			{record && <span className='gd-poster-record'>{record}</span>}
			<button
				type='button'
				className='btn btn-link p-0 border-0 lh-1 gd-poster-star'
				data-favorited={isFavorited}
				aria-label={isFavorited
					? i18n.t('gameCard.removeFromFavorites', { team: team.abbreviation })
					: i18n.t('gameCard.addToFavorites', { team: team.abbreviation })}
				title={isFavorited ? i18n.t('gameCard.favorited') : i18n.t('gameCard.addToFavoritesShort')}
				onClick={() => onToggleFavoriteTeam(leagueId, team.id)}
			>
				<i className={`bi ${isFavorited ? 'bi-star-fill' : 'bi-star'}`} />
			</button>
		</div>
	</div>
);

const detailPosterHero = ({ game, seriesInfo, records, statusText, heroStyle, awayColor, homeColor, favoriteTeamIds, onToggleFavoriteTeam, morphGameId, onOpenBracket, children }: detailPosterHeroProps) => {
	const awayFavorited = isTeamListed(favoriteTeamIds, game.league, game.awayTeam.id);
	const homeFavorited = isTeamListed(favoriteTeamIds, game.league, game.homeTeam.id);

	const awayPoster = <PosterTeam side='away' morphGameId={morphGameId} team={game.awayTeam} color={awayColor} record={records.away} leagueId={game.league} isFavorited={awayFavorited} onToggleFavoriteTeam={onToggleFavoriteTeam} />;
	const homePoster = <PosterTeam side='home' morphGameId={morphGameId} team={game.homeTeam} color={homeColor} record={records.home} leagueId={game.league} isFavorited={homeFavorited} onToggleFavoriteTeam={onToggleFavoriteTeam} />;
	const homeFirst = isHomeFirst(game);

	return (
		<GameMorph gameId={morphGameId} part='surface'>
			<div className='gd-poster' style={heroStyle}>
				<div className='gd-poster-teams'>
					{homeFirst ? homePoster : awayPoster}
					<div className='gd-poster-vs'>{i18n.t('gameCard.vs')}</div>
					{homeFirst ? awayPoster : homePoster}
				</div>

				{statusText && <div className='gd-poster-status'>{statusText}</div>}

				{!statusText && <StartCountdownDisplay startTime={game.startTime} sportType={game.sportType} />}

				{!onOpenBracket && <SeasonLabel game={game} className='gd-hero-title' />}

				{seriesInfo && <SeriesDots info={seriesInfo} game={game} />}

				{onOpenBracket && <HeroBracketButton game={game} onOpen={onOpenBracket} />}

				{children}
			</div>
		</GameMorph>
	);
};

export default detailPosterHero;
