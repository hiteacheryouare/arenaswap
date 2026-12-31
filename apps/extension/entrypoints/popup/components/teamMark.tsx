import type { Game, Team } from '@arenaswap/core/types';
import CrestDisc from '@arenaswap/ui/src/components/crestDisc';
import { teamsInOrder } from '@arenaswap/ui/src/components/gameCardShared';

export const TeamDisc = ({ team }: { team: Team }) => (
	<CrestDisc
		logo={team.logo}
		abbreviation={team.abbreviation}
		discClassName='team-mark-disc'
		crestClassName='team-mark-crest'
		fallback='blank'
		teamColor={team.color}
	/>
);

export const TeamMark = ({ team }: { team: Team }) => (
	<span className='d-inline-flex align-items-center gap-1 min-w-0'>
		<TeamDisc team={team} />
		<span className='fw-bold text-nowrap'>{team.abbreviation}</span>
	</span>
);

export const MatchupDiscs = ({ game }: { game: Game }) => {
	const [first, second] = teamsInOrder(game);
	return (
		<span className='d-inline-flex align-items-center gap-1 flex-shrink-0'>
			<TeamDisc team={first} />
			<TeamDisc team={second} />
		</span>
	);
};
