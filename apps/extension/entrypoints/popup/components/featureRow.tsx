interface featureRowProps {
	icon: string;
	title: string;
	body: string;
}

const featureRow = ({ icon, title, body }: featureRowProps) => (
	<div className='d-flex gap-5 align-items-start'>
		<i className={`bi ${icon} fs-lg lh-1 fg-primary flex-shrink-0`} aria-hidden='true' />
		<div>
			<div className='fw-semibold fg-body lh-xs small'>{title}</div>
			<div className='fg-secondary small lh-md mt-1'>{body}</div>
		</div>
	</div>
);

export default featureRow;
