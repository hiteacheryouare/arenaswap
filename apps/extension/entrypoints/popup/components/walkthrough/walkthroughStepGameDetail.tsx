import { useMemo, useState } from 'react';
import { i18n } from '#i18n';
import { scoreMaxTotal } from '@arenaswap/core/constants';
import type { LeagueId } from '@arenaswap/core/types';
import GameCard from '@arenaswap/ui/src/components/gameCard';
import { useDisplayLocale } from '@arenaswap/ui/src/components/i18nContext';
import LeagueMark from '@arenaswap/ui/src/components/leagueMark';
import { capitalizeReason, speakReason } from '../../../../utils/powerScoreReason';
import FlowStepper from '../flowStepper';
import GameBoostInput from '../gameBoostInput';
import PowerScoreBreakdown from '../powerScoreBreakdown';
import focusStepTitle from '../stepTitleFocus';
import { detailFrame, mainGameState } from './walkthroughDemoState';

interface walkthroughStepGameDetailProps {
	onNext: () => void;
	onBack: () => void;
}

const noop = () => {};
const noFavorites = new Set<string>();
const noLeagueLogos = {} as Record<LeagueId, string>;
const bettingOff = { bettingEnabled: false };

const walkthroughStepGameDetail = ({ onNext, onBack }: walkthroughStepGameDetailProps) => {
	const [opened, setOpened] = useState(false);
	const [boost, setBoost] = useState(0);
	const locale = useDisplayLocale();
	const { game, result } = useMemo(() => mainGameState(detailFrame, boost), [boost]);
	const total = result.total;
	const spoken = speakReason(result, i18n.t, locale ?? 'en');

	return (
		<div className='popup-container d-flex flex-column'>
			<FlowStepper step={6} total={9} className='pt-5 pb-3' />

			<div className='fw-bold fs-lg text-center mb-1 popup-step-title' role='heading' aria-level={1} tabIndex={-1} ref={focusStepTitle} data-step-title>{i18n.t('stepGameDetail.title')}</div>
			<div className='fg-secondary small text-center mb-5 lh-md'>
				{i18n.t('stepGameDetail.subtitle')}
			</div>

			<GameCard
				game={game}
				excitementResult={result}
				favoriteTeamIds={noFavorites}
				onToggleFavoriteTeam={noop}
				onOpenGameDetail={() => setOpened(true)}
				bettingPrefs={bettingOff}
				leagueSlot={<LeagueMark league={game.league} logos={noLeagueLogos} />}
			/>

			{opened ? (
				<>
					<PowerScoreBreakdown
						closeness={result.closeness}
						lateGame={result.lateGame}
						momentum={result.momentum}
						leadChanges={result.leadChanges}
						comeback={result.comeback}
						winProbabilityVariance={result.winProbabilityVariance}
						signalsSubtotal={result.signalsSubtotal ?? 0}
						breakPenalty={result.breakPenalty ?? 0}
						hasBreaks={false}
						favoriteBonus={result.favoriteBonus ?? 0}
						currentBoost={result.gameBoost ?? boost}
						scoringOpportunityBoost={result.scoringOpportunityBoost ?? 0}
						postseasonBoost={result.postseasonBoost ?? 0}
						totalLabel={i18n.t('detail.totalLabel', { total, max: scoreMaxTotal })}
						reason={spoken ? capitalizeReason(spoken, locale ?? 'en') : undefined}
						breakdown={result.breakdown}
						sportType={game.sportType}
					/>
					<GameBoostInput gameId={game.id} currentBoost={boost} onSetGameBoost={(_, points) => setBoost(points)} />
					<p className='fg-secondary small lh-md mt-3'>
						{i18n.t('stepGameDetail.bodyAfterTap')}
					</p>
				</>
			) : (
				<p className='fg-secondary small lh-md mt-1'>
					{i18n.t('stepGameDetail.body')}
				</p>
			)}

			<div className='d-flex gap-3 mt-auto pt-5'>
				<button type='button' className='btn btn-solid theme-accent flex-grow-1' onClick={onBack}>
					<i className='bi bi-arrow-left' /> {i18n.t('stepGameDetail.back')}
				</button>
				<button type='button' className='btn btn-solid theme-primary flex-grow-1' onClick={onNext}>
					{i18n.t('stepGameDetail.next')} <i className='bi bi-arrow-right' />
				</button>
			</div>
		</div>
	);
};

export default walkthroughStepGameDetail;
