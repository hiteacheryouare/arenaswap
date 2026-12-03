import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { i18n } from '#i18n';
import { PopupSectionTitle } from '@arenaswap/ui/src/components/popupChrome';

interface gameSearchTitleProps {
	title: string;
	focusHandoffRef: RefObject<boolean>;
	query: string | null;
	onQueryChange: (query: string | null) => void;
	first?: boolean;
}

type searchMotion = 'expanding' | 'collapsing' | null;

const gameSearchTitle = ({ title, focusHandoffRef, query, onQueryChange, first }: gameSearchTitleProps) => {
	const open = query !== null;
	const rootRef = useRef<HTMLDivElement>(null);
	const fieldRef = useRef<HTMLLabelElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const openButtonRef = useRef<HTMLButtonElement>(null);
	const [motion, setMotion] = useState<searchMotion>(null);
	const focusAfterToggleRef = useRef(false);

	useLayoutEffect(() => {
		const root = rootRef.current;
		const input = inputRef.current;
		if (focusHandoffRef.current && input) {
			input.focus();
			input.setSelectionRange(input.value.length, input.value.length);
		}
		focusHandoffRef.current = false;
		return () => {
			focusHandoffRef.current = document.activeElement instanceof HTMLInputElement && Boolean(root?.contains(document.activeElement));
		};
	}, [focusHandoffRef]);

	useEffect(() => {
		if (!focusAfterToggleRef.current) return;
		focusAfterToggleRef.current = false;
		(open ? inputRef : openButtonRef).current?.focus();
	}, [open]);

	useEffect(() => {
		if (motion !== 'collapsing') return;
		let cancelled = false;
		const finish = () => {
			if (cancelled) return;
			setMotion(null);
			focusAfterToggleRef.current = true;
			onQueryChange(null);
		};
		const animations = fieldRef.current?.getAnimations() ?? [];
		if (animations.length === 0) finish();
		else void Promise.all(animations.map(animation => animation.finished)).then(finish, () => {});
		return () => {
			cancelled = true;
		};
	}, [motion, onQueryChange]);

	const expand = () => {
		setMotion('expanding');
		focusAfterToggleRef.current = true;
		onQueryChange('');
	};

	const collapse = () => {
		if (motion !== 'collapsing') setMotion('collapsing');
	};

	return (
		<div ref={rootRef} className={`game-search-title${first ? ' mt-1' : ''}${open && !motion ? ' game-search-settled' : ''}`}>
			<PopupSectionTitle
				action={(
					<button
						ref={openButtonRef}
						type='button'
						className='btn btn-sm p-0 ms-auto popup-settings-button'
						onClick={expand}
						tabIndex={open ? -1 : undefined}
						aria-hidden={open || undefined}
						title={i18n.t('main.gameSearchOpen')}
						aria-label={i18n.t('main.gameSearchOpen')}
						data-testid='game-search-open'
					>
						<i className='bi bi-search popup-settings-icon' aria-hidden='true' />
					</button>
				)}
			>
				{title}
			</PopupSectionTitle>
			{open && (
				<label
					ref={fieldRef}
					className={`form-control form-control-sm form-adorn game-search${motion ? ` game-search-${motion}` : ''}`}
					onAnimationEnd={() => {
						if (motion === 'expanding') setMotion(null);
					}}
					data-testid='game-search'
				>
					<span className='form-adorn-icon' aria-hidden='true'><i className='bi bi-search' /></span>
					<input
						ref={inputRef}
						type='search'
						className='form-ghost game-search-input'
						value={query}
						onChange={e => onQueryChange(e.target.value)}
						onKeyDown={e => {
							if (e.key !== 'Escape') return;
							e.preventDefault();
							collapse();
						}}
						placeholder={i18n.t('main.gameSearchPlaceholder')}
						aria-label={i18n.t('main.gameSearchPlaceholder')}
						autoComplete='off'
						data-testid='game-search-input'
					/>
					<button
						type='button'
						className='btn btn-sm p-0 popup-settings-button'
						onClick={collapse}
						title={i18n.t('main.gameSearchClose')}
						aria-label={i18n.t('main.gameSearchClose')}
						data-testid='game-search-close'
					>
						<i className='bi bi-x-lg' aria-hidden='true' />
					</button>
				</label>
			)}
		</div>
	);
};

export default gameSearchTitle;
