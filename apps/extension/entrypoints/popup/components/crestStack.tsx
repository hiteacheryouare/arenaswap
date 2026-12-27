import CrestDisc from '@arenaswap/ui/src/components/crestDisc';

export interface stackedCrest {
	key: string;
	logo?: string;
	abbreviation: string;
}

interface crestStackProps {
	crests: readonly stackedCrest[];
	className?: string;
	shown?: number;
}

const crestStack = ({ crests, className = '', shown = 5 }: crestStackProps) => {
	const hidden = crests.length - shown > 1 ? crests.length - shown : 0;
	const visible = hidden > 0 ? crests.slice(0, shown) : crests;
	return (
		<span className={`avatar-stack city-crests ${className}`} aria-hidden='true'>
			{hidden > 0 && <span className='avatar city-crests-more'>+{hidden}</span>}
			{visible.toReversed().map(crest => (
				<CrestDisc
					key={crest.key}
					logo={crest.logo}
					abbreviation={crest.abbreviation.slice(0, 3)}
					discClassName='avatar team-pick-crest'
					crestClassName='team-pick-crest-logo'
					fallback='blank'
					loading='lazy'
				/>
			))}
		</span>
	);
};

export default crestStack;
