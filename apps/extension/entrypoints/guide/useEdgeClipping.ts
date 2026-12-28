import { useEffect, useLayoutEffect, type RefObject } from 'react';
import { gutterPx } from './guideLayout';

const fitBars = (canvas: HTMLElement) => {
	const bars = [...canvas.querySelectorAll<HTMLElement>('.guide-bar')];
	bars.forEach(bar => bar.removeAttribute('data-tight'));
	const tight = bars.map(bar => {
		const shape = bar.querySelector('.guide-bar-shape')?.getBoundingClientRect();
		const content = bar.querySelector('.guide-bar-content')?.getBoundingClientRect();
		return shape !== undefined && content !== undefined && content.width > shape.width + 0.5;
	});
	bars.forEach((bar, index) => bar.toggleAttribute('data-tight', tight[index]));
};

const clipEdges = (canvas: HTMLElement) => {
	const scroller = canvas.parentElement;
	if (!scroller) return;
	const view = scroller.getBoundingClientRect();
	const plotLeft = view.left + gutterPx;

	const labels = [...canvas.querySelectorAll<HTMLElement>('.guide-ruler-label')];
	const clipped = labels.map(label => {
		const box = label.getBoundingClientRect();
		return box.left < plotLeft - 0.5 || box.right > view.right + 0.5;
	});

	const bars = [...canvas.querySelectorAll<HTMLElement>('.guide-bar')];
	const cut = bars.map(bar => {
		const shape = bar.querySelector('.guide-bar-shape')?.getBoundingClientRect();
		const content = bar.querySelector('.guide-bar-content')?.getBoundingClientRect();
		if (shape === undefined || content === undefined) return false;
		const pinned = content.left > shape.left + 0.5;
		return pinned && content.right > shape.right + 0.5;
	});

	labels.forEach((label, index) => label.toggleAttribute('data-clipped', clipped[index]));
	bars.forEach((bar, index) => bar.toggleAttribute('data-cut', cut[index]));
};

const sync = (canvas: HTMLElement) => {
	fitBars(canvas);
	clipEdges(canvas);
};

const useEdgeClipping = (canvasRef: RefObject<HTMLElement | null>) => {
	useLayoutEffect(() => {
		if (canvasRef.current) sync(canvasRef.current);
	});

	useEffect(() => {
		const canvas = canvasRef.current;
		const scroller = canvas?.parentElement;
		if (!canvas || !scroller) return;
		let frame = 0;
		let refit = false;
		const schedule = () => {
			if (frame) return;
			frame = requestAnimationFrame(() => {
				frame = 0;
				(refit ? sync : clipEdges)(canvas);
				refit = false;
			});
		};
		const scheduleRefit = () => {
			refit = true;
			schedule();
		};
		scroller.addEventListener('scroll', schedule, { passive: true });
		scroller.addEventListener('load', scheduleRefit, true);
		const observer = new ResizeObserver(scheduleRefit);
		observer.observe(scroller);
		void document.fonts?.ready.then(scheduleRefit);
		return () => {
			scroller.removeEventListener('scroll', schedule);
			scroller.removeEventListener('load', scheduleRefit, true);
			observer.disconnect();
			cancelAnimationFrame(frame);
		};
	}, [canvasRef]);
};

export default useEdgeClipping;
