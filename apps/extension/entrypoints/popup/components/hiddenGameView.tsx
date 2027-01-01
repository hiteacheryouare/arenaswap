import { useEffect, useRef, useState } from 'react';
import { i18n } from '#i18n';
import { resolveTeamColorPair } from '@arenaswap/chromatic';
import { isHomeFirst } from '@arenaswap/core/constants';
import type { Game, LeagueId, ResolvedTheme } from '@arenaswap/core/types';
import { emptyTeamRecords } from '@arenaswap/ui/src/components/detailSummary';
import { matchupSurfaceStyle } from '@arenaswap/ui/src/components/gameCardShared';
import PowerScoreRow from '@arenaswap/ui/src/components/powerScoreRow';
import { canPlayDvr } from '../../../utils/dvr';
import { showScore } from '../../../utils/dvrMessages';
import PlayDvrPanel from './playDvrPanel';
import type { dvrTabs } from './playDvrPanel';
import StartDvrRow from './startDvrRow';
import DetailPosterHero from './detailPosterHero';
import DetailStickyBar from './detailStickyBar';
import GameInfoPanel from './gameInfoPanel';
import type { BettingDisplayPrefs, WeatherDisplayPrefs } from './gameCardTypes';
import { emptyMonoLogos } from './summaryParsers';

interface hiddenGameViewProps {
	game: Game;
	favoriteTeamIds: ReadonlySet<string>;
	onToggleFavoriteTeam: (leagueId: LeagueId, teamId: string) => void;
	bettingPrefs: BettingDisplayPrefs;
	weatherPrefs: WeatherDisplayPrefs;
	dismiss?: 'back' | 'close';
	onBack: () => void;
	onOpenBracket?: () => void;
	theme?: ResolvedTheme;
	dvrTabs?: dvrTabs;
}

const hiddenGameView = ({ game, favoriteTeamIds, onToggleFavoriteTeam, bettingPrefs, weatherPrefs, dismiss = 'back', onBack, onOpenBracket, theme = 'dark', dvrTabs: tabs }: hiddenGameViewProps) => {
	const shellRef = useRef<HTMLDivElement>(null);
	const heroRef = useRef<HTMLDivElement>(null);
	const [heroScrolledAway, setHeroScrolledAway] = useState(false);
	const [heroMorphId, barMorphId] = heroScrolledAway ? [undefined, game.id] : [game.id, undefined];
	const [awayColor, homeColor] = resolveTeamColorPair(game.awayTeam, game.homeTeam, '#2274A5', '#F75C03');
	const isLive = game.status === 'in';
	const statusText = i18n.t(isLive ? 'gameCard.live' : 'detail.final');

	useEffect(() => {
		const root = shellRef.current;
		const teams = heroRef.current?.querySelector('.gd-poster-teams');
		if (!root || !teams) return;
		const barHeight = root.querySelector<HTMLElement>('.game-detail-header')?.offsetHeight ?? 0;
		const observer = new IntersectionObserver(
			entries => { for (const entry of entries) setHeroScrolledAway(!entry.isIntersecting); },
			{ root, threshold: 0, rootMargin: `-${barHeight}px 0px 0px 0px` },
		);
		observer.observe(teams);
		return () => observer.disconnect();
	}, []);

	return (
		<div className='popup-container game-detail-shell' ref={shellRef}>
			<DetailStickyBar game={game} status={{ text: statusText }} compact={heroScrolledAway} monoLogos={emptyMonoLogos} dismiss={dismiss} onBack={onBack} theme={theme} morphGameId={barMorphId} onOpenBracket={onOpenBracket} />
			<div ref={heroRef}>
				<DetailPosterHero
					game={game}
					seriesInfo={null}
					records={emptyTeamRecords}
					statusText={statusText}
					heroStyle={isHomeFirst(game) ? matchupSurfaceStyle(homeColor, awayColor, false) : matchupSurfaceStyle(awayColor, homeColor, false)}
					awayColor={awayColor}
					homeColor={homeColor}
					favoriteTeamIds={favoriteTeamIds}
					onToggleFavoriteTeam={onToggleFavoriteTeam}
					morphGameId={heroMorphId}
					onOpenBracket={onOpenBracket}
				>
					{game.wholeGameScore !== undefined && (
						<div className='gd-poster-powerscore'><PowerScoreRow total={game.wholeGameScore} /></div>
					)}
				</DetailPosterHero>
			</div>

			{isLive ? (
				<section className='gd-setup'>
					<div className='gd-setup-heading'>{i18n.t('setup.groupDvr')}</div>
					<StartDvrRow game={game} />
				</section>
			) : canPlayDvr(game) ? <PlayDvrPanel game={game} tabs={tabs} /> : (
				<section className='gd-setup'>
					<div className='gd-setup-heading'>{i18n.t('dvr.hiddenHeading')}</div>
					<div className='gd-setup-row'><span className='gd-setup-explainer'>{i18n.t('dvr.hiddenExplainer')}</span></div>
					<button type='button' className='btn btn-link gd-show-score' onClick={() => void showScore(game.id)}>{i18n.t('dvr.showScore')}</button>
				</section>
			)}

			<GameInfoPanel game={game} bettingPrefs={bettingPrefs} weatherPrefs={weatherPrefs} />
		</div>
	);
};

export default hiddenGameView;
