import { useEffect, useId, useRef, type ReactNode } from 'react';

export interface selectDropdownOption<T extends string> {
	value: T;
	label: string;
	icon?: string;
	image?: ReactNode;
	disabled?: boolean;
	hint?: string;
	section?: string;
}

export interface selectDropdownSearch {
	query: string;
	onQueryChange: (query: string) => void;
	placeholder: string;
}

export interface selectDropdownProps<T extends string> {
	value: T;
	options: readonly selectDropdownOption<T>[];
	onChange: (value: T) => void;
	id?: string;
	disabled?: boolean;
	labelId?: string;
	ariaLabel?: string;
	attach?: (toggle: HTMLElement) => () => void;
	open?: boolean;
	search?: selectDropdownSearch;
	menuFooter?: ReactNode;
}

const selectDropdown = <T extends string>({ value, options, onChange, id, disabled = false, labelId, ariaLabel, attach, open = false, search, menuFooter }: selectDropdownProps<T>) => {
	const toggleRef = useRef<HTMLButtonElement>(null);
	const menuRef = useRef<HTMLDivElement>(null);
	const ownId = useId();
	const hiddenLabelId = `${ownId}-label`;
	const valueId = `${ownId}-value`;
	const nameIds = [labelId ?? (ariaLabel ? hiddenLabelId : undefined), valueId].filter(Boolean).join(' ');
	const current = options.find(option => option.value === value) ?? options[0];

	useEffect(() => {
		const toggle = toggleRef.current;
		const menu = menuRef.current;
		if (!toggle || !menu || !attach) return;
		const revealSelected = () => menu.querySelector('.selected')?.scrollIntoView({ block: 'nearest' });
		toggle.addEventListener('shown.bs.menu', revealSelected);
		const detach = attach(toggle);
		return () => {
			toggle.removeEventListener('shown.bs.menu', revealSelected);
			detach();
		};
	}, [attach]);

	return (
		<div className='position-relative'>
			<button
				ref={toggleRef}
				id={id}
				type='button'
				className={`form-control form-control-sm form-control-caret text-start${open ? ' show' : ''}`}
				data-bs-toggle='menu'
				aria-expanded={open ? 'true' : 'false'}
				aria-labelledby={nameIds}
				disabled={disabled}
				title={current?.label}
			>
				{!labelId && ariaLabel && <span id={hiddenLabelId} className='visually-hidden'>{ariaLabel}</span>}
				{current?.image && <span className='me-3 flex-shrink-0'>{current.image}</span>}
				{current?.icon && <i className={`bi ${current.icon} me-3 flex-shrink-0`} aria-hidden='true' />}
				<span id={valueId} className='flex-grow-1 min-w-0 text-truncate'>{current?.label}</span>
			</button>
			<div ref={menuRef} className={`menu select-dropdown-menu${open ? ' show' : ''}`}>
				{search && (
					<label className='form-control form-control-sm form-adorn select-dropdown-search'>
						<span className='form-adorn-icon' aria-hidden='true'><i className='bi bi-search' /></span>
						<input
							type='search'
							className='form-ghost'
							placeholder={search.placeholder}
							aria-label={search.placeholder}
							value={search.query}
							onChange={event => search.onQueryChange(event.target.value)}
						/>
					</label>
				)}
				{options.map((option, index) => [
					option.section && option.section !== options[index - 1]?.section && (
						<div key={`section-${option.section}`} className='menu-header'>{option.section}</div>
					),
					<button
						key={option.value}
						type='button'
						className={`menu-item${option.value === value ? ' selected' : ''}${option.disabled ? ' disabled' : ''}`}
						aria-current={option.value === value ? 'true' : undefined}
						aria-disabled={option.disabled ? 'true' : undefined}
						disabled={option.disabled}
						title={option.label}
						onClick={() => onChange(option.value)}
					>
						{option.image}
						{option.icon && <i className={`bi ${option.icon}`} aria-hidden='true' />}
						<span className='flex-grow-1 min-w-0 text-truncate'>{option.label}</span>
						{option.hint && <span className='flex-shrink-0 fg-secondary'>{option.hint}</span>}
						{option.value === value && <i className='bi bi-check2 menu-item-check' aria-hidden='true' />}
					</button>,
				])}
				{menuFooter}
			</div>
		</div>
	);
};

export default selectDropdown;
