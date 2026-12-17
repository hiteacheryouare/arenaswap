import { useMemo, useState } from 'react';
import { i18n } from '#i18n';
import type { LeagueId } from '@arenaswap/core/types';
import GameCard from '@arenaswap/ui/src/components/gameCard';
import LeagueMark from '@arenaswap/ui/src/components/leagueMark';
import TabFavicon from '@arenaswap/ui/src/components/tabFavicon';
import FlowStepper from '../flowStepper';
import SelectDropdown from '../selectDropdown';
import { matchupLabel } from '../tabAssignSelect';
import focusStepTitle from '../stepTitleFocus';
import { demoTabs, mainGameState, tabAssignFrame } from './walkthroughDemoState';

interface walkthroughStepTabAssignProps {
	onNext: () => void;
	onBack: () => void;
}

const noop = () => {};
const noFavorites = new Set<string>();
const noLeagueLogos = {} as Record<LeagueId, string>;
const bettingOff = { bettingEnabled: false };
const unassigned = '';

const walkthroughStepTabAssign = ({ onNext, onBack }: walkthroughStepTabAssignProps) => {
	const [tab, setTab] = useState(unassigned);
	const { game, result } = useMemo(() => mainGameState(tabAssignFrame), []);

	return (
		<div className='popup-container d-flex flex-column'>
			<FlowStepper step={4} total={9} className='pt-5 pb-3' />

			<div className='fw-bold fs-lg text-center mb-1 popup-step-title' role='heading' aria-level={1} tabIndex={-1} ref={focusStepTitle} data-step-title>{i18n.t('stepTabAssign.title')}</div>
			<div className='fg-secondary small text-center mb-5 lh-md'>
				{i18n.t('stepTabAssign.subtitle')}
			</div>

			<GameCard
				game={game}
				excitementResult={result}
				favoriteTeamIds={noFavorites}
				onToggleFavoriteTeam={noop}
				onOpenGameDetail={noop}
				interactive={false}
				bettingPrefs={bettingOff}
				leagueSlot={<LeagueMark league={game.league} logos={noLeagueLogos} />}
				tabSlot={(
					<div className='game-card-tab-assign' data-card-control='true'>
						<SelectDropdown
							value={tab}
							onChange={setTab}
							ariaLabel={matchupLabel(game)}
							options={[
								{ value: unassigned, label: i18n.t('tabAssign.placeholder') },
								...demoTabs.map(demo => ({ value: demo.value, label: demo.title, image: <TabFavicon /> })),
							]}
						/>
					</div>
				)}
			/>

			<p className='fg-secondary small lh-md mt-1'>
				{i18n.t('stepTabAssign.body')}
			</p>

			<div className='d-flex gap-3 mt-auto'>
				<button type='button' className='btn btn-solid theme-accent flex-grow-1' onClick={onBack}>
					<i className='bi bi-arrow-left' /> {i18n.t('stepTabAssign.back')}
				</button>
				<button type='button' className='btn btn-solid theme-primary flex-grow-1' onClick={onNext}>
					{i18n.t('stepTabAssign.next')} <i className='bi bi-arrow-right' />
				</button>
			</div>
		</div>
	);
};

export default walkthroughStepTabAssign;
