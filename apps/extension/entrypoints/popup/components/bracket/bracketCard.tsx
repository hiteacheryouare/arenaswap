import { i18n } from '#i18n';
import { isTeamListed } from '@arenaswap/core/constants';
import type { LeagueId, SportType, Team } from '@arenaswap/core/types';
import type { BracketMatchup, BracketSlot, BracketTeam } from '@arenaswap/sideline';
import type { SeriesInfo } from '@arenaswap/ui/src/components/detailSummary';
import { formatStartDay, formatStartTime } from '@arenaswap/ui/src/components/gameCardShared';
import { useDisplayLocale } from '@arenaswap/ui/src/components/i18nContext';
import OnColorCrest from '@arenaswap/ui/src/components/onColorCrest';
import SeriesDots from '@arenaswap/ui/src/components/seriesDots';
import type { CSSProperties } from 'react';
import { hasStackedHead, isByeMatchup, type bracketCardBox, type bracketTier } from '../../../../utils/bracketLayout';

interface bracketCardProps {
	matchup: BracketMatchup;
	box: bracketCardBox;
	tier: bracketTier;
	stacked: boolean;
	surface: string;
	league: LeagueId;
	sportType: SportType;
	favoriteTeamIds: ReadonlySet<string>;
	gameId?: string;
	onOpenGame: (gameId: string) => void;
}

const asTeam = (team: BracketTeam): Team => ({
	id: team.id,
	name: team.name,
	abbreviation: team.abbreviation,
	logo: team.logo,
	color: team.color,
	alternateColor: team.alternateColor,
	score: 0,
});

const blankTeam: Team = { id: '', name: '', abbreviation: '', score: 0 };

const slotName = (slot: BracketSlot, tier: bracketTier): string => {
	if (slot.kind === 'team') return tier === 'full' ? slot.team.name : slot.team.abbreviation;
	if (slot.kind === 'pending') return i18n.t('bracket.pendingPair', { first: slot.teams[0].abbreviation, second: slot.teams[1].abbreviation });
	return i18n.t('bracket.tbd');
};

const seriesInfoOf = (matchup: BracketMatchup): SeriesInfo | null => (matchup.series ? {
	type: 'playoff',
	totalCompetitions: matchup.series.bestOf,
	events: matchup.series.games.map(game => ({
		statusType: { completed: game.winnerTeamId !== undefined },
		competitors: game.winnerTeamId === undefined ? [] : [{ homeAway: '', winner: true, team: { id: game.winnerTeamId } }],
	})),
} : null);

const headText = (matchup: BracketMatchup, locale: string | undefined): string => {
	if (!matchup.startTime) return '';
	const day = formatStartDay(matchup.startTime, locale);
	if (matchup.status === 'post') return `${day} · ${i18n.t('detail.final')}`;
	if (matchup.status === 'in') return `${day} · ${i18n.t('bracket.live')}`;
	return `${day} · ${formatStartTime(matchup.startTime, locale)}`;
};

const SlotRow = ({ slot, matchup, tier, surface, league, favoriteTeamIds }: {
	slot: BracketSlot;
	matchup: BracketMatchup;
	tier: bracketTier;
	surface: string;
	league: LeagueId;
	favoriteTeamIds: ReadonlySet<string>;
}) => {
	const team = slot.kind === 'team' ? slot.team : undefined;
	const outcome = slot.kind === 'team' ? slot.outcome : undefined;
	const tally = slot.kind !== 'team' ? undefined : matchup.series ? slot.seriesWins : matchup.status === 'pre' ? undefined : slot.score;
	const seed = slot.kind === 'team' ? slot.team.seed : slot.kind === 'pending' ? slot.teams[0].seed : undefined;
	const favorite = team && isTeamListed(favoriteTeamIds, league, team.id);
	const state = outcome === 'won' ? ' is-win' : outcome === 'lost' ? ' is-lose' : slot.kind === 'team' ? '' : ' is-tbd';
	return (
		<span className={`bk-row${state}`}>
			<OnColorCrest team={team ? asTeam(team) : blankTeam} surface={surface} className='bk-crest' fallback='blank' loading='lazy' />
			<span className='bk-seed'>{seed ?? ''}</span>
			<span className='bk-name' title={team?.name}>{slotName(slot, tier)}</span>
			{favorite && <i className='bi bi-star-fill bk-fav' role='img' aria-label={i18n.t('gameCard.favorited')} />}
			{tally !== undefined && tier !== 'tiny' && <span className='bk-score'>{tally}</span>}
		</span>
	);
};

const bracketCard = ({ matchup, box, tier, stacked, surface, league, sportType, favoriteTeamIds, gameId, onOpenGame }: bracketCardProps) => {
	const locale = useDisplayLocale();
	const bye = isByeMatchup(matchup);
	const shownSlots = bye ? matchup.slots.filter(slot => slot.kind !== 'bye') : matchup.slots;
	const series = tier === 'full' ? seriesInfoOf(matchup) : null;
	const [away, home] = matchup.slots.map(slot => (slot.kind === 'team' ? asTeam(slot.team) : blankTeam));
	const style: CSSProperties = { top: box.top, left: box.left, width: box.width, height: box.height, opacity: box.opacity };

	let head = null;
	if (bye) head = <span className='bk-head'><span>{i18n.t('bracket.bye')}</span></span>;
	else if (tier === 'full' && !matchup.series) {
		head = (
			<span className={`bk-head${hasStackedHead(matchup, tier, stacked) ? ' is-stacked' : ''}`}>
				<span>{headText(matchup, locale)}</span>
				{matchup.label && <span>{matchup.label}</span>}
			</span>
		);
	}

	const body = (
		<>
			{head}
			{shownSlots.map((slot, index) => (
				<SlotRow key={index} slot={slot} matchup={matchup} tier={tier} surface={surface} league={league} favoriteTeamIds={favoriteTeamIds} />
			))}
			{series && <span className='bk-dots'><SeriesDots info={series} game={{ sportType, awayTeam: away ?? blankTeam, homeTeam: home ?? blankTeam }} /></span>}
		</>
	);

	const className = `bk-card${bye ? ' is-bye' : ''}`;
	if (gameId && !bye) {
		const first = slotName(matchup.slots[0], 'short');
		const second = slotName(matchup.slots[1], 'short');
		return (
			<button
				type='button'
				className={`${className} is-openable`}
				style={style}
				inert={!box.onScreen}
				data-matchup={matchup.id}
				onClick={() => onOpenGame(gameId)}
			>
				<span className='visually-hidden'>{i18n.t('gameCard.openDetails', { away: first, home: second })}</span>
				{body}
			</button>
		);
	}
	return <div className={className} style={style} inert={!box.onScreen} data-matchup={matchup.id}>{body}</div>;
};

export default bracketCard;
