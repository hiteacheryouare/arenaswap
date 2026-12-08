import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { i18n } from '#i18n';
import LiveGameCard from '@arenaswap/ui/src/components/liveGameCard';
import { prefersReducedMotion } from '@arenaswap/ui/src/motion';
import FlowStepper from '../flowStepper';
import focusStepTitle from '../stepTitleFocus';
import { buildSwitchReplay, gameAt, resultAt, type SwitchReplay } from './walkthroughSwitchReplay';

interface walkthroughStepAutoSwitchProps {
	onNext: () => void;
	onBack: () => void;
}

export const switchPlayMs = 7000;
const watchOutset = 3;

let replay: SwitchReplay | undefined;
const switchReplay = () => {
	replay ??= buildSwitchReplay();
	return replay;
};

const noFavorites = new Set<string>();
const noop = () => {};
const bettingOff = { bettingEnabled: false };

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

interface Outline {
	top: number;
	height: number;
}

const walkthroughStepAutoSwitch = ({ onNext, onBack }: walkthroughStepAutoSwitchProps) => {
	const { game, frames, rival, rivalFrames } = switchReplay();
	const last = frames.length - 1;
	const [position, setPosition] = useState(() => (prefersReducedMotion() ? last : 0));
	const [outline, setOutline] = useState<Outline | null>(null);
	const rivalRef = useRef<HTMLDivElement>(null);
	const gameRef = useRef<HTMLDivElement>(null);
	const switched = position >= last;

	useEffect(() => {
		if (prefersReducedMotion()) return;
		let frame = 0;
		let start: number | null = null;
		const step = (now: number) => {
			start ??= now;
			const progress = Math.min((now - start) / switchPlayMs, 1);
			setPosition(last * easeInOut(progress));
			if (progress < 1) frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
	}, [last]);

	useLayoutEffect(() => {
		const watched = (switched ? gameRef : rivalRef).current;
		if (!watched) return;
		const next = { top: watched.offsetTop, height: watched.offsetHeight };
		setOutline(previous => (previous?.top === next.top && previous.height === next.height ? previous : next));
	}, [switched]);

	return (
		<div className='popup-container d-flex flex-column walkthrough-step-switch'>
			<FlowStepper step={5} total={9} className='pt-5 pb-3' />
			<div className='fw-bold fs-lg text-center mb-3 popup-step-title' role='heading' aria-level={1} tabIndex={-1} ref={focusStepTitle} data-step-title>
				{i18n.t('stepAutoSwitch.title')}
			</div>

			<div className='walkthrough-switch-cards'>
				<div ref={rivalRef} data-watched={!switched}>
					<LiveGameCard
						game={gameAt(rival, rivalFrames, position)}
						excitementResult={resultAt(rival, rivalFrames, position)}
						favoriteTeamIds={noFavorites}
						onToggleFavoriteTeam={noop}
						onOpenGameDetail={noop}
						bettingPrefs={bettingOff}
						interactive={false}
					/>
				</div>
				<div ref={gameRef} data-watched={switched}>
					<LiveGameCard
						game={gameAt(game, frames, position)}
						excitementResult={resultAt(game, frames, position)}
						favoriteTeamIds={noFavorites}
						onToggleFavoriteTeam={noop}
						onOpenGameDetail={noop}
						bettingPrefs={bettingOff}
						interactive={false}
					/>
				</div>
				{outline && <div className='walkthrough-switch-watch' style={{ transform: `translateY(${outline.top - watchOutset}px)`, height: outline.height + watchOutset * 2 }} aria-hidden='true' />}
			</div>

			<div className='walkthrough-captions mt-3' aria-live='polite'>
				<p className={`walkthrough-caption fg-secondary small lh-md mb-0${switched ? '' : ' is-shown'}`} aria-hidden={switched}>{i18n.t('stepAutoSwitch.watching')}</p>
				<p className={`walkthrough-caption fg-secondary small lh-md mb-0${switched ? ' is-shown' : ''}`} aria-hidden={!switched}>{i18n.t('stepAutoSwitch.switched')}</p>
			</div>

			<div className='d-flex gap-3 mt-auto pt-3 walkthrough-step-actions'>
				<button type='button' className='btn btn-solid theme-accent flex-grow-1' onClick={onBack}>
					<i className='bi bi-arrow-left' /> {i18n.t('stepAutoSwitch.back')}
				</button>
				<button type='button' className='btn btn-solid theme-primary flex-grow-1' onClick={onNext}>
					{i18n.t('stepAutoSwitch.next')} <i className='bi bi-arrow-right' />
				</button>
			</div>
		</div>
	);
};

export default walkthroughStepAutoSwitch;
