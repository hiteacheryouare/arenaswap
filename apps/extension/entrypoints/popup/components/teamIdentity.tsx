import Crest from '@arenaswap/ui/src/components/crest';

interface teamIdentityProps {
	abbreviation: string;
	logo?: string;
	color?: string;
	ink?: string;
	abbreviationClassName?: string;
	mirrored?: boolean;
}

const TeamIdentity = ({ abbreviation, logo, color, ink, abbreviationClassName, mirrored = false }: teamIdentityProps) => (
	<span className={`gd-team-id${mirrored ? ' is-mirrored' : ''}`}>
		<Crest
			logo={logo}
			abbreviation={abbreviation}
			className='gd-team-id-crest'
			fallback='blank'
			teamColor={color}
			loading='lazy'
		/>
		<span className={abbreviationClassName} style={ink ? { color: ink } : undefined}>{abbreviation}</span>
	</span>
);

export default TeamIdentity;
