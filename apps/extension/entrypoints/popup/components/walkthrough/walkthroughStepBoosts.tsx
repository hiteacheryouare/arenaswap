import { useEffect, useState, type CSSProperties } from 'react';
import { i18n } from '#i18n';
import type { PowerScoreResult } from '@arenaswap/core/types';
import LiveGameCard from '@arenaswap/ui/src/components/liveGameCard';
import { boostPresentation, penaltyPresentation, type FactorTone } from '@arenaswap/ui/src/components/scoringModeMeta';
import { motionDuration, prefersReducedMotion } from '@arenaswap/ui/src/motion';
import FlowStepper from '../flowStepper';
import { translate, type plainMessageKey } from '../settingsCatalog';
import focusStepTitle from '../stepTitleFocus';
import { boostDemoIds, buildBoostDemos, type BoostDemo, type boostDemoId, type DemoMoment } from './walkthroughBoostDemos';
import type { walkthroughStepProps } from './walkthroughStepProps';

interface walkthroughStepBoostsProps extends walkthroughStepProps {
	initialSubStep?: number;
}

interface DemoPresentation extends FactorTone {
	icon: string;
	labelKey: plainMessageKey;
	aboutKey: plainMessageKey;
	summaryKey: plainMessageKey;
}

const demoPresentation: Record<boostDemoId, DemoPresentation> = {
	commercialBreak: { ...penaltyPresentation.commercialBreak, labelKey: 'powerScore.breakPenalty', aboutKey: 'stepBoosts.aboutCommercialBreak', summaryKey: 'stepBoosts.summaryCommercialBreak' },
	volatility: { ...penaltyPresentation.volatility, labelKey: 'powerScore.volatility', aboutKey: 'stepBoosts.aboutVolatility', summaryKey: 'stepBoosts.summaryVolatility' },
	favoriteBoost: { ...boostPresentation.favoriteBoost, labelKey: 'powerScore.favoriteBoost', aboutKey: 'stepBoosts.aboutFavoriteBoost', summaryKey: 'stepBoosts.summaryFavoriteBoost' },
	gameBoost: { ...boostPresentation.gameBoost, labelKey: 'powerScore.gameBoost', aboutKey: 'stepBoosts.aboutGameBoost', summaryKey: 'stepBoosts.summaryGameBoost' },
	scoringOpportunity: { ...boostPresentation.scoringOpportunity, labelKey: 'powerScore.scoringOpportunity', aboutKey: 'stepBoosts.aboutScoringOpportunity', summaryKey: 'stepBoosts.summaryScoringOpportunity' },
	postseasonBoost: { ...boostPresentation.postseasonBoost, labelKey: 'powerScore.postseasonBoost', aboutKey: 'stepBoosts.aboutPostseasonBoost', summaryKey: 'stepBoosts.summaryPostseasonBoost' },
};

export const lastBoostsSubStep = boostDemoIds.length;

let demos: BoostDemo[] | undefined;
const boostDemos = () => {
	demos ??= buildBoostDemos();
	return demos;
};

const toneStyle = ({ color, ink }: FactorTone) => ({ '--factor-tone': `light-dark(${ink}, ${color})` }) as CSSProperties;

const signedPoints = (points: number) => (points > 0 ? `+${points}` : `−${Math.abs(points)}`);

const noop = () => {};
const bettingOff = { bettingEnabled: false };

const result = ({ game, total }: DemoMoment): PowerScoreResult => ({
	gameId: game.id,
	total,
	closeness: 0,
	lateGame: 0,
	momentum: 0,
	leadChanges: 0,
	comeback: 0,
	reason: '',
});

const DemoCardView = ({ moment }: { moment: DemoMoment }) => (
	<LiveGameCard
		game={moment.game}
		excitementResult={result(moment)}
		favoriteTeamIds={moment.favorites as Set<string>}
		onToggleFavoriteTeam={noop}
		onOpenGameDetail={noop}
		bettingPrefs={bettingOff}
		interactive={false}
	/>
);

const BoostDemoView = ({ demo, applied }: { demo: BoostDemo; applied: boolean }) => {
	const presentation = demoPresentation[demo.id];
	const only = demo.cards.length === 1 ? demo.cards[0]! : null;
	return (
		<div className='walkthrough-boost-demo' data-demo={demo.id} data-applied={applied}>
			<div className='walkthrough-boost-cards'>
				{demo.cards.map(card => <DemoCardView key={card.before.game.id} moment={applied ? card.after : card.before} />)}
			</div>
			<div className='walkthrough-caption is-shown mt-3' style={toneStyle(presentation)} aria-live='polite'>
				<div className='fw-semibold small d-flex align-items-center justify-content-center gap-2 walkthrough-boost-name'>
					<i className={`bi bi-${presentation.icon}`} aria-hidden='true' />
					<span>{translate(presentation.labelKey)}</span>
					{only && <span className={`walkthrough-boost-delta${applied ? ' is-shown' : ''}`}>{signedPoints(only.after.total - only.before.total)}</span>}
				</div>
				<p className='fg-secondary small lh-md mb-0'>{translate(presentation.aboutKey)}</p>
			</div>
		</div>
	);
};

const BoostSummary = () => (
	<>
		<p className='fg-secondary small lh-md text-center mb-3'>{i18n.t('stepBoosts.subtitle')}</p>
		<ul className='list-unstyled mb-0 walkthrough-boost-summary'>
			{boostDemoIds.map(id => {
				const presentation = demoPresentation[id];
				return (
					<li key={id} className='d-flex align-items-start gap-2' style={toneStyle(presentation)}>
						<i className={`bi bi-${presentation.icon}`} aria-hidden='true' />
						<div>
							<div className='fw-semibold small'>{translate(presentation.labelKey)}</div>
							<div className='fg-secondary small'>{translate(presentation.summaryKey)}</div>
						</div>
					</li>
				);
			})}
		</ul>
	</>
);

const walkthroughStepBoosts = ({ step, total, onNext, onBack, initialSubStep = 0 }: walkthroughStepBoostsProps) => {
	const [subStep, setSubStep] = useState(Math.min(Math.max(initialSubStep, 0), lastBoostsSubStep));
	const [appliedStep, setAppliedStep] = useState<number | null>(null);
	const demo = boostDemos()[subStep];
	const applied = appliedStep === subStep || prefersReducedMotion();

	useEffect(() => {
		const timer = setTimeout(() => setAppliedStep(subStep), motionDuration.deliberate);
		return () => clearTimeout(timer);
	}, [subStep]);

	const handleNext = () => (subStep === lastBoostsSubStep ? onNext() : setSubStep(subStep + 1));
	const handleBack = () => (subStep === 0 ? onBack() : setSubStep(subStep - 1));

	return (
		<div className='popup-container d-flex flex-column walkthrough-step-boosts'>
			<FlowStepper step={step} total={total} className='pt-5 pb-3' />
			<div className='fw-bold fs-lg text-center mb-3 popup-step-title' role='heading' aria-level={1} tabIndex={-1} ref={focusStepTitle} data-step-title>
				{i18n.t(demo ? 'stepBoosts.title' : 'stepBoosts.summaryTitle')}
			</div>

			{demo ? <BoostDemoView key={demo.id} demo={demo} applied={applied} /> : <BoostSummary />}

			<div className='d-flex gap-3 mt-auto pt-3 walkthrough-step-actions'>
				<button type='button' className='btn btn-solid theme-accent flex-grow-1' onClick={handleBack}>
					<i className='bi bi-arrow-left' /> {i18n.t('stepBoosts.back')}
				</button>
				<button type='button' className='btn btn-solid theme-primary flex-grow-1' onClick={handleNext}>
					{i18n.t('stepBoosts.next')} <i className='bi bi-arrow-right' />
				</button>
			</div>
		</div>
	);
};

export default walkthroughStepBoosts;
