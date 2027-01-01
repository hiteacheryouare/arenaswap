import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { i18n } from '#i18n';
import type { BuiltInModeId } from '@arenaswap/core/types';
import { modePresentation, signalPresentation } from '@arenaswap/ui/src/components/scoringModeMeta';
import { prefersReducedMotion } from '@arenaswap/ui/src/motion';
import FlowStepper from '../flowStepper';
import { translate } from '../settingsCatalog';
import focusStepTitle from '../stepTitleFocus';
import {
	cameraAt,
	cardPlacement,
	cardReveal,
	drawFilm,
	filmHeight,
	filmSignals,
	filmTiming,
	filmWidth,
	narrationVeil,
	signalUnder,
	type FilmCamera,
	type FilmCue,
	type filmSignalId,
} from './walkthroughFilm';
import type { walkthroughStepProps } from './walkthroughStepProps';

interface walkthroughStepPowerScoreProps extends walkthroughStepProps {
	initialSubStep?: number;
	modeId?: BuiltInModeId;
}

export const lastPowerScoreSubStep = filmSignals.length;

const rayCopy = {
	lateGame: () => i18n.t('stepPowerScore.rayLateGame'),
	leadChanges: () => i18n.t('stepPowerScore.rayLeadChanges'),
	closeness: () => i18n.t('stepPowerScore.rayCloseness'),
	momentum: () => i18n.t('stepPowerScore.rayMomentum'),
	comeback: () => i18n.t('stepPowerScore.rayComeback'),
} as const satisfies Record<filmSignalId, () => string>;

const narrationWindows = [[500, filmTiming.blend], [filmTiming.blend + 350, Number.POSITIVE_INFINITY]] as const;
const fadeInMs = 700;
const fadeOutMs = 450;
const stillTime = filmTiming.settled + 3000;
const restingCue = (signal: number): FilmCue[] => [{ at: Number.NEGATIVE_INFINITY, signal }];

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => {
	const c = clamp(t);
	return c < 0.5 ? 4 * c * c * c : 1 - (-2 * c + 2) ** 3 / 2;
};

const narrationOpacity = (t: number, index: number) => {
	const [start, end] = narrationWindows[index]!;
	return Math.min(ease((t - start) / fadeInMs), 1 - ease((t - end) / fadeOutMs));
};

const setVar = (element: HTMLElement, name: string, value: string | null) => {
	if (element.style.getPropertyValue(name) === (value ?? '')) return;
	if (value === null) element.style.removeProperty(name);
	else element.style.setProperty(name, value);
};

const paintTone = (shell: HTMLElement, part: 'buttons' | 'stepper', signal: number | null) => {
	const tone = signal === null ? null : filmSignals[signal]!;
	const key = part === 'buttons' ? 'buttonsOn' : 'stepperOn';
	if (shell.dataset[key] === tone?.id) return;
	if (tone) shell.dataset[key] = tone.id;
	else delete shell.dataset[key];
	setVar(shell, `--film-${part}-fill`, tone?.color ?? null);
	setVar(shell, `--film-${part}-ink`, tone?.ink ?? null);
};

const walkthroughStepPowerScore = ({ step, total, onNext, onBack, initialSubStep = 0, modeId = 'classic' }: walkthroughStepPowerScoreProps) => {
	const startAt = Math.min(Math.max(initialSubStep, 0), lastPowerScoreSubStep);
	const [subStep, setSubStep] = useState(startAt);
	const still = prefersReducedMotion();
	const stageRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const titleRef = useRef<HTMLDivElement>(null);
	const narrationRefs = useRef<(HTMLParagraphElement | null)[]>([]);
	const modeNoteRef = useRef<HTMLSpanElement>(null);
	const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
	const probes = useRef({ buttons: filmHeight - 29, stepper: 60 });
	const cues = useRef<FilmCue[]>(startAt > 0 ? restingCue(startAt - 1) : []);
	const origin = useRef<number | null>(null);
	const filmTime = useCallback((now: number) => {
		origin.current ??= now - (startAt > 0 ? stillTime : 0);
		return now - origin.current;
	}, [startAt]);

	const titleCallback = useCallback((node: HTMLDivElement | null) => {
		titleRef.current = node;
		focusStepTitle(node);
	}, []);

	const paint = useCallback((t: number, cam: FilmCamera) => {
		const canvas = canvasRef.current;
		const stage = stageRef.current;
		const context = canvas?.getContext('2d');
		if (!canvas || !stage || !context) return;
		drawFilm(context, t, cam, canvas.width / filmWidth);

		if (titleRef.current) titleRef.current.style.opacity = String(1 - ease((t - filmTiming.titleOut) / 600));
		if (modeNoteRef.current) modeNoteRef.current.style.opacity = String(still ? 1 : ease((t - filmTiming.split) / fadeInMs));
		const veil = narrationVeil(cam);
		narrationRefs.current.forEach((line, index) => {
			if (!line) return;
			const shown = still ? Number(index === 1) : narrationOpacity(t, index);
			line.style.opacity = String(shown * veil);
		});

		const reveal = cardReveal(cam);
		const recent = new Set(cues.current.slice(-2).map(cue => cue.signal));
		cardRefs.current.forEach((card, k) => {
			if (!card) return;
			const { y, tilt } = cardPlacement(cam, k);
			const visible = recent.has(k) && reveal > 0 && Math.abs(y) < 700;
			card.style.visibility = visible ? 'visible' : 'hidden';
			if (visible) {
				card.style.opacity = String(reveal);
				card.style.transform = `translateY(${y + (1 - reveal) * 10}px) rotate(${tilt}deg)`;
			}
		});

		const shell = stage.parentElement ?? stage;
		paintTone(shell, 'buttons', signalUnder(cam, t, filmWidth / 2, probes.current.buttons));
		paintTone(shell, 'stepper', signalUnder(cam, t, filmWidth / 2, probes.current.stepper));
	}, [still]);

	useLayoutEffect(() => {
		const stage = stageRef.current;
		const canvas = canvasRef.current;
		if (!stage || !canvas) return undefined;
		const shell = stage.parentElement ?? stage;
		const ratio = Math.max(2, Math.ceil(window.devicePixelRatio || 1));
		canvas.width = filmWidth * ratio;
		canvas.height = filmHeight * ratio;
		const box = stage.getBoundingClientRect();
		const middle = (selector: string) => {
			const rect = stage.querySelector(selector)?.getBoundingClientRect();
			return rect ? rect.top - box.top + rect.height / 2 : null;
		};
		probes.current = {
			buttons: middle('.walkthrough-step-actions') ?? probes.current.buttons,
			stepper: middle('.flow-stepper') ?? probes.current.stepper,
		};
		return () => {
			paintTone(shell, 'buttons', null);
			paintTone(shell, 'stepper', null);
		};
	}, []);

	useEffect(() => {
		if (!still) return;
		const resting = subStep === 0 ? [] : restingCue(subStep - 1);
		cues.current = resting;
		paint(stillTime, cameraAt(stillTime, resting));
	}, [still, subStep, paint]);

	useEffect(() => {
		if (still) return;
		let frame = 0;
		const loop = (now: number) => {
			const t = filmTime(now);
			paint(t, cameraAt(t, cues.current));
			frame = requestAnimationFrame(loop);
		};
		frame = requestAnimationFrame(loop);
		return () => cancelAnimationFrame(frame);
	}, [still, paint, filmTime]);

	const cue = (signal: number) => {
		if (still) return;
		const now = performance.now();
		let t = filmTime(now);
		if (t < filmTiming.settled) {
			origin.current = now - filmTiming.settled;
			t = filmTiming.settled;
		}
		cues.current = [...cues.current, { at: t, signal }];
	};

	const go = (target: number) => {
		cue(target - 1);
		setSubStep(target);
	};

	const handleNext = () => (subStep === lastPowerScoreSubStep ? onNext() : go(subStep + 1));
	const handleBack = () => (subStep === 0 ? onBack() : go(subStep - 1));

	const narration = [i18n.t('stepPowerScore.filmGather'), i18n.t('stepPowerScore.filmMerge')];
	const modeNote = modeId === 'classic' ? null : i18n.t('stepPowerScore.modeNote', { mode: translate(modePresentation[modeId].nameKey) });

	return (
		<div className='popup-container d-flex flex-column walkthrough-film' ref={stageRef} data-sub-step={subStep}>
			<canvas ref={canvasRef} className='walkthrough-film-canvas walkthrough-film-layer' aria-hidden='true' />
			<FlowStepper step={step} total={total} className='pt-5 pb-3 walkthrough-film-chrome' />
			<div
				ref={titleCallback}
				className='fw-bold fs-lg text-center mb-3 popup-step-title walkthrough-film-chrome'
				role='heading'
				aria-level={1}
				tabIndex={-1}
				data-step-title
			>
				{i18n.t('stepPowerScore.title')}
			</div>

			<div className='walkthrough-film-narration' aria-hidden={subStep !== 0}>
				{narration.map((line, index) => (
					<p key={index} ref={node => { narrationRefs.current[index] = node; }} className='walkthrough-film-line mb-0'>
						{line}
						{index === narration.length - 1 && modeNote && <span ref={modeNoteRef} className='walkthrough-film-note d-block mt-2'>{modeNote}</span>}
					</p>
				))}
			</div>

			<div className='walkthrough-film-cards walkthrough-film-layer' aria-live='polite'>
				{filmSignals.map((signal, k) => (
					<div
						key={signal.id}
						ref={node => { cardRefs.current[k] = node; }}
						className='walkthrough-film-card walkthrough-film-layer'
						data-signal={signal.id}
						style={{ color: signal.ink, visibility: 'hidden' }}
						aria-hidden={subStep !== k + 1}
					>
						<h2 className='walkthrough-film-name'>{translate(signalPresentation[signal.id].labelKey)}</h2>
						<p className='walkthrough-film-body mb-0'>{rayCopy[signal.id]()}</p>
					</div>
				))}
			</div>

			<div className='d-flex gap-3 mt-auto pt-3 walkthrough-step-actions walkthrough-film-chrome'>
				<button type='button' className='btn btn-solid theme-accent flex-grow-1' onClick={handleBack}>
					<i className='bi bi-arrow-left' /> {i18n.t('stepPowerScore.back')}
				</button>
				<button type='button' className='btn btn-solid theme-primary flex-grow-1' onClick={handleNext}>
					{i18n.t('stepPowerScore.next')} <i className='bi bi-arrow-right' />
				</button>
			</div>
		</div>
	);
};

export default walkthroughStepPowerScore;
