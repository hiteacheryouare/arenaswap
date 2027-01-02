import { i18n } from '#i18n';
import { useEffect, useRef, useState } from 'react';
import { resolveLeagueLogoUrl } from '@arenaswap/core/constants';
import type { Game, LeagueLogoMap, ResolvedTheme } from '@arenaswap/core/types';
import type { BracketGame } from '@arenaswap/sideline';
import Crest from '@arenaswap/ui/src/components/crest';
import LoadingMessage from '@arenaswap/ui/src/components/loadingMessage';
import NoGamesMessage from '@arenaswap/ui/src/components/noGamesMessage';
import useBracket, { type bracketLoad } from '../useBracket';
import BracketBody from './bracketBody';
import { bracketTitle } from './bracketLabels';

export type bracketOrigin = BracketGame & Pick<Game, 'sportType'>;

interface bracketViewProps {
	game: bracketOrigin;
	focusGameId: string;
	games: readonly Game[];
	hiddenGameIds?: readonly string[];
	favoriteTeamIds: ReadonlySet<string>;
	leagueLogos: LeagueLogoMap;
	theme: ResolvedTheme;
	onOpenGame: (gameId: string) => void;
	onClose: () => void;
}

interface bracketScreenProps extends bracketViewProps {
	load: bracketLoad;
	onRetry: () => void;
}

export const BracketScreen = ({ game, focusGameId, games, hiddenGameIds, favoriteTeamIds, leagueLogos, theme, onOpenGame, onClose, load, onRetry }: bracketScreenProps) => {
	const shellRef = useRef<HTMLDivElement>(null);
	const headingRef = useRef<HTMLDivElement>(null);
	const [headingAway, setHeadingAway] = useState(false);
	const ready = load.status === 'ready';
	const bracket = ready ? load.bracket : null;
	const title = bracket ? bracketTitle(bracket.kind) : '';
	const logo = resolveLeagueLogoUrl(game.league, leagueLogos[game.league] ?? bracket?.logo, theme);

	useEffect(() => {
		const root = shellRef.current;
		const heading = headingRef.current;
		if (!ready || !root || !heading || typeof IntersectionObserver === 'undefined') return;
		const barHeight = root.querySelector<HTMLElement>('.game-detail-header')?.offsetHeight ?? 0;
		const observer = new IntersectionObserver(
			entries => { for (const entry of entries) setHeadingAway(!entry.isIntersecting); },
			{ root, threshold: 0, rootMargin: `-${barHeight}px 0px 0px 0px` },
		);
		observer.observe(heading);
		return () => observer.disconnect();
	}, [ready]);

	return (
		<div className='popup-container game-detail-shell bk-view' ref={shellRef}>
			<div className='game-detail-header'>
				<button type='button' className='btn btn-sm game-detail-back-button' onClick={onClose}>
					<i className='bi bi-x-lg' aria-hidden='true' />
					<span>{i18n.t('detail.close')}</span>
				</button>
				{bracket && (
					<div className={`gd-bar-compact${headingAway ? ' is-visible' : ''}`} aria-hidden={!headingAway}>
						{logo && <Crest logo={logo} abbreviation='' className='bk-league-crest' fallback='none' />}
						<span className='gd-bar-abbrev'>{title}</span>
					</div>
				)}
			</div>

			{load.status === 'loading' && <LoadingMessage message={i18n.t('bracket.loading')} label={i18n.t('bracket.loading')} />}

			{(load.status === 'empty' || load.status === 'error') && (
				<NoGamesMessage
					key={load.status}
					onRefresh={onRetry}
					message={load.status === 'empty'
						? { title: i18n.t('bracket.emptyTitle'), sub: i18n.t('bracket.emptySub') }
						: { title: i18n.t('bracket.errorTitle'), sub: i18n.t('bracket.errorSub') }}
				/>
			)}

			{bracket && (
				<>
					<div className='bk-heading' ref={headingRef}>
						{logo && <Crest logo={logo} abbreviation='' className='bk-league-crest' fallback='none' />}
						<h1 className='bk-title'>{title}</h1>
					</div>
					<BracketBody
						bracket={bracket}
						focusGameId={focusGameId}
						games={games}
						hiddenGameIds={hiddenGameIds}
						favoriteTeamIds={favoriteTeamIds}
						league={game.league}
						sportType={game.sportType}
						theme={theme}
						onOpenGame={onOpenGame}
					/>
				</>
			)}
		</div>
	);
};

const bracketView = (props: bracketViewProps) => {
	const { load, retry } = useBracket(props.game);
	return <BracketScreen {...props} load={load} onRetry={retry} />;
};

export default bracketView;
