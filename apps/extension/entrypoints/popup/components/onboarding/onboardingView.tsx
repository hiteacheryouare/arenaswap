import { useRef, useState } from 'react';
import { fetchTeamsWithFailures } from '@arenaswap/sideline';
import type { EspnTeamEntry } from '@arenaswap/sideline';
import { parseFavoriteTeamKey, withTeamPackFollowed, withTeamPackUnfollowed } from '@arenaswap/core/constants';
import type { LeagueId, LeagueLogoMap, SportType, TeamPack } from '@arenaswap/core/types';
import { leagueOrder, leaguesBySportType } from '../../../../utils/leagueOrder';
import useSlideDirection, { slideClassName } from '../../useSlideDirection';
import celebrate from '../../celebrate';
import OnboardingTabControl from './onboardingTabControl';
import OnboardingLeaguePicker from './onboardingLeaguePicker';
import OnboardingTeamPicker from './onboardingTeamPicker';
import OnboardingAllSet from './onboardingAllSet';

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
	const slide = slideClassName(useSlideDirection(step));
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

	const finish = () => {
		const leagues = [...selectedLeagues].toSorted((a, b) => leagueOrder[a] - leagueOrder[b]);
		const fromCities = new Set(teamPacks.flatMap(pack => pack.offered));
		const favorites = [...selectedFavorites].filter(key => {
			const leagueId = parseFavoriteTeamKey(key)?.leagueId;
			return fromCities.has(key) || (leagueId !== undefined && selectedLeagues.has(leagueId));
		});
		if (startStep !== 1) {
			onComplete(leagues, favorites, teamPacks);
			return;
		}
		onSave?.(leagues, favorites, teamPacks);
		setPendingLeagues(leagues);
		setPendingFavorites(favorites);
		setPendingTeamPacks(teamPacks);
		setStep(4);
		void celebrate();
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
						className={slide}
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
						onDone={finish}
						className={slide}
					/>
				)}
				{step === 4 && (
					<OnboardingAllSet
						leagues={pendingLeagues}
						favorites={pendingFavorites}
						teams={teams}
						leagueLogos={leagueLogos}
						onTakeTour={() => onStartWalkthrough?.(pendingLeagues, pendingFavorites, pendingTeamPacks)}
						onJumpIn={() => onComplete(pendingLeagues, pendingFavorites, pendingTeamPacks)}
					/>
				)}
			</div>
		</div>
	);
};

export default onboardingView;
