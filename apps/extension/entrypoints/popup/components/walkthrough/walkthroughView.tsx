import { useState, type ComponentType } from 'react';
import { i18n } from '#i18n';
import type { BuiltInModeId, LeagueId, ScoringModeChoice } from '@arenaswap/core/types';
import { displayModeOf } from '@arenaswap/ui/src/components/scoringModeMeta';
import WalkthroughStepToggle from './walkthroughStepToggle';
import WalkthroughStepPowerScore, { lastPowerScoreSubStep } from './walkthroughStepPowerScore';
import WalkthroughStepBoosts, { lastBoostsSubStep } from './walkthroughStepBoosts';
import WalkthroughStepTabAssign from './walkthroughStepTabAssign';
import WalkthroughStepAutoSwitch from './walkthroughStepAutoSwitch';
import WalkthroughStepFullScreen from './walkthroughStepFullScreen';
import WalkthroughStepSettings from './walkthroughStepSettings';
import WalkthroughStepGameDetail from './walkthroughStepGameDetail';
import WalkthroughStepReAccess from './walkthroughStepReAccess';
import type { walkthroughStepProps } from './walkthroughStepProps';
import celebrate from '../../celebrate';

interface tourStepProps extends walkthroughStepProps {
	initialSubStep: number;
	modeId: BuiltInModeId;
	leagues?: readonly LeagueId[];
}

interface tourStep {
	Step: ComponentType<tourStepProps>;
	lastSubStep?: number;
}

const tourSteps: readonly tourStep[] = [
	{ Step: WalkthroughStepToggle },
	{ Step: WalkthroughStepPowerScore, lastSubStep: lastPowerScoreSubStep },
	{ Step: WalkthroughStepBoosts, lastSubStep: lastBoostsSubStep },
	{ Step: WalkthroughStepTabAssign },
	{ Step: WalkthroughStepAutoSwitch },
	{ Step: WalkthroughStepGameDetail },
	{ Step: WalkthroughStepSettings },
	{ Step: WalkthroughStepFullScreen },
	{ Step: WalkthroughStepReAccess },
];

interface walkthroughViewProps {
	onComplete: () => void;
	leagues?: readonly LeagueId[];
	scoringMode?: ScoringModeChoice;
}

const walkthroughView = ({ onComplete, leagues, scoringMode }: walkthroughViewProps) => {
	const modeId = displayModeOf(scoringMode);
	const [index, setIndex] = useState(0);
	const [initialSubStep, setInitialSubStep] = useState(0);
	const { Step } = tourSteps[index]!;

	const next = () => {
		if (index === tourSteps.length - 1) {
			void celebrate();
			onComplete();
			return;
		}
		setInitialSubStep(0);
		setIndex(index + 1);
	};

	const back = () => {
		const previous = tourSteps[index - 1];
		if (!previous) return;
		setInitialSubStep(previous.lastSubStep ?? 0);
		setIndex(index - 1);
	};

	return (
		<div className='popup-root'>
			<div className='popup-view-shell position-relative'>
				<button type='button' className='btn btn-link btn-sm walkthrough-skip' onClick={onComplete}>
					{i18n.t('walkthrough.skipTour')}
				</button>
				<Step
					key={index}
					step={index + 1}
					total={tourSteps.length}
					onNext={next}
					onBack={back}
					initialSubStep={initialSubStep}
					modeId={modeId}
					leagues={leagues}
				/>
			</div>
		</div>
	);
};

export default walkthroughView;
