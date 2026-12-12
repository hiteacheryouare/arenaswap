import type { CSSProperties } from 'react';
import Wordmark from '@arenaswap/ui/src/components/wordmark';

export type StandbyAdKind = 'betting' | 'tickets' | 'fluid' | 'arenaswap';

export const standbyAdKinds: StandbyAdKind[] = ['betting', 'tickets', 'fluid', 'arenaswap'];

export interface StandbyAdCopy {
	label: string;
	card1: string;
	card2: string;
	card3: string;
	fine?: string;
}

const adIcons: Record<StandbyAdKind, string> = {
	betting: 'bi-lightning-charge-fill',
	tickets: 'bi-ticket-perforated',
	fluid: 'bi-truck-front-fill',
	arenaswap: 'bi-arrow-left-right',
};

const StandbyAd = ({ kind, copy }: { kind: StandbyAdKind; copy: StandbyAdCopy }) => (
	<div className={`standby-ad is-${kind}`} role='img' aria-label={copy.label}>
		<div className='standby-ad-card' style={{ '--card': 0 } as CSSProperties} aria-hidden='true'>
			<span className='standby-ad-hook'>{copy.card1}</span>
		</div>
		<div className='standby-ad-card' style={{ '--card': 1 } as CSSProperties} aria-hidden='true'>
			<i className={`bi ${adIcons[kind]} standby-ad-icon`} />
			{kind === 'arenaswap'
				? <Wordmark className='standby-ad-wordmark' />
				: <span className='standby-ad-brand'>{copy.card2}</span>}
		</div>
		<div className='standby-ad-card' style={{ '--card': 2 } as CSSProperties} aria-hidden='true'>
			<span className='standby-ad-line'>{copy.card3}</span>
			{copy.fine && <span className='standby-ad-fine'>{copy.fine}</span>}
		</div>
	</div>
);

export default StandbyAd;
