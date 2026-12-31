import { useEffect, useRef, useState } from 'react';
import { i18n } from '#i18n';
import { rivalryNameLimit } from '@arenaswap/core';

interface rivalryNameFieldProps {
	value: string;
	placeholder: string;
	onCommit: (name: string) => void;
}

const commitDelayMs = 400;

const rivalryNameField = ({ value, placeholder, onCommit }: rivalryNameFieldProps) => {
	const [draft, setDraft] = useState<string | null>(null);
	const pendingRef = useRef<string | null>(null);
	const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const onCommitRef = useRef(onCommit);
	onCommitRef.current = onCommit;

	const flush = () => {
		clearTimeout(timerRef.current);
		if (pendingRef.current === null) return;
		const name = pendingRef.current;
		pendingRef.current = null;
		onCommitRef.current(name);
	};

	useEffect(() => {
		window.addEventListener('pagehide', flush, { capture: true });
		return () => {
			window.removeEventListener('pagehide', flush, { capture: true });
			flush();
		};
	}, []);

	const settle = () => {
		flush();
		setDraft(null);
	};

	return (
		<div className='mt-3'>
			<label htmlFor='rivalryName' className='d-block fg-secondary setting-toggle-label mb-1'>{i18n.t('rivalries.nameLabel')}</label>
			<input
				id='rivalryName'
				type='text'
				className='form-control form-control-sm'
				value={draft ?? value}
				placeholder={placeholder}
				maxLength={rivalryNameLimit}
				autoComplete='off'
				onChange={e => {
					setDraft(e.target.value);
					pendingRef.current = e.target.value;
					clearTimeout(timerRef.current);
					timerRef.current = setTimeout(flush, commitDelayMs);
				}}
				onBlur={settle}
				onKeyDown={e => {
					if (e.key === 'Enter') settle();
				}}
			/>
		</div>
	);
};

export default rivalryNameField;
