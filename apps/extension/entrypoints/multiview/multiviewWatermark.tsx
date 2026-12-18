import { useEffect, useRef, type RefObject } from 'react';
import { multiviewGridFor } from './multiviewLayout';

interface multiviewWatermarkProps {
	grid: RefObject<HTMLElement | null>;
	boxCount: number;
	cornerEmpty: boolean;
}

interface room {
	width: number;
	height: number;
	right: number;
	bottom: number;
}

const inset = 16;

const roomsFor = (page: HTMLElement, grid: HTMLElement, boxCount: number, cornerEmpty: boolean): room[] => {
	const rightGutter = page.clientWidth - grid.offsetLeft - grid.offsetWidth;
	const bottomGutter = page.clientHeight - grid.offsetTop - grid.offsetHeight;
	const rooms: room[] = [
		{ width: rightGutter - inset * 2, height: page.clientHeight - inset * 2, right: inset, bottom: inset },
		{ width: page.clientWidth - inset * 2, height: bottomGutter - inset * 2, right: inset, bottom: inset },
	];
	if (cornerEmpty) {
		const { columns, rows } = multiviewGridFor(boxCount);
		const gap = parseFloat(getComputedStyle(grid).columnGap) || 0;
		rooms.push({
			width: (grid.offsetWidth - gap * (columns - 1)) / columns - inset * 2,
			height: (grid.offsetHeight - gap * (rows - 1)) / rows - inset * 2,
			right: rightGutter + inset,
			bottom: bottomGutter + inset,
		});
	}
	return rooms;
};

const place = (watermark: HTMLElement, page: HTMLElement, grid: HTMLElement, boxCount: number, cornerEmpty: boolean) => {
	const fitting = roomsFor(page, grid, boxCount, cornerEmpty)
		.find(candidate => watermark.offsetWidth <= candidate.width && watermark.offsetHeight <= candidate.height);
	watermark.style.visibility = fitting ? 'visible' : '';
	if (!fitting) return;
	watermark.style.right = `${fitting.right}px`;
	watermark.style.bottom = `${fitting.bottom}px`;
};

const MultiviewWatermark = ({ grid, boxCount, cornerEmpty }: multiviewWatermarkProps) => {
	const watermarkRef = useRef<HTMLImageElement>(null);

	useEffect(() => {
		const watermark = watermarkRef.current;
		const gridElement = grid.current;
		const page = watermark?.offsetParent;
		if (!watermark || !gridElement || !(page instanceof HTMLElement)) return;
		const observer = new ResizeObserver(() => place(watermark, page, gridElement, boxCount, cornerEmpty));
		observer.observe(page);
		observer.observe(gridElement);
		return () => observer.disconnect();
	}, [grid, boxCount, cornerEmpty]);

	return <img ref={watermarkRef} className='multiview-watermark' src='/images/full_logo_white_on_transparent.svg' width={1790} height={471} alt='' />;
};

export default MultiviewWatermark;
