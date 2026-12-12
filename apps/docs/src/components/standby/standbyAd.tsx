import type { CSSProperties, ReactNode } from 'react';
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

const lastBeat = 2;
const oddsDigits = ['5', '0', ',', '0', '0', '0'];

const Beat = ({ index, className = '', children }: { index: number; className?: string; children: ReactNode }) => (
	<div className={`standby-ad-beat${index === lastBeat ? ' is-last' : ''} ${className}`} style={{ '--beat-index': index } as CSSProperties} aria-hidden='true'>
		{children}
	</div>
);

const OddsReel = () => (
	<span className='standby-ad-odds'>
		<span>+</span>
		{oddsDigits.map((digit, index) => (digit === ','
			? <span key={index}>,</span>
			: (
				<span key={index} className='standby-ad-reel' style={{ '--digit': Number(digit), '--reel': index } as CSSProperties}>
					<span className='standby-ad-reel-strip'>
						{Array.from({ length: 20 }, (_, n) => <span key={n}>{n % 10}</span>)}
					</span>
				</span>
			)))}
	</span>
);

const BettingAd = ({ copy }: { copy: StandbyAdCopy }) => (
	<>
		<div className='standby-ad-rays' />
		<Beat index={0}>
			<span className='standby-ad-shout'>{copy.card1}</span>
		</Beat>
		<Beat index={1}>
			<span className='standby-ad-brand'>{copy.card2}</span>
			<OddsReel />
		</Beat>
		<Beat index={2}>
			<span className='standby-ad-line'>{copy.card3}</span>
		</Beat>
		<div className='standby-ad-terms' aria-hidden='true'>
			<span>{copy.fine}</span>
		</div>
	</>
);

const TicketsAd = ({ copy }: { copy: StandbyAdCopy }) => (
	<div className='standby-ad-hold'>
		<Beat index={0} className='standby-ad-sign'>
			<span className='standby-ad-scrawl is-big'>{copy.card1}</span>
		</Beat>
		<Beat index={1} className='standby-ad-sign'>
			<span className='standby-ad-scrawl'>{copy.card2}</span>
		</Beat>
		<Beat index={2} className='standby-ad-sign'>
			<span className='standby-ad-scrawl'>{copy.card3}</span>
			<span className='standby-ad-price'>
				<s>$40</s>
				<b>$400</b>
			</span>
			<span className='standby-ad-scrawl is-small'>{copy.fine}</span>
		</Beat>
	</div>
);

const TurnSignal = () => <span className='standby-ad-signal' />;

const FluidAd = ({ copy }: { copy: StandbyAdCopy }) => (
	<>
		<Beat index={0}>
			<TurnSignal />
			<span className='standby-ad-line'>{copy.card1}</span>
		</Beat>
		<Beat index={1} className='standby-ad-product'>
			<span className='standby-ad-jug'>
				<span className='standby-ad-jug-label'>HD</span>
			</span>
			<span className='standby-ad-pitch'>
				<span className='standby-ad-brand'>{copy.card2}</span>
				<span className='standby-ad-fine'>{copy.fine}</span>
			</span>
		</Beat>
		<Beat index={2} className='is-fixed'>
			<TurnSignal />
			<span className='standby-ad-line'>{copy.card3}</span>
		</Beat>
	</>
);

const ArenaSwapAd = ({ copy }: { copy: StandbyAdCopy }) => (
	<>
		<Beat index={0}>
			<span className='standby-ad-line'>{copy.card1}</span>
		</Beat>
		<Beat index={1}>
			<i className='bi bi-arrow-left-right standby-ad-icon' />
			<Wordmark className='standby-ad-wordmark' />
		</Beat>
		<Beat index={2}>
			<span className='standby-ad-line'>{copy.card3}</span>
		</Beat>
	</>
);

const adBodies: Record<StandbyAdKind, (props: { copy: StandbyAdCopy }) => ReactNode> = {
	betting: BettingAd,
	tickets: TicketsAd,
	fluid: FluidAd,
	arenaswap: ArenaSwapAd,
};

const StandbyAd = ({ kind, copy, durationMs }: { kind: StandbyAdKind; copy: StandbyAdCopy; durationMs: number }) => {
	const Body = adBodies[kind];
	return (
		<div className={`standby-ad is-${kind}`} role='img' aria-label={copy.label} style={{ '--ad-ms': `${durationMs}ms` } as CSSProperties}>
			<Body copy={copy} />
		</div>
	);
};

export default StandbyAd;
