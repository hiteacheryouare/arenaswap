import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';
import { i18n } from '#i18n';
import type { Browser } from 'wxt/browser';
import type {
	BackgroundState,
	Game,
	LeagueId,
	LeagueLogoMap,
	LeagueScheduleMap,
	PowerScoreResult,
	TabRegistration,
	UserPreferences,
} from '@arenaswap/core/types';
import { resolveTeamColorPair } from '@arenaswap/chromatic';
import { isHomeFirst } from '@arenaswap/core/constants';
import { LeagueSectionHeader, PopupHeader, PopupSectionTitle } from '@arenaswap/ui/src/components/popupChrome';
import GameCard from './gameCard';
import GameCardReveal from './gameCardReveal';
import PopupFooter from './popupFooter';
import ProTip from './proTip';
import EmptyGameState from './emptyGameState';
import GameListHeader from './gameListHeader';
import NoticeReveal from './noticeReveal';
import ReviewPromptBanner from './reviewPromptBanner';
import SuggestBanner from './suggestBanner';
import UpcomingDayPager from './upcomingDayPager';
import UpcomingSearchTitle from './upcomingSearchTitle';
import { offseasonReturnLine } from './leagueOffseasonLabel';
import LeagueMark from '@arenaswap/ui/src/components/leagueMark';
import { useDisplayLocale } from '@arenaswap/ui/src/components/i18nContext';
import useReorderGlide from '@arenaswap/ui/src/components/useReorderGlide';
import useSlideDirection, { slideClassName } from '../useSlideDirection';
import { buildFinalComparator, buildLeagueRank, buildLiveComparator, buildUpcomingComparator, isInUpcomingWindow } from '../../../utils/gameOrdering';
import { groupByDate, groupByLeague, resolveSelectedDayIndex } from '../../../utils/gameGroups';
import { getRandomLoadingMessage } from '../../../utils/loadingMessages';
import type { BettingDisplayPrefs, WeatherDisplayPrefs } from './gameCardTypes';
import useRestoredScroll from '../useRestoredScroll';
import useGlowScrollFade from '../useGlowScrollFade';
import { prefetchOnIntent } from './prefetchIntent';
import { matchesGameQuery } from '../../../utils/gameSearch';
import { revealCutTotalMs, revealDelayMs, revealMaxCards, revealModeForIndex, type cardRevealPlan, type revealCut, type revealMode } from '../cardReveal';

const emptyScoreMap = new Map<string, PowerScoreResult>();
const emptyRevealOrder = new Map<string, number>();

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
	onLeaveReview: () => void;
	onToggleFavoriteTeam: (leagueId: LeagueId, teamId: string) => void;
	onRegistryChange: (updated: TabRegistration[]) => void;
	formatTabLabel: (tab: Browser.tabs.Tab) => string;
	scrollOffsetRef: RefObject<number>;
	selectedDayKey: string | null;
	onSelectDay: (dayKey: string | null) => void;
	upcomingQuery?: string | null;
	onUpcomingQueryChange?: (query: string | null) => void;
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
					bettingPrefs={bettingPrefs}
					weatherPrefs={weatherPrefs}
					dayNamedAbove={dayNamedAbove}
					leagueSlot={grouped ? undefined : <LeagueMark league={game.league} logos={leagueLogos} />}
				/>
			</GameCardReveal>
		</div>
	);

	return (
		<div className='mt-3'>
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
	onLeaveReview,
	onToggleFavoriteTeam,
	onRegistryChange,
	formatTabLabel,
	scrollOffsetRef,
	selectedDayKey,
	onSelectDay,
	upcomingQuery = null,
	onUpcomingQueryChange = () => {},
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
		() => buildFinalComparator(leagueRank, favoriteTeamIds, grouped),
		[leagueRank, favoriteTeamIds, grouped],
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
	const shownDayGames = useMemo(
		() => (upcomingQuery ? selectedDay?.games.filter(game => matchesGameQuery(game, upcomingQuery)) : selectedDay?.games) ?? [],
		[selectedDay, upcomingQuery],
	);
	const [listShown, setListShown] = useState(!isLoading);
	useEffect(() => {
		if (!isLoading) setListShown(true);
	}, [isLoading]);
	const registeredGameIds = useMemo(() => new Set(registry.map(r => r.gameId)), [registry]);
	const assignedLiveGames = useMemo(
		() => liveGames.filter(g => registeredGameIds.has(g.id)).toSorted(sortGames),
		[liveGames, registeredGameIds, sortGames],
	);
	const unassignedLiveGames = useMemo(
		() => liveGames.filter(g => !registeredGameIds.has(g.id)).toSorted(sortGames),
		[liveGames, registeredGameIds, sortGames],
	);
	const upNextFirst = assignedLiveGames.length === 0 && unassignedLiveGames.length === 0;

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

			<NoticeReveal show={suggestionCount > 0} animate={listShown}>
				<SuggestBanner
					count={suggestionCount}
					onReview={onReviewSuggestions}
					onDismiss={onDismissSuggestions}
				/>
			</NoticeReveal>
			<NoticeReveal show={!isLoading && !hasError && showReviewPrompt && suggestionCount === 0} animate={listShown}>
				<ReviewPromptBanner onDismiss={onDismissReviewPrompt} onLeaveReview={onLeaveReview} />
			</NoticeReveal>

			<NoticeReveal show={onStandbyStream} animate={listShown}>
				<div className='alert popup-notice theme-info align-items-center gap-3' role='status' data-testid='standby-banner'>
					<i className='bi bi-broadcast popup-notice-icon flex-shrink-0' aria-hidden='true' />
					<span>{i18n.t('main.onStandbyStream')}</span>
				</div>
			</NoticeReveal>

			<NoticeReveal show={Boolean(heldGame && heldSwitch)} animate={listShown}>
				{heldGame && heldSwitch && (
					<div className='alert popup-notice theme-info align-items-center gap-3' role='status' data-testid='held-switch-banner'>
						<i className='bi bi-pause-circle popup-notice-icon flex-shrink-0' aria-hidden='true' />
						<span>{i18n.t(`main.heldSwitch.${heldSwitch.sport}`, { game: matchupLabel(heldGame) })}</span>
					</div>
				)}
			</NoticeReveal>

			<EmptyGameState
				noLeaguesSelected={!isLoading && noLeaguesSelected}
				noGames={showNoGames}
				onOpenSetup={onOpenSetup}
				onRefresh={onRefresh}
				offseasonLine={offseasonLine}
			/>

			{!isLoading && !noLeaguesSelected && prefs.proTipsEnabled && <ProTip context='main' />}
			{!isLoading && !noLeaguesSelected && assignedLiveGames.length > 0 && gameSection({ title: i18n.t('main.sectionActiveLiveTabs'), games: assignedLiveGames, groupByLeague: grouped, scoreMap, leagueLogos, favoriteTeamIds, onToggleFavoriteTeam, gameBoosts, openTabs, registry, standbyStreamTabId, onRegistryChange, formatTabLabel, onOpenGameDetail, bettingPrefs, weatherPrefs, reveal, first: true })}
			{!isLoading && !noLeaguesSelected && unassignedLiveGames.length > 0 && gameSection({ title: i18n.t('main.sectionOtherLiveGames'), games: unassignedLiveGames, groupByLeague: grouped, scoreMap, leagueLogos, favoriteTeamIds, onToggleFavoriteTeam, gameBoosts, openTabs, registry, standbyStreamTabId, onRegistryChange, formatTabLabel, onOpenGameDetail, bettingPrefs, weatherPrefs, reveal, first: assignedLiveGames.length === 0 })}
			{!isLoading && !noLeaguesSelected && prefs.showUpcomingGames && selectedDay && gameSection({
				title: i18n.t('main.sectionUpNext'),
				heading: <UpcomingSearchTitle query={upcomingQuery} onQueryChange={onUpcomingQueryChange} first={upNextFirst} />,
				games: shownDayGames,
				groupByLeague: grouped,
				scoreMap: emptyScoreMap,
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
				bettingPrefs,
				weatherPrefs,
				reveal,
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
					<div className='upcoming-search-empty' data-testid='upcoming-search-empty'>
						{i18n.t('main.upcomingSearchNoMatch', { query: upcomingQuery?.trim() ?? '' })}
					</div>
				),
				first: upNextFirst,
			})}

			{!isLoading && !noLeaguesSelected && finalGames.length > 0 && gameSection({
				title: i18n.t('main.sectionFinal'),
				games: finalGames,
				groupByLeague: grouped,
				scoreMap: emptyScoreMap,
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
				bettingPrefs,
				weatherPrefs,
				reveal,
				first: upNextFirst && !(prefs.showUpcomingGames && selectedDay),
			})}

			<PopupFooter ready={listShown} holdMs={footerHoldMs} entrance={footerEntrance} />
		</div>
	);
};

export default mainView;
