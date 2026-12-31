import { i18n } from '#i18n';
import type { LeagueId, LeagueLogoMap, SportType } from '@arenaswap/core/types';
import LeagueToggleGroups from '../leagueToggleGroups';
import NoLeaguesWarning from '../noLeaguesWarning';
import FlowStepper from '../flowStepper';
import focusStepTitle from '../stepTitleFocus';

interface onboardingLeaguePickerProps {
	selectedLeagues: ReadonlySet<LeagueId>;
	leagueLogos: LeagueLogoMap;
	onToggleLeague: (id: LeagueId) => void;
	onToggleSport: (sport: SportType, selectAll: boolean) => void;
	onBack: () => void;
	onNext: () => void;
	step?: number;
	totalSteps?: number;
	className?: string;
}

const onboardingLeaguePicker = ({
	selectedLeagues,
	leagueLogos,
	onToggleLeague,
	onToggleSport,
	onBack,
	onNext,
	step = 2,
	totalSteps = 3,
	className = '',
}: onboardingLeaguePickerProps) => (
	<div className={`popup-container d-flex flex-column ${className}`}>
		<FlowStepper step={step} total={totalSteps} className='pt-5 pb-3' />
		<div className='fw-bold lh-xs mb-3 fs-lg text-center popup-step-title' role='heading' aria-level={1} tabIndex={-1} ref={focusStepTitle} data-step-title>{i18n.t('leaguePicker.title')}</div>

		<div className='flex-grow-1 overflow-auto'>
			<LeagueToggleGroups
				enabledLeagues={selectedLeagues}
				leagueLogos={leagueLogos}
				onToggleSport={onToggleSport}
				onToggleLeague={onToggleLeague}
				idPrefix='onb-league'
			/>
		</div>

		{selectedLeagues.size === 0 && <NoLeaguesWarning className='mt-3' />}

		<div className='d-flex gap-3 pt-3'>
			<button type='button' className='btn btn-solid theme-accent flex-grow-1' onClick={onBack}>
				<i className='bi bi-arrow-left' /> {i18n.t('leaguePicker.back')}
			</button>
			<button
				type='button'
				className='btn btn-solid theme-primary flex-grow-1'
				onClick={onNext}
				disabled={selectedLeagues.size === 0}
			>
				{i18n.t('leaguePicker.next')} <i className='bi bi-arrow-right' />
			</button>
		</div>
	</div>
);

export default onboardingLeaguePicker;
