import { useMemo, useState } from 'react';
import { i18n } from '#i18n';
import type { LeagueId } from '@arenaswap/core/types';
import GameCard from '@arenaswap/ui/src/components/gameCard';
import LeagueMark from '@arenaswap/ui/src/components/leagueMark';
import FlowStepper from './flowStepper';
import GuideRow from './guideRow';
import focusStepTitle from './stepTitleFocus';
import { detailFrame, mainGameState } from './walkthrough/walkthroughDemoState';

interface dvrGuideProps {
	needsAccess: boolean;
	onStart: () => void;
	onAllow: () => void;
}

const noop = () => {};
const noFavorites = new Set<string>();
const noLeagueLogos = {} as Record<LeagueId, string>;
const bettingOff = { bettingEnabled: false };

const dvrGuide = ({ needsAccess, onStart, onAllow }: dvrGuideProps) => {
	const [step, setStep] = useState(1);
	const { game, result } = useMemo(() => mainGameState(detailFrame), []);

	if (step === 2) {
		return (
			<div className='popup-container d-flex flex-column'>
				<div key={step} className='standby-guide-content d-flex flex-column flex-grow-1'>
					<FlowStepper step={step} total={2} className='justify-content-center mb-5' />
					<div className='fw-bold lh-xs mb-5 fs-lg text-center popup-step-title' role='heading' aria-level={1} tabIndex={-1} ref={focusStepTitle} data-step-title>{i18n.t('multiviewGuide.permissionTitle')}</div>
					<div className='d-flex flex-column gap-5 mb-5'>
						<GuideRow icon='chat-square-text' title={i18n.t('multiviewGuide.askTitle')} body={import.meta.env.FIREFOX ? i18n.t('multiviewGuide.askBodyFirefox') : i18n.t('multiviewGuide.askBody')} />
						<GuideRow icon='film' title={i18n.t('multiviewGuide.whyTitle')} body={i18n.t('dvrGuide.whyBody')} />
						<GuideRow icon='x-circle' title={i18n.t('multiviewGuide.noTitle')} body={i18n.t('dvrGuide.noBody')} />
					</div>
					<div className='d-flex gap-3 mt-auto'>
						<button type='button' className='btn btn-solid theme-accent' onClick={() => setStep(1)} aria-label={i18n.t('multiviewGuide.back')}>
							<i className='bi bi-arrow-left' />
						</button>
						<button type='button' id='dvrGuideNotNow' className='btn btn-solid theme-accent flex-grow-1' onClick={onStart}>
							{i18n.t('multiviewGuide.notNow')}
						</button>
						<button type='button' id='dvrGuideAllow' className='btn btn-solid theme-primary flex-grow-1' onClick={onAllow}>
							{i18n.t('multiviewGuide.allow')}
						</button>
					</div>
				</div>
			</div>
		);
	}

	return (
		<div className='popup-container d-flex flex-column'>
			<div key={step} className='standby-guide-content d-flex flex-column flex-grow-1'>
				{needsAccess && <FlowStepper step={step} total={2} className='justify-content-center mb-5' />}
				<div className='fw-bold lh-xs mb-2 fs-lg text-center popup-step-title' role='heading' aria-level={1} tabIndex={-1} ref={focusStepTitle} data-step-title>{i18n.t('setup.groupDvr')}</div>
				<div className='fg-secondary fs-md text-center mb-5 lh-md'>{i18n.t('dvrGuide.subtitle')}</div>
				<GameCard
					game={{ ...game, dvr: 'saved' }}
					excitementResult={result}
					favoriteTeamIds={noFavorites}
					onToggleFavoriteTeam={noop}
					onOpenGameDetail={noop}
					interactive={false}
					bettingPrefs={bettingOff}
					leagueSlot={<LeagueMark league={game.league} logos={noLeagueLogos} />}
				/>
				<div className='d-flex flex-column gap-5 mt-5 mb-5'>
					<GuideRow icon='eye-slash' title={i18n.t('dvrGuide.spoilersTitle')} body={i18n.t('dvrGuide.spoilersBody')} />
					<GuideRow icon='play-circle' title={i18n.t('dvrGuide.playTitle')} body={i18n.t('dvrGuide.playBody')} />
					<GuideRow icon='shuffle' title={i18n.t('dvrGuide.mixTitle')} body={i18n.t('dvrGuide.mixBody')} />
					<GuideRow icon='tv' title={i18n.t('dvrGuide.recordingTitle')} body={i18n.t('dvrGuide.recordingBody')} />
				</div>
				{needsAccess ? (
					<button type='button' id='dvrGuideNext' className='btn btn-solid theme-primary w-100 mt-auto' onClick={() => setStep(2)}>
						{i18n.t('multiviewGuide.next')} <i className='bi bi-arrow-right' />
					</button>
				) : (
					<button type='button' id='dvrGuideStart' className='btn btn-solid theme-primary w-100 mt-auto' onClick={onStart}>
						{i18n.t('dvr.start')}
					</button>
				)}
			</div>
		</div>
	);
};

export default dvrGuide;
