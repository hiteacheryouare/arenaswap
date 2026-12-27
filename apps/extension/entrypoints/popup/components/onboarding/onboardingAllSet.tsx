import { useMemo } from 'react';
import { i18n } from '#i18n';
import type { EspnTeamEntry } from '@arenaswap/sideline';
import { leagueConfigs, resolveLeagueLogoUrl } from '@arenaswap/core/constants';
import type { LeagueId, LeagueLogoMap } from '@arenaswap/core/types';
import useDocumentTheme from '@arenaswap/ui/src/components/useDocumentTheme';
import { fullLogoSrc } from '../../../../utils/theme';
import { teamsByKey } from '../../../../utils/cityPacks';
import CrestStack, { type stackedCrest } from '../crestStack';
import { toLeagueInitials } from '../leagueLogo';
import focusStepTitle from '../stepTitleFocus';

interface onboardingAllSetProps {
	leagues: readonly LeagueId[];
	favorites: readonly string[];
	teams: readonly EspnTeamEntry[];
	leagueLogos: LeagueLogoMap;
	onTakeTour: () => void;
	onJumpIn: () => void;
}

const onboardingAllSet = ({ leagues, favorites, teams, leagueLogos, onTakeTour, onJumpIn }: onboardingAllSetProps) => {
	const theme = useDocumentTheme();
	const crests = useMemo((): stackedCrest[] => {
		const byKey = teamsByKey(teams);
		const teamCrests = favorites.flatMap(key => {
			const team = byKey.get(key);
			return team ? [{ key, logo: team.logo, abbreviation: team.abbreviation ?? '' }] : [];
		});
		if (teamCrests.length > 0) return teamCrests;
		return leagueConfigs
			.filter(league => leagues.includes(league.id))
			.map(league => ({
				key: league.id,
				logo: resolveLeagueLogoUrl(league.id, leagueLogos[league.id], theme),
				abbreviation: toLeagueInitials(league),
			}));
	}, [favorites, teams, leagues, leagueLogos, theme]);

	return (
		<div className='popup-container d-flex flex-column'>
			<div className='onb-logo-wrap d-flex justify-content-center pt-7 pb-5'>
				<img
					src={fullLogoSrc(theme)}
					alt='ArenaSwap'
					className='arenaswap-logo'
				/>
			</div>
			<div className='onb-content-wrap d-flex flex-column flex-grow-1'>
				<div className='fw-bold lh-xs mb-1 fs-lg text-center popup-step-title' role='heading' aria-level={1} tabIndex={-1} ref={focusStepTitle} data-step-title>{i18n.t('onboarding.allSetTitle')}</div>
				<div className='fg-secondary small text-center lh-md mb-5'>
					{i18n.t('onboarding.allSetSubtitle')}
				</div>
				{crests.length > 0 && <CrestStack crests={crests} className='align-self-center' />}
				<div className='d-flex flex-column gap-3 mt-auto'>
					<button type='button' className='btn btn-solid theme-primary w-100' onClick={onTakeTour}>
						<i className='bi bi-play-fill' />
						{i18n.t('onboarding.takeTour')}
					</button>
					<button type='button' className='btn btn-outline theme-accent w-100' onClick={onJumpIn}>
						{i18n.t('onboarding.jumpIn')}
					</button>
				</div>
			</div>
		</div>
	);
};

export default onboardingAllSet;
