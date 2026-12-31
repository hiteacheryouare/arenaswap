import { i18n } from '#i18n';
import CrestDisc from '@arenaswap/ui/src/components/crestDisc';
import { rivalryName, rowLeagueLabel, sideFirst, versusLine } from './rivalryText';
import type { rivalryRow } from '../../../../utils/rivalryRows';

interface rivalryRowProps {
	row: rivalryRow;
	showLeague?: boolean;
	onOpen?: () => void;
	onToggle: (on: boolean) => void;
}

const SideStar = () => (
	<>
		<i className='bi bi-star-fill team-pick-star me-1' data-selected='true' aria-hidden='true' />
		<span className='visually-hidden'>{i18n.t('rivalries.yourSide')}: </span>
	</>
);

const rivalryRowView = ({ row, showLeague = true, onOpen, onToggle }: rivalryRowProps) => {
	const name = rivalryName(row);
	const versus = versusLine(row);
	const hasSide = row.sideIndex !== undefined;
	const [front, back] = sideFirst(row);
	const label = (
		<>
			<span className='d-block min-w-0 flex-grow-1 text-start'>
				<span className='d-block fw-semibold fg-body lh-xs small'>
					{!name && hasSide && <SideStar />}
					{name ?? versus}
				</span>
				{(name || showLeague) && (
					<span className='d-block setting-explainer lh-xs text-truncate'>
						{name && hasSide && <SideStar />}
						{name ? versus : rowLeagueLabel(row)}
					</span>
				)}
			</span>
			<span className='avatar-stack city-crests flex-shrink-0' aria-hidden='true'>
				{[back, front].map(team => (
					<CrestDisc
						key={`${team.leagueId}:${team.id}`}
						logo={team.logo}
						abbreviation={team.abbreviation.slice(0, 3)}
						discClassName='avatar team-pick-crest'
						crestClassName='team-pick-crest-logo'
						fallback='blank'
						loading='lazy'
					/>
				))}
			</span>
		</>
	);

	return (
		<div className='d-flex align-items-center gap-3 mt-1 py-1 rivalry-row' data-rivalry={row.id}>
			{onOpen ? (
				<button type='button' className='d-flex align-items-center gap-2 flex-grow-1 min-w-0 team-pick-row' onClick={onOpen}>
					{label}
				</button>
			) : (
				<div className='d-flex align-items-center gap-2 flex-grow-1 min-w-0'>{label}</div>
			)}
			<input
				type='checkbox'
				className='check my-0 flex-shrink-0'
				checked={row.isOn}
				onChange={event => onToggle(event.target.checked)}
				aria-label={name ?? versus}
			/>
		</div>
	);
};

export default rivalryRowView;
