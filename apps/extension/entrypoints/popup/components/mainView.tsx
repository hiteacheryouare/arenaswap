import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';
import { i18n } from '#i18n';
import type { Browser } from 'wxt/browser';
import type {
	BackgroundState,
	Game,
	LeagueId,
	LeagueLogoMap,
	LeagueScheduleMap,
	MissingTab,
	PowerScoreResult,
	TabRegistration,
	UserPreferences,
} from '@arenaswap/core/types';
import { resolveTeamColorPair } from '@arenaswap/chromatic';
import { isHomeFirst } from '@arenaswap/core/constants';
import { LeagueSectionHeader, PopupHeader, PopupSectionTitle, PopupStatusNotice } from '@arenaswap/ui/src/components/popupChrome';
import GameCard from './gameCard';
import GameCardReveal from './gameCardReveal';
import PopupFooter from './popupFooter';
import ProTip, { useProTipRoll } from './proTip';
import useBannerSlots from '../useBannerSlots';
import EmptyGameState from './emptyGameState';
import GameListHeader from './gameListHeader';
import NoticeReveal from './noticeReveal';
import ReleaseNotesBanner from './releaseNotesBanner';
import ReviewPromptBanner from './reviewPromptBanner';
import SuggestBanner from './suggestBanner';
import MissingTabsBanner from './missingTabsBanner';
import UpcomingDayPager from './upcomingDayPager';
import GameSearchTitle from './gameSearchTitle';
import { offseasonReturnLine } from './leagueOffseasonLabel';
import LeagueMark from '@arenaswap/ui/src/components/leagueMark';
import { useDisplayLocale, useT } from '@arenaswap/ui/src/components/i18nContext';
import { seasonLabelText } from '@arenaswap/ui/src/components/gameCardShared';
import useReorderGlide from '@arenaswap/ui/src/components/useReorderGlide';
import useSlideDirection, { slideClassName } from '../useSlideDirection';
import useSectionArrivals from '../useSectionArrivals';
import { buildFinalComparator, buildLeagueRank, buildLiveComparator, buildUpcomingComparator, isInUpcomingWindow } from '../../../utils/gameOrdering';
import { groupByDate, groupByLeague, resolveSelectedDayIndex } from '../../../utils/gameGroups';
import { getRandomLoadingMessage } from '../../../utils/loadingMessages';
import { channelArrivals as arrivingChannelTabs, type ChannelArrival } from '../../../utils/channelRollover';
import type { BettingDisplayPrefs, WeatherDisplayPrefs } from './gameCardTypes';
import useRestoredScroll from '../useRestoredScroll';
import useGlowScrollFade from '../useGlowScrollFade';
import { prefetchOnIntent } from './prefetchIntent';
import { matchesGameQuery, type GameSearchLabels } from '../../../utils/gameSearch';
import { revealCutTotalMs, revealDelayMs, revealMaxCards, revealModeForIndex, type cardRevealPlan, type revealCut, type revealMode } from '../cardReveal';

const emptyScoreMap = new Map<string, PowerScoreResult>();
const emptyRevealOrder = new Map<string, number>();

const narrowToQuery = (games: Game[], query: string | null, labels: GameSearchLabels) => (query ? games.filter(game => matchesGameQuery(game, query, labels)) : games);

interface gameSectionProps {
	title: string;
	games: Game[];
	groupByLeague: boolean;
	scoreMap: Map<string, PowerScoreResult>;
	leagueLogos: LeagueLogoMap;
	favoriteTeamIds: Set<string>;
	onToggleFavoriteTeam: (leagueId: LeagueId, teamId: string) => void;
	gameBoosts: Record<string, number>;
	openTabs: Browser.tabs.Tab[];
	registry: TabRegistration[];
	standbyStreamTabId: number | null;
	onRegistryChange: (updated: TabRegistration[]) => void;
	formatTabLabel: (tab: Browser.tabs.Tab) => string;
	onOpenGameDetail: (gameId: string) => void;
	channelArrivals: ReadonlyMap<string, readonly ChannelArrival[]>;
	allGames: readonly Game[];
	bettingPrefs: BettingDisplayPrefs;
	weatherPrefs: WeatherDisplayPrefs;
	reveal: cardRevealPlan;
	heading?: ReactNode;
	afterTitle?: ReactNode;
	emptyMessage?: ReactNode;
	bodyKey?: string;
	bodyClassName?: string;
	dayNamedAbove?: boolean;
	first?: boolean;
	arriving?: boolean;
	onArrived?: () => void;
}

interface sectionCandidate {
	key: string;
	present: boolean;
	matched: boolean;
	props: Partial<gameSectionProps> & Pick<gameSectionProps, 'title' | 'games' | 'scoreMap'>;
}

interface mainViewProps {
	prefs: UserPreferences;
	prefsLoaded: boolean;
	isLoading: boolean;
	hasError: boolean;
	games: Game[];
	scores: PowerScoreResult[];
	leagueLogos: LeagueLogoMap;
	registry: TabRegistration[];
	favoriteTeamIds: Set<string>;
	gameBoosts: Record<string, number>;
	openTabs: Browser.tabs.Tab[];
	standbyStreamTabId?: number | null;
	onStandbyStream: boolean;
	heldSwitch?: BackgroundState['heldSwitch'];
	onOpenGameDetail: (gameId: string) => void;
	onOpenSetup: () => void;
	suggestionCount: number;
	onReviewSuggestions: () => void;
	onDismissSuggestions: () => void;
	onStartWalkthrough: () => void;
	onOpenGuide: () => void;
	onRefresh: () => unknown;
	showReviewPrompt: boolean;
	onToggleEnabled: () => void;
	onBossButton?: () => void;
	bossShortcut?: string;
	onDismissReviewPrompt: () => void;
	missingTabs: MissingTab[];
	onReopenMissingTabs: () => void;
	onDismissMissingTabs: () => void;
	onLeaveReview: () => void;
	releaseNotesVersion: string | null;
	onDismissReleaseNotes: () => void;
	onReadReleaseNotes: () => void;
	onToggleFavoriteTeam: (leagueId: LeagueId, teamId: string) => void;
	onRegistryChange: (updated: TabRegistration[]) => void;
	formatTabLabel: (tab: Browser.tabs.Tab) => string;
	scrollOffsetRef: RefObject<number>;
	selectedDayKey: string | null;
	onSelectDay: (dayKey: string | null) => void;
	searchQuery?: string | null;
	onSearchQueryChange?: (query: string | null) => void;
	revealMode?: revealMode;
	revealCut?: revealCut;
	revealSkipping?: boolean;
	leagueSchedules?: LeagueScheduleMap;
}

const gameSection = ({
	title,
	games,
	groupByLeague: grouped,
	scoreMap,
	leagueLogos,
	favoriteTeamIds,
	onToggleFavoriteTeam,
	gameBoosts,
	openTabs,
	registry,
	standbyStreamTabId,
	onRegistryChange,
	formatTabLabel,
	onOpenGameDetail,
	channelArrivals,
	allGames,
	bettingPrefs,
	weatherPrefs,
	reveal,
	heading,
	afterTitle,
	emptyMessage,
	bodyKey,
	bodyClassName,
	dayNamedAbove,
	first,
	arriving,
	onArrived,
}: gameSectionProps) => {
	const card = (game: Game) => (
		<div key={game.id} data-glide-key={game.id} {...prefetchOnIntent(game)}>
			<GameCardReveal
				game={game}
				mode={reveal.order.has(game.id) ? revealModeForIndex(reveal.mode, reveal.order.get(game.id)!) : 'none'}
				index={reveal.order.get(game.id) ?? 0}
				skipping={reveal.skipping}
				cut={reveal.cut}
			>
				<GameCard
					game={game}
					excitementResult={scoreMap.get(game.id)}
					favoriteTeamIds={favoriteTeamIds}
					onToggleFavoriteTeam={onToggleFavoriteTeam}
					gameBoosts={gameBoosts}
					openTabs={openTabs}
					registry={registry}
					standbyStreamTabId={standbyStreamTabId}
					onRegistryChange={onRegistryChange}
					formatTabLabel={formatTabLabel}
					onOpenGameDetail={onOpenGameDetail}
					channelArrivals={channelArrivals}
					games={allGames}
					bettingPrefs={bettingPrefs}
					weatherPrefs={weatherPrefs}
					dayNamedAbove={dayNamedAbove}
					leagueSlot={grouped ? undefined : <LeagueMark league={game.league} logos={leagueLogos} />}
				/>
			</GameCardReveal>
		</div>
	);

	return (
		<div
			className={`mt-3${arriving ? ' section-arriving' : ''}`}
			onAnimationEnd={event => {
				if (arriving && (event.target as Element).classList.contains('popup-section-title-text')) onArrived?.();
			}}
		>
			{heading ?? <PopupSectionTitle first={first}>{title}</PopupSectionTitle>}
			{afterTitle}
			<div key={bodyKey} className={bodyClassName}>
				{games.length === 0 && emptyMessage}
				{grouped
					? groupByLeague(games).map(({ league, games: leagueGames }) => (
						<div key={league}>
							<LeagueSectionHeader league={league} logos={leagueLogos} />
							{leagueGames.map(card)}
						</div>
					))
					: games.map(card)}
			</div>
		</div>
	);
};

const matchupLabel = (game: Game): string => {
	const [left, right] = isHomeFirst(game) ? [game.homeTeam, game.awayTeam] : [game.awayTeam, game.homeTeam];
	return `${left.abbreviation} ${i18n.t('gameCard.vs')} ${right.abbreviation}`;
};

const mainView = ({
	prefs,
	prefsLoaded,
	isLoading,
	hasError,
	games,
	scores,
	leagueLogos,
	registry,
	favoriteTeamIds,
	gameBoosts,
	openTabs,
	standbyStreamTabId = null,
	onStandbyStream,
	heldSwitch = null,
	onOpenGameDetail,
	onOpenSetup,
	suggestionCount,
	onReviewSuggestions,
	onDismissSuggestions,
	onStartWalkthrough,
	onOpenGuide,
	onBossButton,
	bossShortcut,
	onRefresh,
	showReviewPrompt,
	onToggleEnabled,
	onDismissReviewPrompt,
	missingTabs,
	onReopenMissingTabs,
	onDismissMissingTabs,
	onLeaveReview,
	releaseNotesVersion,
	onDismissReleaseNotes,
	onReadReleaseNotes,
	onToggleFavoriteTeam,
	onRegistryChange,
	formatTabLabel,
	scrollOffsetRef,
	selectedDayKey,
	onSelectDay,
	searchQuery = null,
	onSearchQueryChange = () => {},
	leagueSchedules,
	revealMode = 'none',
	revealCut = 'poster',
	revealSkipping = false,
}: mainViewProps) => {
	const heldGame = heldSwitch ? games.find(game => game.id === heldSwitch.gameId) : undefined;
	const scrollerRef = useRestoredScroll(scrollOffsetRef);
	const locale = useDisplayLocale();
	useReorderGlide(scrollerRef);
	const noLeaguesSelected = prefs.enabledLeagues.length === 0;
	const loadingMessage = useMemo(() => getRandomLoadingMessage(), []);
	const scoreByGameId = useMemo(() => new Map(scores.map(s => [s.gameId, s.total])), [scores]);
	const scoreMap = useMemo(() => new Map(scores.map(s => [s.gameId, s])), [scores]);
	const channelArrivals = useMemo(() => arrivingChannelTabs(games, registry), [games, registry]);
	const leagueRank = useMemo(() => buildLeagueRank(prefs.enabledLeagues), [prefs.enabledLeagues]);
	const grouped = prefs.groupByLeague;
	const revealScoresRef = useRef<Map<string, number> | null>(null);
	const sortScores = revealMode !== 'none' && revealScoresRef.current ? revealScoresRef.current : scoreByGameId;
	const sortGames = useMemo(
		() => buildLiveComparator(leagueRank, favoriteTeamIds, sortScores, grouped),
		[leagueRank, favoriteTeamIds, sortScores, grouped],
	);
	const sortUpcomingGames = useMemo(
		() => buildUpcomingComparator(leagueRank, favoriteTeamIds, grouped),
		[leagueRank, favoriteTeamIds, grouped],
	);
	const sortFinalGames = useMemo(
		() => buildFinalComparator(leagueRank, favoriteTeamIds, grouped, prefs.hideFinalScores),
		[leagueRank, favoriteTeamIds, grouped, prefs.hideFinalScores],
	);
	const openedAt = useMemo(() => new Date(), []);
	const liveGames = useMemo(() => games.filter(g => g.status === 'in'), [games]);
	const finalGames = useMemo(
		() => (prefs.keepFinalGames
			? games.filter(g => g.status === 'post').toSorted(sortFinalGames)
			: []),
		[games, prefs.keepFinalGames, sortFinalGames],
	);
	const upcomingGames = useMemo(
		() => games
			.filter(g => g.status === 'pre' && isInUpcomingWindow(g, prefs.upcomingGamesDays, openedAt))
			.toSorted(sortUpcomingGames),
		[games, sortUpcomingGames, prefs.upcomingGamesDays, openedAt],
	);
	const upcomingDays = useMemo(() => groupByDate(upcomingGames, locale), [upcomingGames, locale]);
	const selectedDayIndex = resolveSelectedDayIndex(upcomingDays, selectedDayKey);
	const selectedDay = upcomingDays[selectedDayIndex];
	const daySlide = slideClassName(useSlideDirection(selectedDayIndex));
	const [listShown, setListShown] = useState(!isLoading);
	useEffect(() => {
		if (!isLoading) setListShown(true);
	}, [isLoading]);
	const proTipRolled = useProTipRoll();
	const hasSlot = useBannerSlots({
		missingTabs: missingTabs.length > 0,
		suggestions: suggestionCount > 0,
		releaseNotes: !isLoading && !hasError && releaseNotesVersion !== null,
		reviewPrompt: !isLoading && !hasError && showReviewPrompt,
		proTip: proTipRolled && !isLoading && !noLeaguesSelected && prefs.proTipsEnabled,
	}, listShown);
	const registeredGameIds = useMemo(() => new Set(registry.map(r => r.gameId)), [registry]);
	const assignedLiveGames = useMemo(
		() => liveGames.filter(g => registeredGameIds.has(g.id)).toSorted(sortGames),
		[liveGames, registeredGameIds, sortGames],
	);
	const unassignedLiveGames = useMemo(
		() => liveGames.filter(g => !registeredGameIds.has(g.id)).toSorted(sortGames),
		[liveGames, registeredGameIds, sortGames],
	);
	const t = useT();
	const searchLabels = useMemo<GameSearchLabels>(() => ({
		seasonLabel: game => seasonLabelText(game, t, locale),
		postseasonTerms: i18n.t('main.gameSearchPostseasonTerms'),
	}), [t, locale]);
	const shownAssignedLiveGames = useMemo(() => narrowToQuery(assignedLiveGames, searchQuery, searchLabels), [assignedLiveGames, searchQuery, searchLabels]);
	const shownUnassignedLiveGames = useMemo(() => narrowToQuery(unassignedLiveGames, searchQuery, searchLabels), [unassignedLiveGames, searchQuery, searchLabels]);
	const shownDayGames = useMemo(() => narrowToQuery(selectedDay?.games ?? [], searchQuery, searchLabels), [selectedDay, searchQuery, searchLabels]);
	const shownFinalGames = useMemo(() => narrowToQuery(finalGames, searchQuery, searchLabels), [finalGames, searchQuery, searchLabels]);
	const searchFocusHandoffRef = useRef(false);

	const revealPlanRef = useRef<Map<string, number> | null>(null);
	const reveal = useMemo<cardRevealPlan>(() => {
		if (revealMode === 'none') return { mode: 'none', order: emptyRevealOrder, skipping: false, cut: revealCut };
		if (revealPlanRef.current) return { mode: revealMode, order: revealPlanRef.current, skipping: revealSkipping, cut: revealCut };
		const order = new Map<string, number>();
		const take = (list: Game[]) => list.forEach(game => order.set(game.id, order.size));
		take(assignedLiveGames);
		take(unassignedLiveGames);
		if (prefs.showUpcomingGames && selectedDay) take(selectedDay.games);
		take(finalGames);
		if (order.size > 0) {
			revealPlanRef.current = order;
			revealScoresRef.current = scoreByGameId;
		}
		return { mode: revealMode, order, skipping: revealSkipping, cut: revealCut };
	}, [revealMode, revealCut, revealSkipping, assignedLiveGames, unassignedLiveGames, prefs.showUpcomingGames, selectedDay, finalGames, scoreByGameId]);

	const [footerEntrance] = useState(revealMode === 'none' ? 'fade' : 'stack');
	const revealedCardCount = Math.min(reveal.order.size, revealMaxCards);
	const footerHoldMs = reveal.mode === 'none' || reveal.skipping || revealedCardCount === 0
		? 0
		: revealDelayMs(revealedCardCount - 1, reveal.mode) + revealCutTotalMs(reveal.mode, reveal.cut);

	const topLiveGame = assignedLiveGames[0] ?? unassignedLiveGames[0];
	const glowPair = topLiveGame ? resolveTeamColorPair(topLiveGame.awayTeam, topLiveGame.homeTeam, '#dee2e6', '#dee2e6') : ['transparent', 'transparent'];
	const glow = topLiveGame && isHomeFirst(topLiveGame) ? [glowPair[1], glowPair[0]] : glowPair;
	const glowBloomMsRef = useRef<number | null>(null);
	if (glowBloomMsRef.current === null && topLiveGame && !isLoading) {
		const index = reveal.order.get(topLiveGame.id);
		glowBloomMsRef.current = reveal.mode !== 'none' && !reveal.skipping && index !== undefined && index < revealMaxCards
			? revealDelayMs(index, reveal.mode) + revealCutTotalMs(reveal.mode, reveal.cut)
			: -1;
	}
	const glowBloomMs = glowBloomMsRef.current ?? -1;
	useGlowScrollFade(scrollerRef);

	const showNoGames = !isLoading && !hasError && !noLeaguesSelected && liveGames.length === 0
		&& finalGames.length === 0
		&& (!prefs.showUpcomingGames || upcomingGames.length === 0);
	const offseasonLine = useMemo(
		() => (showNoGames && leagueSchedules ? offseasonReturnLine(prefs.enabledLeagues, leagueSchedules, Date.now()) : null),
		[showNoGames, leagueSchedules, prefs.enabledLeagues],
	);

	const bettingPrefs: BettingDisplayPrefs = {
		bettingEnabled: prefs.bettingEnabled,
	};
	const weatherPrefs: WeatherDisplayPrefs = {
		temperatureUnit: prefs.temperatureUnit,
	};

	const sectionShared = {
		groupByLeague: grouped,
		leagueLogos,
		favoriteTeamIds,
		onToggleFavoriteTeam,
		gameBoosts,
		openTabs,
		registry,
		standbyStreamTabId,
		onRegistryChange,
		formatTabLabel,
		onOpenGameDetail,
		channelArrivals,
		allGames: games,
		bettingPrefs,
		weatherPrefs,
		reveal,
	};

	const sectionCandidates: sectionCandidate[] = [];
	if (!isLoading && !noLeaguesSelected) {
		sectionCandidates.push(
			{ key: 'active', present: assignedLiveGames.length > 0, matched: shownAssignedLiveGames.length > 0, props: { title: i18n.t('main.sectionActiveLiveTabs'), games: shownAssignedLiveGames, scoreMap } },
			{ key: 'other', present: unassignedLiveGames.length > 0, matched: shownUnassignedLiveGames.length > 0, props: { title: i18n.t('main.sectionOtherLiveGames'), games: shownUnassignedLiveGames, scoreMap } },
		);
		if (prefs.showUpcomingGames && selectedDay) {
			sectionCandidates.push({
				key: 'upNext',
				present: true,
				matched: true,
				props: {
					title: i18n.t('main.sectionUpNext'),
					games: shownDayGames,
					scoreMap: emptyScoreMap,
					dayNamedAbove: true,
					bodyKey: selectedDay.key,
					bodyClassName: daySlide,
					afterTitle: (
						<UpcomingDayPager
							dayLabel={selectedDay.dateLabel}
							index={selectedDayIndex}
							total={upcomingDays.length}
							onSelect={index => onSelectDay(upcomingDays[index]?.key ?? null)}
						/>
					),
					emptyMessage: (
						<div className='game-search-empty' data-testid='game-search-empty'>
							{i18n.t('main.gameSearchNoMatch', { query: searchQuery?.trim() ?? '' })}
						</div>
					),
				},
			});
		}
		sectionCandidates.push({ key: 'final', present: finalGames.length > 0, matched: shownFinalGames.length > 0, props: { title: i18n.t('main.sectionFinal'), games: shownFinalGames, scoreMap: emptyScoreMap } });
	}
	const matchedSections = sectionCandidates.filter(section => section.matched);
	const nothingMatchedSection = matchedSections.length === 0 ? sectionCandidates.find(section => section.present) : undefined;
	const shownSections = nothingMatchedSection
		? [{
			...nothingMatchedSection,
			props: {
				...nothingMatchedSection.props,
				emptyMessage: (
					<div className='game-search-empty' data-testid='game-search-empty'>
						{i18n.t('main.gameSearchNoMatchAnywhere', { query: searchQuery?.trim() ?? '' })}
					</div>
				),
			},
		}]
		: matchedSections;
	const sectionArrivals = useSectionArrivals(
		sectionCandidates.filter(section => section.present).map(section => section.key),
		listShown && prefsLoaded,
	);

	return (
		<div
			ref={scrollerRef}
			className={`popup-container d-flex flex-column${glowBloomMs >= 0 ? ' is-glow-blooming' : ''}${revealSkipping ? ' is-glow-skipping' : ''}`}
			style={{ '--glow-left': glow[0], '--glow-right': glow[1], '--glow-bloom-delay': `${Math.max(0, glowBloomMs)}ms` } as CSSProperties}
		>
			<div className='popup-glow' aria-hidden='true' />
			<PopupHeader
				scroller={scrollerRef}
				enabled={prefs.enabled}
				prefsLoaded={prefsLoaded}
				onToggleEnabled={onToggleEnabled}
				onOpenSettings={onOpenSetup}
				onStartTour={onStartWalkthrough}
				onOpenGuide={onOpenGuide}
				onBossButton={onBossButton}
				bossShortcut={bossShortcut}
			/>

			<GameListHeader isLoading={isLoading} hasError={hasError} loadingMessage={loadingMessage} onRefresh={onRefresh} />

			<NoticeReveal show={hasSlot('missingTabs')} animate={listShown}>
				<MissingTabsBanner missingTabs={missingTabs} onReopen={onReopenMissingTabs} onDismiss={onDismissMissingTabs} />
			</NoticeReveal>
			<NoticeReveal show={hasSlot('suggestions')} animate={listShown}>
				<SuggestBanner
					count={suggestionCount}
					onReview={onReviewSuggestions}
					onDismiss={onDismissSuggestions}
				/>
			</NoticeReveal>
			<NoticeReveal show={hasSlot('releaseNotes')} animate={listShown}>
				{releaseNotesVersion !== null && (
					<ReleaseNotesBanner version={releaseNotesVersion} onDismiss={onDismissReleaseNotes} onReadNotes={onReadReleaseNotes} />
				)}
			</NoticeReveal>
			<NoticeReveal show={hasSlot('reviewPrompt')} animate={listShown}>
				<ReviewPromptBanner onDismiss={onDismissReviewPrompt} onLeaveReview={onLeaveReview} />
			</NoticeReveal>

			<NoticeReveal show={onStandbyStream} animate={listShown}>
				<PopupStatusNotice icon='bi-broadcast' testId='standby-banner'>{i18n.t('main.onStandbyStream')}</PopupStatusNotice>
			</NoticeReveal>

			<NoticeReveal show={Boolean(heldGame && heldSwitch)} animate={listShown}>
				{heldGame && heldSwitch && (
					<PopupStatusNotice icon='bi-pause-circle' testId='held-switch-banner'>
						{i18n.t(`main.heldSwitch.${heldSwitch.sport}`, { game: matchupLabel(heldGame) })}
					</PopupStatusNotice>
				)}
			</NoticeReveal>

			<EmptyGameState
				noLeaguesSelected={!isLoading && noLeaguesSelected}
				noGames={showNoGames}
				onOpenSetup={onOpenSetup}
				onRefresh={onRefresh}
				offseasonLine={offseasonLine}
			/>

			{hasSlot('proTip') && <ProTip context='main' chance={1} />}
			{shownSections.map(({ key, props }, index) => (
				<Fragment key={key}>
					{gameSection({
						...sectionShared,
						...props,
						first: index === 0,
						arriving: sectionArrivals.arriving.has(key),
						onArrived: () => sectionArrivals.settle(key),
						heading: index === 0
							? <GameSearchTitle title={props.title} focusHandoffRef={searchFocusHandoffRef} query={searchQuery} onQueryChange={onSearchQueryChange} first />
							: undefined,
					})}
				</Fragment>
			))}

			<PopupFooter ready={listShown} holdMs={footerHoldMs} entrance={footerEntrance} />
		</div>
	);
};

export default mainView;
