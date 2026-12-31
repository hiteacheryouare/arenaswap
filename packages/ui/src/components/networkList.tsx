import { Fragment, useState } from 'react';
import type { BroadcastLogo, Game } from '@arenaswap/core/types';

export type NetworkSurface = 'dark' | 'light' | 'team';

const logoFor = (logos: BroadcastLogo | undefined, surface: NetworkSurface): string | undefined => {
	if (!logos) return undefined;
	if (surface === 'light') return logos.logo;
	if (surface === 'team') return logos.darkLogo;
	return logos.darkLogo ?? logos.logo;
};

export const NetworkLogo = ({ name, logos, surface }: { name: string; logos?: BroadcastLogo; surface: NetworkSurface }) => {
	const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
	const src = logoFor(logos, surface);
	if (!src || failed.has(src)) return name;
	return (
		<img
			className='network-logo'
			src={src}
			alt={name}
			title={name}
			onError={() => setFailed(previous => new Set(previous).add(src))}
		/>
	);
};

const NetworkList = ({ game, surface }: { game: Game; surface: NetworkSurface }) => (game.broadcasts ?? []).map((name, index) => (
	<Fragment key={name}>
		{index > 0 && ' • '}
		<NetworkLogo name={name} logos={game.broadcastLogos?.[name]} surface={surface} />
	</Fragment>
));

export default NetworkList;
