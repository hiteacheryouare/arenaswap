import { i18n } from '#i18n';
import { useId } from 'react';
import type { CatchUp, Game } from '@arenaswap/core/types';
import { catchUpLeaderId, catchUpMoreLine, catchUpPlayLine, catchUpScore, catchUpTallyLine } from '../../../utils/catchUpLines';

interface catchUpPanelProps {
	game: Game;
	catchUp: CatchUp;
	awayColor: string;
	homeColor: string;
}

const catchUpPanel = ({ game, catchUp, awayColor, homeColor }: catchUpPanelProps) => {
	const headingId = useId();
	const accentOf = (teamId: string | undefined) => (
		teamId === game.homeTeam.id ? homeColor : teamId === game.awayTeam.id ? awayColor : undefined
	);
	const row = (key: string, teamId: string | undefined, text: string, score?: string) => {
		const accent = accentOf(teamId);
		return (
			<li
				key={key}
				className={`gd-play-body d-flex align-items-baseline gap-2${accent ? ' has-accent' : ''}`}
				style={accent ? { borderLeftColor: accent } : undefined}
			>
				<span className='gd-play-text flex-grow-1 min-w-0'>{text}</span>
				{score && <span className='fantasy-player-line gd-dueup-line'>{score}</span>}
			</li>
		);
	};

	return (
		<section className='gd-play-panel'>
			<div className='gd-play-heading' id={headingId}>{i18n.t('detail.sinceYouLeftTitle')}</div>
			<ul className='list-unstyled m-0' aria-labelledby={headingId}>
				{catchUp.plays.length === 0
					? row('tally', catchUpLeaderId(catchUp, game), catchUpTallyLine(catchUp, game, i18n.t))
					: catchUp.plays.map(play => row(
						`${play.homeScore}-${play.awayScore}`,
						play.teamId,
						catchUpPlayLine(play, game, i18n.t),
						catchUpScore(play, game),
					))}
				{catchUp.more > 0 && (
					<li className='gd-play-body'><span className='gd-play-drive'>{catchUpMoreLine(catchUp.more, i18n.t)}</span></li>
				)}
			</ul>
		</section>
	);
};

export default catchUpPanel;
