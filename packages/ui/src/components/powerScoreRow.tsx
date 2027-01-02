import { scoreMaxTotal } from '@arenaswap/core/constants';
import { powerScoreColor } from './gameCardShared';
import { useT } from './i18nContext';

interface powerScoreRowProps {
	total: number;
	shownTotal?: number;
}

const powerScoreRow = ({ total, shownTotal = total }: powerScoreRowProps) => {
	const t = useT();
	return (
		<div className='d-flex align-items-center gap-3 game-card-ps-bar-row'>
			<span className='game-card-ps-label'>{t('gameCard.powerScore')}</span>
			<div className='progress flex-grow-1 game-card-ps-progress'>
				<div
					className='progress-bar'
					role='progressbar'
					aria-label={t('gameCard.powerScore')}
					style={{ width: `${Math.min((total / scoreMaxTotal) * 100, 100)}%`, backgroundColor: powerScoreColor(total, scoreMaxTotal) }}
					aria-valuenow={total}
					aria-valuemin={0}
					aria-valuemax={scoreMaxTotal}
				/>
			</div>
			<span className='game-card-ps-score'>
				{shownTotal} / {scoreMaxTotal}
			</span>
		</div>
	);
};

export default powerScoreRow;
