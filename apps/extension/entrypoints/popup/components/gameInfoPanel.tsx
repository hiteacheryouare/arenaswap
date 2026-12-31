import { useState } from 'react';
import { i18n } from '#i18n';
import type { Game } from '@arenaswap/core/types';
import HoverTooltip from '@arenaswap/ui/src/components/hoverTooltip';
import { useDisplayLocale } from '@arenaswap/ui/src/components/i18nContext';
import NetworkList from '@arenaswap/ui/src/components/networkList';
import useDocumentTheme from '@arenaswap/ui/src/components/useDocumentTheme';
import { OddsProvider, oddsSummary } from '@arenaswap/ui/src/components/gameCardShared';
import OddsTable from './oddsTable';
import TicketDialog from './ticketDialog';
import VenuePhoto from './venuePhoto';
import { conditionIcon, formatTemperature } from '@arenaswap/ui/src/components/weatherUtils';
import { hasOddsMarkets } from '@arenaswap/sideline';
import type { TicketLink, VenueDetails } from '@arenaswap/sideline';
import type { BettingDisplayPrefs, WeatherDisplayPrefs } from './gameCardTypes';

interface gameInfoPanelProps {
	game: Game;
	bettingPrefs: BettingDisplayPrefs;
	weatherPrefs: WeatherDisplayPrefs;
	// Quirk: Only a finished game has a duration, and only in the leagues that report it.
	gameDurationMins?: number | null;
	tickets?: TicketLink | null;
	venue?: VenueDetails | null;
}

// Quirk: The feed publishes no completion timestamp anywhere, so the finish time is the start it
// did publish plus the duration it did publish.
const finishedAt = (startTime: string | undefined, durationMins: number | null | undefined, locale: string | undefined): string | null => {
	if (!startTime || !durationMins) return null;
	const startMs = new Date(startTime).getTime();
	if (!Number.isFinite(startMs)) return null;
	return new Date(startMs + (durationMins * 60 * 1000))
		.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
};

const InfoRow = ({ icon, label, children }: { icon: string; label: string; children: React.ReactNode }) => (
	<div className='game-info-row'>
		<i className={`bi ${icon} game-info-icon`} aria-hidden='true' />
		<span className='game-info-label'>{label}</span>
		<div className='game-info-value'>{children}</div>
	</div>
);

const GameInfoPanel = ({ game, bettingPrefs, weatherPrefs, gameDurationMins, tickets, venue }: gameInfoPanelProps) => {
	const locale = useDisplayLocale();
	const theme = useDocumentTheme();
	const [photoFailedFor, setPhotoFailedFor] = useState<string>();
	const [ticketUrl, setTicketUrl] = useState<string | null>(null);
	const networks = game.broadcasts?.length;
	const venueName = game.venueName;
	const venueLocation = game.venueLocation;
	const showPhoto = Boolean(venue?.photos.interior || venue?.photos.main) && photoFailedFor !== game.id;
	const hasVenue = Boolean(venueName || venueLocation) && !showPhoto;
	const surface = venue?.surface;
	const weather = game.weather;
	const bettingOn = bettingPrefs.bettingEnabled;
	const marketOdds = bettingOn && game.odds && hasOddsMarkets(game.odds) ? game.odds : null;
	const odds = bettingOn && !marketOdds ? oddsSummary(game, locale) : null;
	const hasOddsProvider = bettingOn && !marketOdds && Boolean(game.odds?.provider?.name);
	const attendance = game.attendance;
	const endedAt = finishedAt(game.startTime, gameDurationMins, locale);
	const oddsSection = marketOdds && <OddsTable game={game} odds={marketOdds} dark={theme === 'dark'} />;
	if (!networks && !hasVenue && !showPhoto && !surface && !weather && !odds && !hasOddsProvider && attendance === undefined && !endedAt && !tickets) return oddsSection || null;

	const conditions = weather && {
		icon: conditionIcon(weather.conditionLabel, weather.conditionCode),
		text: `${weather.conditionLabel} • ${formatTemperature(weather.temperatureF, weatherPrefs.temperatureUnit)}`,
	};

	return (
		<>
			<section className='game-info-panel'>
				<div className='game-info-heading'>{i18n.t('detail.gameInfoHeading')}</div>

				{showPhoto && venue && (
					<VenuePhoto
						key={game.id}
						gameId={game.id}
						photos={venue.photos}
						venueName={venueName}
						venueLocation={venueLocation}
						onFailed={() => setPhotoFailedFor(game.id)}
					/>
				)}

				{networks ? (
					<InfoRow icon='bi-broadcast' label={i18n.t('detail.infoWatch')}>
						<span className='game-info-value-strong game-info-networks'>
							<NetworkList game={game} surface={theme === 'dark' ? 'dark' : 'light'} />
						</span>
					</InfoRow>
				) : null}

				{hasVenue && (
					<InfoRow icon='bi-geo-alt' label={i18n.t('detail.infoVenue')}>
						{venueName && <div className='game-info-venue-name'>{venueName}</div>}
						{venueLocation && <div className='game-info-venue-location'>{venueLocation}</div>}
						{conditions && (
							<div className='game-info-weather'>
								<i className={`bi ${conditions.icon}`} aria-hidden='true' />
								<span>{conditions.text}</span>
							</div>
						)}
					</InfoRow>
				)}

				{!hasVenue && conditions && (
					<InfoRow icon={conditions.icon} label={i18n.t('detail.infoWeather')}>
						<span>{conditions.text}</span>
					</InfoRow>
				)}

				{surface && (
					<InfoRow icon='bi-layers' label={i18n.t('detail.infoSurface')}>
						<span className='game-info-value-strong'>{i18n.t(surface === 'grass' ? 'detail.surfaceGrass' : 'detail.surfaceTurf')}</span>
					</InfoRow>
				)}

				{tickets && (
					<InfoRow icon='bi-ticket-perforated' label={i18n.t('detail.infoTickets')}>
						<a
							className='game-info-link'
							href={tickets.url}
							target='_blank'
							rel='noopener noreferrer'
							onClick={event => {
								event.preventDefault();
								setTicketUrl(tickets.url);
							}}
						>
							{tickets.minPrice === undefined
								? i18n.t('detail.ticketsCta')
								: i18n.t('detail.ticketsFrom', {
									price: tickets.minPrice.toLocaleString(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }),
								})}
						</a>
					</InfoRow>
				)}

				{endedAt && (
					<InfoRow icon='bi-flag' label={i18n.t('detail.infoEnded')}>
						<span className='game-info-value-strong'>{endedAt}</span>
					</InfoRow>
				)}

				{attendance !== undefined && (
					<InfoRow icon='bi-people' label={i18n.t('detail.infoAttendance')}>
						<span className='game-info-value-strong'>{attendance.toLocaleString(locale)}</span>
					</InfoRow>
				)}

				{(odds || hasOddsProvider) && (
					<InfoRow icon='bi-graph-up' label={i18n.t('detail.infoLine')}>
						{odds && <span>{odds}</span>}
						{hasOddsProvider && (
							<HoverTooltip
								className='game-info-attribution'
								text={`${i18n.t('gameCard.oddsProvidedBy')} ${game.odds!.provider!.name}`}
							>
								<OddsProvider game={game} dark={theme === 'dark'} />
							</HoverTooltip>
						)}
					</InfoRow>
				)}
			</section>
			{tickets && <TicketDialog url={ticketUrl} onClose={() => setTicketUrl(null)} />}
			{oddsSection}
		</>
	);
};

export default GameInfoPanel;
