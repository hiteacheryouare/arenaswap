import type { ReactNode } from 'react';
import { i18n } from '#i18n';
import { isCollegeLeagueId } from '@arenaswap/core/constants';
import type { CollegeLeagueId, LeagueId, LeagueLogoMap, SportType } from '@arenaswap/core/types';
import ToggleSwitch from '@arenaswap/ui/src/components/toggleSwitch';
import LeagueLogo, { type leagueConfig } from './leagueLogo';
import { sportTypeLabels, sportTypeOrder } from '../popupHelpers';
import { leaguesBySportType } from '../../../utils/leagueOrder';

interface leagueToggleGroupsProps {
	enabledLeagues: ReadonlySet<LeagueId>;
	leagueLogos: LeagueLogoMap;
	onToggleSport: (sport: SportType, selectAll: boolean) => void;
	onToggleLeague: (leagueId: LeagueId) => void;
	idPrefix: string;
	disabled?: boolean;
	leagueNote?: (league: leagueConfig) => string | null | undefined;
	renderCollegeLabel?: (leagueId: CollegeLeagueId, label: string, labelBody: ReactNode) => ReactNode;
}

const sportTypes = (Object.keys(sportTypeOrder) as SportType[]).toSorted((a, b) => sportTypeOrder[a] - sportTypeOrder[b]);

const leagueToggleGroups = ({
	enabledLeagues, leagueLogos, onToggleSport, onToggleLeague, idPrefix, disabled = false, leagueNote, renderCollegeLabel,
}: leagueToggleGroupsProps) => (
	<>
		{sportTypes.map(sportType => {
			const leagues = leaguesBySportType[sportType];
			const allSelected = leagues.every(l => enabledLeagues.has(l.id));
			return (
				<div key={sportType} className='league-toggle-group'>
					<div className='d-flex align-items-center justify-content-between'>
						<div className='fw-semibold fg-secondary setting-toggle-label'>{sportTypeLabels[sportType]}</div>
						<button
							type='button'
							id={`${idPrefix}-all-${sportType}`}
							className='btn btn-outline theme-accent btn-sm px-3 py-0 small'
							onClick={() => onToggleSport(sportType, !allSelected)}
							disabled={disabled}
						>
							{allSelected ? i18n.t('setup.selectNone') : i18n.t('setup.selectAll')}
						</button>
					</div>
					<div className='league-toggle-grid'>
						{leagues.map(league => {
							const id = `${idPrefix}-${league.id}`;
							const note = leagueNote?.(league);
							const labelBody = (
								<>
									<span className='d-block fw-semibold fg-body'>{league.label}</span>
									{note && <span className='d-block fg-secondary league-offseason'>{note}</span>}
								</>
							);
							const leagueId = league.id;
							const collegeLabel = isCollegeLeagueId(leagueId) ? renderCollegeLabel?.(leagueId, league.label, labelBody) : undefined;
							return (
								<div key={league.id} className='league-toggle-row'>
									<div className='league-toggle-row-top'>
										<LeagueLogo league={league} logos={leagueLogos} />
										<ToggleSwitch
											id={id}
											checked={enabledLeagues.has(league.id)}
											onChange={() => onToggleLeague(league.id)}
											disabled={disabled}
											aria-label={collegeLabel ? league.label : undefined}
										/>
									</div>
									{collegeLabel ?? <label className='mb-0 league-toggle-label' htmlFor={id}>{labelBody}</label>}
								</div>
							);
						})}
					</div>
				</div>
			);
		})}
	</>
);

export default leagueToggleGroups;
