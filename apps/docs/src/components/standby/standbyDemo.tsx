import { useEffect, useMemo, useRef, useState } from 'react';
import type { LeagueId } from '@arenaswap/core/types';
import Crest from '@arenaswap/ui/src/components/crest';
import GameCard from '@arenaswap/ui/src/components/gameCard';
import LeagueMark from '@arenaswap/ui/src/components/leagueMark';
import { PopupHeader, PopupSectionTitle, PopupStatusNotice } from '@arenaswap/ui/src/components/popupChrome';
import { useT } from '@arenaswap/ui/src/components/i18nContext';
import useReorderGlide from '@arenaswap/ui/src/components/useReorderGlide';
import { TranslationContext, islandTranslator, tokenize } from '../../i18n/islandStrings';
import BrowserChrome from '../hero/browserChrome';
import HeroTabSlot, { tabSlotLabel } from '../hero/heroTabSlot';
import StandbyAd, { standbyAdKinds } from './standbyAd';
import type { StandbyAdCopy, StandbyAdKind } from './standbyAd';
import { halftimeVideo, standbyGames, standbyLagTicks, standbyTickMs, studioVideo } from './standbyActs';
import { restingFrameIndex, standbyFrames } from './standbyTimeline';
import type { StandbyFrame } from './standbyTimeline';

const base = import.meta.env.BASE_URL;
const emptyLeagueLogos = {} as Record<LeagueId, string>;
const noFavorites = new Set<string>();
const noop = () => {};
const studioHost = 'youtube.com';
const titleOf = (index: number) => standbyGames[index].tabTitle;

export interface StandbyStrings {
	browserLabel: string;
	tabTitle: string;
	tabLabel: string;
	replay: string;
	captionWatching: string;
	captionCommercial: string;
	captionHalftime: string;
	captionBlowout: string;
	captionBack: string;
	ads: Record<StandbyAdKind, StandbyAdCopy>;
}

type Layer = number | 'standby' | 'halftime' | 'ad';

const layerOf = (frame: StandbyFrame): Layer => {
	const inDeadAir = frame.screen === frame.watching && frame.tick >= 1 && frame.tick <= standbyLagTicks;
	if (inDeadAir && frame.deadAir === 'commercial') return 'ad';
	if (inDeadAir && frame.deadAir === 'halftime') return 'halftime';
	return frame.screen;
};

const nextAd = (previous: StandbyAdKind | null): StandbyAdKind => {
	const choices = standbyAdKinds.filter(kind => kind !== previous);
	return choices[Math.floor(Math.random() * choices.length)];
};

const Caption = ({ template, game, tab }: { template: string; game: string; tab: string }) => (
	<>
		{tokenize(template).map((part, index) => (
			typeof part === 'string'
				? <span key={index}>{part}</span>
				: <b key={index}>{part.slot === 'tab' ? tab : game}</b>
		))}
	</>
);

const StandbyWindow = ({ copy }: { copy: StandbyStrings }) => {
	const t = useT();
	const [frameIndex, setFrameIndex] = useState(0);
	const [looped, setLooped] = useState(false);
	const [running, setRunning] = useState(false);
	const [reduced, setReduced] = useState(false);
	const [adKind, setAdKind] = useState<StandbyAdKind>('arenaswap');

	const rootRef = useRef<HTMLDivElement>(null);
	const popupBodyRef = useRef<HTMLDivElement>(null);
	const videoRefs = useRef(new Map<string, HTMLVideoElement>());
	const shownLayerRef = useRef<Layer | null>(null);

	const frame = standbyFrames[frameIndex];
	const layer = layerOf(frame);

	useEffect(() => {
		const query = matchMedia('(prefers-reduced-motion: reduce)');
		const apply = () => {
			setReduced(query.matches);
			if (!query.matches) return;
			setRunning(false);
			setFrameIndex(restingFrameIndex);
		};
		apply();
		query.addEventListener('change', apply);
		return () => query.removeEventListener('change', apply);
	}, []);

	useEffect(() => {
		if (reduced || !rootRef.current) return;
		let visible = false;
		const sync = () => setRunning(visible && document.visibilityState === 'visible');
		const observer = new IntersectionObserver(entries => {
			visible = entries[0].isIntersecting;
			sync();
		}, { threshold: 0.3 });
		observer.observe(rootRef.current);
		document.addEventListener('visibilitychange', sync);
		return () => {
			observer.disconnect();
			document.removeEventListener('visibilitychange', sync);
		};
	}, [reduced]);

	useEffect(() => {
		if (!running) return;
		const timer = setTimeout(() => {
			const next = (frameIndex + 1) % standbyFrames.length;
			if (next === 0) {
				setLooped(true);
				setAdKind(nextAd);
			}
			setFrameIndex(next);
		}, standbyTickMs);
		return () => clearTimeout(timer);
	}, [running, frameIndex]);

	useEffect(() => {
		const changed = shownLayerRef.current !== layer;
		shownLayerRef.current = layer;
		videoRefs.current.forEach((video, key) => {
			const active = key === String(layer);
			if (active && !video.getAttribute('src')) video.setAttribute('src', video.dataset.src ?? '');
			if (active && changed) video.currentTime = layer === 'standby' ? frame.act * 0.7 : 0;
			if (active && running) void video.play().catch(noop);
			else video.pause();
		});
	}, [layer, running, frame.act]);

	useReorderGlide(popupBodyRef);

	const ranked = useMemo(
		() => frame.board.toSorted((a, b) => (b.result.total - a.result.total) || (a.index - b.index)),
		[frame.board],
	);

	const onStandby = frame.screen === 'standby';
	const host = onStandby ? studioHost : standbyGames[frame.screen as number].tabHost;

	const deadAirCaption = { commercial: copy.captionCommercial, halftime: copy.captionHalftime, blowout: copy.captionBlowout }[frame.deadAir];
	const caption = onStandby
		? <Caption template={deadAirCaption} game={titleOf(frame.watching)} tab={copy.tabTitle} />
		: frame.returnedTo !== null || looped || frame.act > 0
			? <Caption template={copy.captionBack} game={titleOf(frame.screen as number)} tab={copy.tabTitle} />
			: <Caption template={copy.captionWatching} game={titleOf(frame.watching)} tab={copy.tabTitle} />;

	const registerVideo = (key: string) => (element: HTMLVideoElement | null) => {
		if (element) videoRefs.current.set(key, element);
		else videoRefs.current.delete(key);
	};

	const layerVideos = [
		...standbyGames.map((game, index) => ({ key: String(index), video: game.video })),
		{ key: 'halftime', video: halftimeVideo },
		{ key: 'standby', video: studioVideo },
	];

	return (
		<div className='standby-demo' ref={rootRef}>
			<div className='browser standby-browser' role='group' aria-label={copy.browserLabel} data-bs-theme='dark'>
				<BrowserChrome
					host={host}
					tabs={[
						...standbyGames.map((game, index) => ({
							key: game.base.id,
							title: game.tabTitle,
							active: frame.screen === index,
							favicon: <Crest logo={`${base}images/leagues/${game.base.league}.png`} abbreviation='' icon='bi-globe2' className='browser-tab-favicon' />,
						})),
						{
							key: 'standby',
							title: copy.tabTitle,
							active: onStandby,
							favicon: <i className='bi bi-tv browser-tab-favicon' aria-hidden='true' />,
						},
					]}
				/>

				<div className='browser-viewport standby-viewport'>
					{layerVideos.map(entry => (
						<video
							key={entry.key}
							ref={registerVideo(entry.key)}
							className={`browser-video${String(layer) === entry.key ? ' is-active' : ''}`}
							data-src={`${base}video/${entry.video}.mp4`}
							poster={`${base}video/${entry.video}.jpg`}
							muted
							loop
							playsInline
							preload='none'
							aria-hidden='true'
							tabIndex={-1}
						/>
					))}
					{layer === 'ad' && <StandbyAd key={`${adKind}-${frame.act}-${looped}`} kind={adKind} copy={copy.ads[adKind]} />}
				</div>

				<div className='browser-popup standby-popup' data-bs-theme='dark' aria-hidden='true'>
					<div className='popup-container' ref={popupBodyRef}>
						<PopupHeader
							scroller={popupBodyRef}
							enabled
							interactive={false}
							toggleId='standby-enable-toggle'
							onToggleEnabled={noop}
							onOpenSettings={noop}
							onStartTour={noop}
						/>
						<div className={`standby-notice${onStandby ? ' is-shown' : ''}`}>
							<div className='standby-notice-body'>
								<PopupStatusNotice icon='bi-broadcast'>{t('main.onStandbyStream')}</PopupStatusNotice>
							</div>
						</div>
						<PopupSectionTitle first>{t('main.sectionActiveLiveTabs')}</PopupSectionTitle>
						{ranked.map(entry => (
							<div key={entry.id} data-glide-key={entry.id}>
								<GameCard
									game={entry.game}
									excitementResult={entry.result}
									favoriteTeamIds={noFavorites}
									onToggleFavoriteTeam={noop}
									onOpenGameDetail={noop}
									interactive={false}
									bettingPrefs={{ bettingEnabled: false }}
									tabSlot={<HeroTabSlot label={tabSlotLabel(copy.tabLabel, entry.index + 1, standbyGames[entry.index].tabHost)} />}
									leagueSlot={<LeagueMark league={entry.game.league} logos={emptyLeagueLogos} />}
								/>
							</div>
						))}
					</div>
				</div>
			</div>

			<p className='browser-caption' aria-live='polite'>{caption}</p>

			{reduced && (
				<button type='button' className='browser-replay' onClick={() => { setReduced(false); setFrameIndex(0); }}>
					{copy.replay}
				</button>
			)}
		</div>
	);
};

const StandbyDemo = ({ strings, copy }: { strings?: Record<string, string>; copy: StandbyStrings }) => (
	<TranslationContext.Provider value={islandTranslator(strings)}>
		<StandbyWindow copy={copy} />
	</TranslationContext.Provider>
);

export default StandbyDemo;
