import { useMemo } from 'react';
import { i18n } from '#i18n';
import type { LeagueId } from '@arenaswap/core/types';
import GameCard from '@arenaswap/ui/src/components/gameCard';
import LeagueMark from '@arenaswap/ui/src/components/leagueMark';
import GuideRow from './guideRow';
import focusStepTitle from './stepTitleFocus';
import { detailFrame, mainGameState } from './walkthrough/walkthroughDemoState';

interface dvrGuideProps {
	onStart: () => void;
}

const noop = () => {};
const noFavorites = new Set<string>();
const noLeagueLogos = {} as Record<LeagueId, string>;
const bettingOff = { bettingEnabled: false };

const dvrGuide = ({ onStart }: dvrGuideProps) => {
	const { game, result } = useMemo(() => mainGameState(detailFrame), []);

	return (
		<div className='popup-container d-flex flex-column'>
			<div className='standby-guide-content d-flex flex-column flex-grow-1'>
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
				<button type='button' id='dvrGuideStart' className='btn btn-solid theme-primary w-100 mt-auto' onClick={onStart}>
					{i18n.t('dvr.start')}
				</button>
			</div>
		</div>
	);
};

export default dvrGuide;
