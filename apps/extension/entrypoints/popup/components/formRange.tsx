import Range from 'bootstrap/js/dist/range.js';
import { useLayoutEffect, useRef, type InputHTMLAttributes, type ReactNode } from 'react';

interface formRangeProps extends InputHTMLAttributes<HTMLInputElement> {
	children?: ReactNode;
}

// Quirk: Bootstrap's Range fills the track up to the thumb. It follows the input's own events, so a
// value that arrives through props is handed to it here.
const formRange = ({ className, children, ...input }: formRangeProps) => {
	const wrapperRef = useRef<HTMLDivElement>(null);
	const rangeRef = useRef<Range | null>(null);

	useLayoutEffect(() => {
		const range = Range.getOrCreateInstance(wrapperRef.current!);
		rangeRef.current = range;
		return () => {
			range.dispose();
			rangeRef.current = null;
		};
	}, []);

	useLayoutEffect(() => {
		rangeRef.current?.update();
	}, [input.value, input.min, input.max]);

	return (
		<div ref={wrapperRef} className='form-range'>
			<input type='range' className={className ? `form-range-input ${className}` : 'form-range-input'} {...input} />
			{children}
		</div>
	);
};

export default formRange;
