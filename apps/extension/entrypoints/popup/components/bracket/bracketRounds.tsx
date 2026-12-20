import { i18n } from '#i18n';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import {
	dragWindow,
	jumpWindowTo,
	moveWindow,
	resizeWindow,
	roundIsInWindow,
	snapWindow,
	type bracketDragMode,
	type bracketWindow,
} from '../../../../utils/bracketLayout';
import type { roundLabel } from './bracketLabels';

export interface bracketTrackRound {
	label: roundLabel;
	lines: number;
	trophy: boolean;
}

interface bracketRoundsProps {
	rounds: readonly bracketTrackRound[];
	range: bracketWindow;
	settling: boolean;
	onPreview: (range: bracketWindow) => void;
	onCommit: (range: bracketWindow) => void;
}

interface dragState {
	mode: bracketDragMode;
	x: number;
	origin: bracketWindow;
	cellWidth: number;
	latest: bracketWindow;
}

const hintId = 'bk-window-hint';

const rangeText = (rounds: readonly bracketTrackRound[], { start, span }: bracketWindow): string => {
	const first = rounds[Math.round(start)]?.label.name ?? '';
	const last = rounds[Math.round(start + span) - 1]?.label.name ?? first;
	return first === last ? first : i18n.t('bracket.roundsRange', { first, last });
};

const bracketRounds = ({ rounds, range, settling, onPreview, onCommit }: bracketRoundsProps) => {
	const count = rounds.length;
	const trackRef = useRef<HTMLDivElement>(null);
	const drag = useRef<dragState | null>(null);
	const [grabbed, setGrabbed] = useState<bracketDragMode | null>(null);

	const startDrag = (event: PointerEvent<HTMLDivElement>) => {
		const track = trackRef.current;
		if (!track || event.button !== 0) return;
		const box = track.getBoundingClientRect();
		const cellWidth = box.width / count;
		const target = event.target as Element;
		const handle = target.closest<HTMLElement>('[data-handle]')?.dataset.handle as bracketDragMode | undefined;
		if (!target.closest('.bk-window')) {
			onCommit(jumpWindowTo(range, Math.floor((event.clientX - box.left) / cellWidth), count));
			return;
		}
		drag.current = { mode: handle ?? 'pan', x: event.clientX, origin: range, cellWidth, latest: range };
		track.setPointerCapture?.(event.pointerId);
		setGrabbed(handle ?? 'pan');
		event.preventDefault();
	};

	const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
		const state = drag.current;
		if (!state) return;
		state.latest = dragWindow(state.mode, state.origin, (event.clientX - state.x) / state.cellWidth, count);
		onPreview(state.latest);
	};

	const endDrag = () => {
		const state = drag.current;
		if (!state) return;
		drag.current = null;
		setGrabbed(null);
		onCommit(snapWindow(state.latest, count));
	};

	const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
		if (step !== 0) onCommit(event.shiftKey ? resizeWindow(range, step, count) : moveWindow(range, step, count));
		else if (event.key === 'Home') onCommit(snapWindow({ start: 0, span: range.span }, count));
		else if (event.key === 'End') onCommit(snapWindow({ start: count, span: range.span }, count));
		else return;
		event.preventDefault();
	};

	const start = Math.round(range.start);

	return (
		<div className={`bk-rounds${settling ? ' is-settling' : ''}`}>
			<div className='bk-labels' aria-hidden='true'>
				{rounds.map(({ label }, index) => (
					<span key={index} className={`bk-label${roundIsInWindow(index, range) ? ' is-in' : ''}`}>{label.short}</span>
				))}
			</div>
			<div
				ref={trackRef}
				className='bk-track'
				onPointerDown={startDrag}
				onPointerMove={moveDrag}
				onPointerUp={endDrag}
				onPointerCancel={endDrag}
			>
				{rounds.map(({ lines, trophy }, index) => (
					<span key={index} className={`bk-cell${roundIsInWindow(index, range) ? ' is-in' : ''}`} aria-hidden='true'>
						{trophy
							? <i className='bi bi-trophy' />
							: <span className='bk-lines'>{Array.from({ length: lines }, (_, line) => <i key={line} />)}</span>}
					</span>
				))}
				<div
					className={`bk-window${grabbed === 'pan' ? ' is-grabbed' : ''}`}
					style={{ left: `${(range.start / count) * 100}%`, width: `${(range.span / count) * 100}%` }}
					role='slider'
					tabIndex={0}
					aria-label={i18n.t('bracket.roundsShown')}
					aria-describedby={hintId}
					aria-valuemin={1}
					aria-valuemax={count}
					aria-valuenow={start + 1}
					aria-valuetext={rangeText(rounds, range)}
					onKeyDown={onKeyDown}
				>
					<span className={`bk-handle is-start${grabbed === 'start' ? ' is-active' : ''}`} data-handle='start' aria-hidden='true'>
						<i className='bi bi-chevron-compact-left' />
					</span>
					<span className={`bk-handle is-end${grabbed === 'end' ? ' is-active' : ''}`} data-handle='end' aria-hidden='true'>
						<i className='bi bi-chevron-compact-right' />
					</span>
				</div>
			</div>
			<span id={hintId} className='visually-hidden'>{i18n.t('bracket.windowHint')}</span>
		</div>
	);
};

export default bracketRounds;
