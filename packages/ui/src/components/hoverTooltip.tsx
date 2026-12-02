import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type Tooltip from 'bootstrap/js/dist/tooltip.js';

interface hoverTooltipProps {
	text: string;
	className?: string;
	inert?: boolean;
	children: ReactNode;
}

const HoverTooltip = ({ text, className, inert, children }: hoverTooltipProps) => {
	const ref = useRef<HTMLButtonElement>(null);

	useEffect(() => {
		const element = ref.current;
		if (!element) return;
		let instance: Tooltip | null = null;
		let unmounted = false;

		void import('bootstrap/js/dist/tooltip.js').then(({ default: Tooltip }) => {
			if (unmounted) return;
			// Quirk: The tip is parented to <body>, so it outlives this subtree and has to be torn down by
			// hand. Without `animation: false` that teardown is deferred behind a CSS transition and
			// lands on an element React has already removed.
			instance = new Tooltip(element, { title: text, placement: 'auto', trigger: 'hover focus', container: 'body', animation: false });
		});

		return () => {
			unmounted = true;
			instance?.hide();
			instance?.dispose();
		};
	}, [text]);

	return (
		<button ref={ref} type='button' className={className} title={text} inert={inert}>
			{children}
		</button>
	);
};

export default HoverTooltip;
