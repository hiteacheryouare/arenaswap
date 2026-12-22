interface settingsIndexRowProps {
	icon: string;
	label: string;
	browse: string;
	onClick: () => void;
	disabled?: boolean;
}

const settingsIndexRow = ({ icon, label, browse, onClick, disabled }: settingsIndexRowProps) => (
	<button type='button' className='settings-index-row' onClick={onClick} disabled={disabled} data-browse={browse} aria-label={label}>
		<i className={`bi bi-${icon} settings-index-icon`} aria-hidden='true' />
		<span className='settings-index-text'>
			<span className='settings-index-name'>{label}</span>
		</span>
		<i className='bi bi-chevron-right settings-index-caret' aria-hidden='true' />
	</button>
);

export default settingsIndexRow;
