import { useState } from 'react';
import { i18n } from '#i18n';
import { leagueConfigs } from '@arenaswap/core/constants';
import type { LeagueId } from '@arenaswap/core/types';
import { PopupSectionTitle } from '@arenaswap/ui/src/components/popupChrome';
import ToggleSwitch from '@arenaswap/ui/src/components/toggleSwitch';
import { defaultCooldownSecs } from '@arenaswap/core';
import CooldownSlider from '../cooldownSlider';
import FlowStepper from '../flowStepper';
import LeagueLogo from '../leagueLogo';
import SensitivitySlider from '../sensitivitySlider';
import TeamPickerRow from '../teamPickerRow';
import focusStepTitle from '../stepTitleFocus';
import { demoFavoriteTeams } from './walkthroughDemoState';
import type { walkthroughStepProps } from './walkthroughStepProps';

interface walkthroughStepSettingsProps extends walkthroughStepProps {
	leagues?: readonly LeagueId[];
}

const fallbackLeagues: readonly LeagueId[] = ['nfl', 'nba', 'nhl', 'mlb'];
const previewLeagueCount = 4;
const noLogos = {};

const walkthroughStepSettings = ({ step, total, onNext, onBack, leagues = fallbackLeagues }: walkthroughStepSettingsProps) => {
	const shownLeagues = (leagues.length > 0 ? leagues : fallbackLeagues).slice(0, previewLeagueCount);
	const [sensitivity, setSensitivity] = useState(4);
	const [cooldown, setCooldown] = useState(defaultCooldownSecs);
	const [off, setOff] = useState<ReadonlySet<LeagueId>>(new Set());
	const [starred, setStarred] = useState<ReadonlySet<string>>(new Set());

	const toggleLeague = (league: LeagueId) => setOff(prev => {
		const next = new Set(prev);
		if (!next.delete(league)) next.add(league);
		return next;
	});
	const toggleStar = (id: string) => setStarred(prev => {
		const next = new Set(prev);
		if (!next.delete(id)) next.add(id);
		return next;
	});

	return (
		<div className='popup-container d-flex flex-column'>
			<FlowStepper step={step} total={total} className='pt-5 pb-3' />

			<div className='fw-bold fs-lg text-center mb-1 popup-step-title' role='heading' aria-level={1} tabIndex={-1} ref={focusStepTitle} data-step-title>{i18n.t('stepSettings.title')}</div>
			<div className='fg-secondary small text-center mb-5 lh-md'>
				{i18n.t('stepSettings.subtitle')}
			</div>

			<div className='d-flex flex-column gap-5 mb-5'>
				<SensitivitySlider value={sensitivity} onChange={setSensitivity} />
				<CooldownSlider value={cooldown} onChange={setCooldown} />
			</div>

			<PopupSectionTitle first>{i18n.t('setup.groupLeagues')}</PopupSectionTitle>
			<div className='league-toggle-grid mb-3'>
				{shownLeagues.map(id => {
					const league = leagueConfigs.find(config => config.id === id)!;
					return (
						<div key={id} className='league-toggle-row'>
							<div className='league-toggle-row-top'>
								<LeagueLogo league={league} logos={noLogos} />
								<ToggleSwitch id={`wt-league-${id}`} checked={!off.has(id)} onChange={() => toggleLeague(id)} aria-label={league.label} />
							</div>
							<label className='mb-0 league-toggle-label' htmlFor={`wt-league-${id}`}>
								<span className='d-block fw-semibold fg-body'>{league.label}</span>
							</label>
						</div>
					);
				})}
			</div>

			<PopupSectionTitle>{i18n.t('setup.groupFavorites')}</PopupSectionTitle>
			{demoFavoriteTeams.map(team => (
				<TeamPickerRow
					key={team.id}
					team={{ leagueId: 'nba', id: team.id, name: team.name, abbreviation: team.abbreviation, logo: team.logo }}
					isSelected={starred.has(team.id)}
					onToggle={() => toggleStar(team.id)}
				/>
			))}

			<p className='fg-secondary small lh-md mt-3'>
				{i18n.t('stepSettings.body')}
			</p>

			<div className='d-flex gap-3 mt-auto pt-5'>
				<button type='button' className='btn btn-solid theme-accent flex-grow-1' onClick={onBack}>
					<i className='bi bi-arrow-left' /> {i18n.t('stepSettings.back')}
				</button>
				<button type='button' className='btn btn-solid theme-primary flex-grow-1' onClick={onNext}>
					{i18n.t('stepSettings.next')} <i className='bi bi-arrow-right' />
				</button>
			</div>
		</div>
	);
};

export default walkthroughStepSettings;
