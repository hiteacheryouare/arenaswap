import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Game, LeagueId, ResolvedTheme, SportType } from '@arenaswap/core/types';
import type { Bracket } from '@arenaswap/sideline';
import { motionDuration } from '@arenaswap/ui/src/motion';
import DetailTabs from '../detailTabs';
import BracketCard from './bracketCard';
import BracketRounds, { type bracketTrackRound } from './bracketRounds';
import { roundLabelsOf, sectionLabel } from './bracketLabels';
import {
	clampWindow,
	findGameSpot,
	isTitleRound,
	layoutSection,
	openableGameId,
	openingWindow,
	scrollTopToReveal,
	snapWindow,
	trackLineCount,
	type bracketWindow,
} from '../../../../utils/bracketLayout';
import { withHiddenGames, withLiveGames } from '../../../../utils/bracketLive';

interface bracketBodyProps {
	bracket: Bracket;
	focusGameId: string;
	games: readonly Game[];
	hiddenGameIds?: readonly string[];
	favoriteTeamIds: ReadonlySet<string>;
	league: LeagueId;
	sportType: SportType;
	theme: ResolvedTheme;
	onOpenGame: (gameId: string) => void;
}

const cardSurface: Record<ResolvedTheme, string> = { dark: '#161b22', light: '#f3f5f8' };
const popupWidth = 320;
const noHiddenGames: readonly string[] = [];
const settleMs = motionDuration.base + 30;
const tabId = (id: string) => `bk-tab-${id}`;
const paneId = (id: string) => `bk-pane-${id}`;

const insetOf = (field: HTMLElement) => -Number.parseFloat(getComputedStyle(field).marginLeft) || 12;

const bracketBody = ({ bracket, focusGameId, games, hiddenGameIds = noHiddenGames, favoriteTeamIds, league, sportType, theme, onOpenGame }: bracketBodyProps) => {
	const [opening] = useState(() => {
		const spot = findGameSpot(bracket, focusGameId);
		const section = spot?.section ?? 0;
		const rounds = bracket.sections[section]?.rounds.length ?? 1;
		return { spot, section, range: spot ? openingWindow(spot.round, rounds) : clampWindow({ start: 0, span: 2 }, rounds) };
	});
	const [sectionIndex, setSectionIndex] = useState(opening.section);
	const [range, setRange] = useState<bracketWindow>(opening.range);
	const [settling, setSettling] = useState(false);
	const [field, setField] = useState({ width: popupWidth, inset: 12 });
	const fieldRef = useRef<HTMLDivElement>(null);
	const tabsRef = useRef<HTMLDivElement>(null);
	const rangeRef = useRef(range);
	const hasRevealed = useRef(false);
	const settleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

	const section = bracket.sections[sectionIndex] ?? bracket.sections[0]!;
	const roundCount = section.rounds.length;
	const liveBracket = useMemo(
		() => withHiddenGames(withLiveGames(bracket, games), new Set(hiddenGameIds)),
		[bracket, games, hiddenGameIds],
	);
	const liveSection = liveBracket.sections[sectionIndex] ?? liveBracket.sections[0]!;
	const layout = layoutSection(liveSection.rounds, range, field.width, field.inset);
	const knownGameIds = useMemo(() => new Set(games.map(game => game.id)), [games]);

	const trackRounds = useMemo<bracketTrackRound[]>(() => {
		const labels = roundLabelsOf(bracket.kind, section.rounds.map(round => round.key));
		return section.rounds.map((round, index) => ({
			label: labels[index]!,
			lines: trackLineCount(round.matchups.length),
			trophy: isTitleRound(round.key),
		}));
	}, [bracket.kind, section]);

	const commit = (next: bracketWindow) => {
		setRange(next);
		setSettling(true);
		clearTimeout(settleTimer.current);
		settleTimer.current = setTimeout(() => setSettling(false), settleMs);
	};

	useLayoutEffect(() => {
		rangeRef.current = range;
	}, [range]);

	useEffect(() => () => clearTimeout(settleTimer.current), []);

	useLayoutEffect(() => {
		const element = fieldRef.current;
		if (!element) return;
		const measure = () => setField({ width: element.getBoundingClientRect().width || popupWidth, inset: insetOf(element) });
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	}, [sectionIndex]);

	useLayoutEffect(() => {
		const element = fieldRef.current;
		const shell = element?.closest<HTMLElement>('.popup-container');
		const spot = opening.spot;
		if (hasRevealed.current || !shell || !element || !spot) return;
		const box = layoutSection(bracket.sections[spot.section]!.rounds, opening.range, element.getBoundingClientRect().width, insetOf(element)).cards[spot.round]?.[spot.matchup];
		if (!box) return;
		hasRevealed.current = true;
		const shellTop = shell.getBoundingClientRect().top;
		const fieldTop = element.getBoundingClientRect().top - shellTop + shell.scrollTop;
		const rounds = shell.querySelector<HTMLElement>('.bk-rounds');
		const bar = shell.querySelector<HTMLElement>('.game-detail-header');
		const coveredTop = (bar?.offsetHeight ?? 0) + (rounds?.offsetHeight ?? 0);
		const next = scrollTopToReveal({ top: fieldTop + box.top, height: box.height }, { scrollTop: shell.scrollTop, height: shell.clientHeight, coveredTop });
		if (next !== null) shell.scrollTop = next;
	}, [bracket, opening]);

	useEffect(() => {
		const element = fieldRef.current;
		if (!element) return;
		let wheelTimer: ReturnType<typeof setTimeout> | undefined;
		const onWheel = (event: WheelEvent) => {
			if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
			event.preventDefault();
			const current = rangeRef.current;
			const inner = element.getBoundingClientRect().width - 2 * insetOf(element);
			setRange(clampWindow({ start: current.start + event.deltaX / (inner / current.span), span: current.span }, roundCount));
			clearTimeout(wheelTimer);
			wheelTimer = setTimeout(() => commit(snapWindow(rangeRef.current, roundCount)), 140);
		};
		element.addEventListener('wheel', onWheel, { passive: false });
		return () => {
			clearTimeout(wheelTimer);
			element.removeEventListener('wheel', onWheel);
		};
	});

	useEffect(() => {
		const wrapper = tabsRef.current;
		if (!wrapper) return;
		const onShown = (event: Event) => {
			const id = (event.target as HTMLElement).id;
			const index = bracket.sections.findIndex(candidate => tabId(candidate.id) === id);
			if (index < 0) return;
			setSectionIndex(index);
			setRange(current => snapWindow(current, bracket.sections[index]!.rounds.length));
		};
		wrapper.addEventListener('shown.bs.tab', onShown);
		return () => wrapper.removeEventListener('shown.bs.tab', onShown);
	}, [bracket]);

	const content = (
		<>
			<BracketRounds rounds={trackRounds} range={range} settling={settling} onPreview={setRange} onCommit={commit} />
			<div
				ref={fieldRef}
				className={`bk-field is-${layout.tier}${settling ? ' is-settling' : ''}`}
				style={{ height: layout.height }}
			>
				{liveSection.rounds.map((round, r) => round.matchups.map((matchup, index) => (
					<BracketCard
						key={matchup.id}
						matchup={matchup}
						box={layout.cards[r]![index]!}
						tier={layout.tier}
						stacked={layout.stacked}
						surface={cardSurface[theme]}
						league={league}
						sportType={sportType}
						favoriteTeamIds={favoriteTeamIds}
						gameId={openableGameId(matchup, knownGameIds)}
						onOpenGame={onOpenGame}
					/>
				)))}
				{layout.links.map(link => (
					<span key={`${link.round}-${link.index}`} aria-hidden='true'>
						<span className='bk-link' style={{ left: link.left, top: link.top, width: link.width, height: link.height, opacity: link.opacity }} />
						<span className='bk-stub' style={{ left: link.stubLeft, top: link.stubTop, width: link.stubWidth, opacity: link.opacity }} />
					</span>
				))}
			</div>
		</>
	);

	if (bracket.sections.length < 2) return content;

	return (
		<>
			<div ref={tabsRef}>
				<DetailTabs
					tabs={bracket.sections.map(candidate => ({ id: candidate.id, label: sectionLabel(candidate) }))}
					tabId={tabId}
					paneId={paneId}
					activeId={bracket.sections[opening.section]!.id}
				/>
			</div>
			<div className='tab-content'>
				{bracket.sections.map((candidate, index) => (
					<div
						key={candidate.id}
						id={paneId(candidate.id)}
						className={`tab-pane tab-pane-instant${index === opening.section ? ' show active' : ''}`}
						role='tabpanel'
						aria-labelledby={tabId(candidate.id)}
					>
						{index === sectionIndex && content}
					</div>
				))}
			</div>
		</>
	);
};

export default bracketBody;
