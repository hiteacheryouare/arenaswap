import { useRef, useState } from 'react';
import { i18n } from '#i18n';
import { fetchTeamsWithFailures } from '@arenaswap/sideline';
import type { EspnTeamEntry } from '@arenaswap/sideline';
import { parseFavoriteTeamKey, withTeamPackFollowed, withTeamPackUnfollowed } from '@arenaswap/core/constants';
import type { LeagueId, LeagueLogoMap, SportType, TeamPack } from '@arenaswap/core/types';
import useDocumentTheme from '@arenaswap/ui/src/components/useDocumentTheme';
import { leagueOrder, leaguesBySportType } from '../../../../utils/leagueOrder';
import { fullLogoSrc } from '../../../../utils/theme';
import OnboardingTabControl from './onboardingTabControl';
import OnboardingLeaguePicker from './onboardingLeaguePicker';
import OnboardingTeamPicker from './onboardingTeamPicker';
import focusStepTitle from '../stepTitleFocus';

interface onboardingViewProps {
	leagueLogos: LeagueLogoMap;
	onComplete: (leagues: LeagueId[], favorites: string[], teamPacks?: TeamPack[]) => void;
	onSave?: (leagues: LeagueId[], favorites: string[], teamPacks?: TeamPack[]) => void;
	onStartWalkthrough?: (leagues: LeagueId[], favorites: string[], teamPacks?: TeamPack[]) => void;
	startStep?: 1 | 2;
	onLeave?: () => void;
}

const defaultLeagues: LeagueId[] = ['nba', 'nfl', 'nhl', 'mlb'];

const onboardingView = ({ leagueLogos, onComplete, onSave, onStartWalkthrough, startStep = 1, onLeave }: onboardingViewProps) => {
	const [step, setStep] = useState<1 | 2 | 3 | 4>(startStep);
	const theme = useDocumentTheme();
	const [selectedLeagues, setSelectedLeagues] = useState<Set<LeagueId>>(() => new Set(defaultLeagues));
	const [selectedFavorites, setSelectedFavorites] = useState<Set<string>>(new Set());
	const [teamPacks, setTeamPacks] = useState<TeamPack[]>([]);
	const [teams, setTeams] = useState<EspnTeamEntry[]>([]);
	const [teamsLoading, setTeamsLoading] = useState(false);
	const [teamsError, setTeamsError] = useState(false);
	const [pendingLeagues, setPendingLeagues] = useState<LeagueId[]>([]);
	const [pendingFavorites, setPendingFavorites] = useState<string[]>([]);
	const [pendingTeamPacks, setPendingTeamPacks] = useState<TeamPack[]>([]);

	const onToggleLeague = (id: LeagueId) => {
		setSelectedLeagues(prev => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	};

	const onToggleSport = (sport: SportType, selectAll: boolean) => {
		const sportLeagues = leaguesBySportType[sport].map(l => l.id);
		setSelectedLeagues(prev => {
			const next = new Set(prev);
			for (const id of sportLeagues) {
				if (selectAll) next.add(id);
				else next.delete(id);
			}
			return next;
		});
	};

	const rosterRequestRef = useRef(0);

	const onNext = async () => {
		const request = ++rosterRequestRef.current;
		setStep(3);
		setTeams([]);
		setTeamsLoading(true);
		setTeamsError(false);
		try {
			const fetched = await fetchTeamsWithFailures([...selectedLeagues]);
			if (request === rosterRequestRef.current) {
				setTeams(fetched.teams);
				setTeamsError(fetched.failedLeagues.length > 0);
			}
		} catch {
			if (request === rosterRequestRef.current) setTeamsError(true);
		} finally {
			if (request === rosterRequestRef.current) setTeamsLoading(false);
		}
	};

	const onToggleFavorite = (key: string) => {
		setSelectedFavorites(prev => {
			const next = new Set(prev);
			if (next.has(key)) next.delete(key);
			else next.add(key);
			return next;
		});
	};

	const applyCities = (change: (lists: { favoriteTeamIds: string[]; rivalTeamIds: string[]; teamPacks: TeamPack[] }) => { favoriteTeamIds: string[]; teamPacks: TeamPack[] }) => {
		const next = change({ favoriteTeamIds: [...selectedFavorites], rivalTeamIds: [], teamPacks });
		setSelectedFavorites(new Set(next.favoriteTeamIds));
		setTeamPacks(next.teamPacks);
	};

	const onFollowCity = (marketId: string) => applyCities(lists => withTeamPackFollowed(lists, 'favorite', marketId));
	const onUnfollowCity = (marketId: string) => applyCities(lists => withTeamPackUnfollowed(lists, marketId));

	const finish = (withFavorites: boolean) => {
		const leagues = [...selectedLeagues].toSorted((a, b) => leagueOrder[a] - leagueOrder[b]);
		const fromCities = new Set(teamPacks.flatMap(pack => pack.offered));
		const favorites = withFavorites
			? [...selectedFavorites].filter(key => {
				const leagueId = parseFavoriteTeamKey(key)?.leagueId;
				return fromCities.has(key) || (leagueId !== undefined && selectedLeagues.has(leagueId));
			})
			: [];
		const packs = withFavorites ? teamPacks : [];
		if (startStep !== 1) {
			onComplete(leagues, favorites, packs);
			return;
		}
		onSave?.(leagues, favorites, packs);
		setPendingLeagues(leagues);
		setPendingFavorites(favorites);
		setPendingTeamPacks(packs);
		setStep(4);
	};

	return (
		<div className='popup-root'>
			<div className='popup-view-shell is-opening-view'>
				{step === 1 && (
					<OnboardingTabControl onNext={() => setStep(2)} />
				)}
				{step === 2 && (
					<OnboardingLeaguePicker
						selectedLeagues={selectedLeagues}
						leagueLogos={leagueLogos}
						onToggleLeague={onToggleLeague}
						onToggleSport={onToggleSport}
						onBack={() => (startStep === 1 ? setStep(1) : onLeave?.())}
						step={step - startStep + 1}
						totalSteps={4 - startStep}
						onNext={() => { void onNext(); }}
					/>
				)}
				{step === 3 && (
					<OnboardingTeamPicker
						teams={teams}
						isLoading={teamsLoading}
						hasError={teamsError}
						selectedFavorites={selectedFavorites}
						trackedLeagues={[...selectedLeagues]}
						teamPacks={teamPacks}
						onToggleFavorite={onToggleFavorite}
						onFollowCity={onFollowCity}
						onUnfollowCity={onUnfollowCity}
						onBack={() => setStep(2)}
						onRetry={() => { void onNext(); }}
						step={step - startStep + 1}
						totalSteps={4 - startStep}
						onSkip={() => finish(false)}
						onDone={() => finish(true)}
					/>
				)}
				{step === 4 && (
					<div className='popup-container d-flex flex-column'>
						<div className='onb-logo-wrap d-flex justify-content-center pt-7 pb-5'>
							<img
								src={fullLogoSrc(theme)}
								alt='ArenaSwap'
								className='arenaswap-logo'
							/>
						</div>
						<div className='onb-content-wrap d-flex flex-column'>
							<div className='fw-bold lh-xs mb-3 fs-xl text-center popup-step-title' role='heading' aria-level={1} tabIndex={-1} ref={focusStepTitle} data-step-title>{i18n.t('onboarding.allSetTitle')}</div>
							<div className='fg-secondary fs-md text-center mb-7 lh-md'>
								{i18n.t('onboarding.allSetSubtitle')}
							</div>
							<div className='d-flex flex-column gap-5 mt-auto'>
								<button
									type='button'
									className='btn btn-solid theme-primary w-100'
									onClick={() => onStartWalkthrough?.(pendingLeagues, pendingFavorites, pendingTeamPacks)}
								>
									<i className='bi bi-play-fill me-1' />
									{i18n.t('onboarding.takeTour')}
								</button>
								<button
									type='button'
									className='btn btn-outline theme-accent w-100'
									onClick={() => onComplete(pendingLeagues, pendingFavorites, pendingTeamPacks)}
								>
									{i18n.t('onboarding.jumpIn')}
								</button>
							</div>
						</div>
					</div>
				)}
			</div>
		</div>
	);
};

export default onboardingView;
