import { i18n } from '#i18n';
import { isHomeFirst } from '@arenaswap/core/constants';
import type { Game, ResolvedTheme, Team, TeamMonoMarks } from '@arenaswap/core/types';
import GameMorph from '@arenaswap/ui/src/components/gameMorph';
import { wasNotPlayed } from '@arenaswap/ui/src/components/gameFormat';
import TeamCrest from '@arenaswap/ui/src/components/teamCrest';
import type { GameStatus } from '@arenaswap/ui/src/components/gameSituation';
import GameStatusText from '@arenaswap/ui/src/components/gameStatusText';
import { formatCompactCountdown, useStartCountdown } from './startCountdown';
import type { MonoLogos } from '@arenaswap/ui/src/components/detailSummary';

const barSurface: Record<ResolvedTheme, string> = { dark: '#0d1117', light: '#ffffff' };

const BarCrest = ({ team, monoMarks, theme }: { team: Team; monoMarks?: TeamMonoMarks | null; theme: ResolvedTheme }) => (
	<TeamCrest
		logo={team.logo}
		monoMarks={monoMarks ?? undefined}
		abbreviation={team.abbreviation}
		background={barSurface[theme]}
		discClassName='gd-bar-logo-shell'
		crestClassName='gd-bar-logo'
		fallback='blank'
		teamColor={team.color}
	/>
);

interface barSlotProps {
	game: Game;
	status: GameStatus;
	compact: boolean;
	morphGameId?: string;
}

const BarSlot = ({ game, status, compact, morphGameId }: barSlotProps) => {
	const parts = useStartCountdown(game.status === 'pre' ? game.startTime : undefined);
	const countdown = status.text ? '' : formatCompactCountdown(parts, i18n.t);

	if (!status.text && !countdown) return null;
	return (
		<GameMorph gameId={countdown ? undefined : morphGameId} part='status'>
			<span
				className={`gd-bar-status${compact ? ' is-visible' : ''}${countdown ? ' is-ticking' : ''}`}
				aria-hidden={!compact}
				title={countdown ? undefined : [status.text, status.clock].filter(Boolean).join(' • ')}
			>
				{countdown || <GameStatusText status={status} />}
			</span>
		</GameMorph>
	);
};

interface detailStickyBarProps {
	game: Game;
	status: GameStatus;
	compact: boolean;
	monoLogos: MonoLogos;
	dismiss?: 'back' | 'close';
	onBack: () => void;
	theme?: ResolvedTheme;
	morphGameId?: string;
	onOpenBracket?: () => void;
}

const detailStickyBar = ({ game, status, compact, monoLogos, dismiss = 'back', onBack, theme = 'dark', morphGameId, onOpenBracket }: detailStickyBarProps) => {
	const showScores = game.status !== 'pre' && !wasNotPlayed(game) && !game.scoreHidden;
	const away = { team: game.awayTeam, marks: monoLogos.away, side: 'away' } as const;
	const home = { team: game.homeTeam, marks: monoLogos.home, side: 'home' } as const;
	const [left, right] = isHomeFirst(game) ? [home, away] : [away, home];

	return (
		<div className={`game-detail-header${onOpenBracket ? ' has-bracket' : ''}`}>
			<button type='button' className='btn btn-sm game-detail-back-button' onClick={onBack}>
				<i className={dismiss === 'close' ? 'bi bi-x-lg' : 'bi bi-arrow-left'} aria-hidden='true' />
				<span>{i18n.t(dismiss === 'close' ? 'detail.close' : 'detail.back')}</span>
			</button>
			<div className={`gd-bar-compact${compact ? ' is-visible' : ''}`} aria-hidden={!compact}>
				<GameMorph gameId={morphGameId} part={`${left.side}-crest`}>
					<BarCrest team={left.team} monoMarks={left.marks} theme={theme} />
				</GameMorph>
				<span className='gd-bar-abbrev'>{left.team.abbreviation}</span>
				{showScores && (
					<GameMorph gameId={morphGameId} part={`${left.side}-score`}>
						<span className='gd-bar-score'>{left.team.score}</span>
					</GameMorph>
				)}
				<span className='gd-bar-sep' aria-hidden='true' />
				{showScores && (
					<GameMorph gameId={morphGameId} part={`${right.side}-score`}>
						<span className='gd-bar-score'>{right.team.score}</span>
					</GameMorph>
				)}
				<span className='gd-bar-abbrev'>{right.team.abbreviation}</span>
				<GameMorph gameId={morphGameId} part={`${right.side}-crest`}>
					<BarCrest team={right.team} monoMarks={right.marks} theme={theme} />
				</GameMorph>
			</div>
			<BarSlot game={game} status={status} compact={compact} morphGameId={morphGameId} />
			{onOpenBracket && (
				<button
					type='button'
					className={`btn btn-sm game-detail-back-button gd-bar-bracket${compact ? ' is-visible' : ''}`}
					aria-label={i18n.t('bracket.open')}
					title={i18n.t('bracket.open')}
					inert={!compact}
					onClick={onOpenBracket}
				>
					<i className='bi bi-diagram-2' aria-hidden='true' />
				</button>
			)}
		</div>
	);
};

export default detailStickyBar;
