import type { CSSProperties } from 'react';
import { resolveTeamColorPair } from '@arenaswap/chromatic';
import { isHomeFirst } from '@arenaswap/core/constants';
import type { Game, LeagueId, PowerScoreResult } from '@arenaswap/core/types';
import GameCard from '@arenaswap/ui/src/components/gameCard';
import LeagueMark from '@arenaswap/ui/src/components/leagueMark';
import { PopupHeader, PopupSectionTitle } from '@arenaswap/ui/src/components/popupChrome';
import SelectDropdown from '@arenaswap/ui/src/components/selectDropdown';
import TabFavicon from '@arenaswap/ui/src/components/tabFavicon';
import { useT } from '@arenaswap/ui/src/components/i18nContext';
import { islandTranslator, TranslationContext } from '../i18n/islandStrings';
import { leagueFavicon } from './docs/demoGames';

export interface ScreenshotTab {
	title: string;
	league?: LeagueId;
	inUse?: boolean;
}

export interface ScreenshotEntry {
	game: Game;
	excitementResult: PowerScoreResult;
	tab?: string;
	menu?: ScreenshotTab[];
}

interface ScreenshotPopupProps {
	entries: ScreenshotEntry[];
	className?: string;
}

const noop = () => {};
const noFavorites = new Set<string>();
const noLeagueLogos = {} as Record<LeagueId, string>;
const unassigned = '';
const inUseHint = '(in use)';

const TabSlot = ({ entry }: { entry: ScreenshotEntry }) => {
	const t = useT();
	const own: ScreenshotTab[] = entry.tab ? [{ title: entry.tab, league: entry.game.league }] : [];
	const tabs = entry.menu ?? own;
	return (
		<div className='game-card-tab-assign' data-card-control='true'>
			<SelectDropdown
				value={entry.tab ?? unassigned}
				open={Boolean(entry.menu)}
				options={[
					{ value: unassigned, label: t('tabAssign.placeholder') },
					...tabs.map(tab => ({
						value: tab.title,
						label: tab.title,
						hint: tab.inUse ? inUseHint : undefined,
						disabled: tab.inUse,
						image: <TabFavicon url={tab.league ? leagueFavicon(tab.league) : undefined} />,
					})),
				]}
				onChange={noop}
				ariaLabel={t('tabAssign.placeholder')}
			/>
		</div>
	);
};

const PopupList = ({ entries, className }: ScreenshotPopupProps) => {
	const t = useT();
	const ranked = entries.toSorted((a, b) => b.excitementResult.total - a.excitementResult.total);
	const top = ranked[0]?.game;
	const pair = top ? resolveTeamColorPair(top.awayTeam, top.homeTeam, '#dee2e6', '#dee2e6') : ['transparent', 'transparent'];
	const glow = top && isHomeFirst(top) ? [pair[1], pair[0]] : pair;
	return (
		<div
			className={`popup-container d-flex flex-column screenshot-popup${className ? ` ${className}` : ''}`}
			style={{ '--glow-left': glow[0], '--glow-right': glow[1] } as CSSProperties}
		>
			<div className='popup-glow' aria-hidden='true' />
			<PopupHeader
				enabled
				interactive={false}
				toggleId='screenshot-popup-toggle'
				onToggleEnabled={noop}
				onOpenSettings={noop}
				onStartTour={noop}
				onOpenGuide={noop}
				onBossButton={noop}
			/>
			<PopupSectionTitle first>{t('main.sectionActiveLiveTabs')}</PopupSectionTitle>
			{ranked.map(entry => (
				<GameCard
					key={entry.game.id}
					game={entry.game}
					excitementResult={entry.excitementResult}
					favoriteTeamIds={noFavorites}
					onToggleFavoriteTeam={noop}
					onOpenGameDetail={noop}
					interactive={false}
					bettingPrefs={{ bettingEnabled: false }}
					tabSlot={<TabSlot entry={entry} />}
					leagueSlot={<LeagueMark league={entry.game.league} logos={noLeagueLogos} />}
				/>
			))}
		</div>
	);
};

const ScreenshotPopup = (props: ScreenshotPopupProps) => (
	<TranslationContext.Provider value={islandTranslator(undefined)}>
		<PopupList {...props} />
	</TranslationContext.Provider>
);

export default ScreenshotPopup;
