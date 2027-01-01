const guideRow = ({ icon, title, body }: { icon: string; title: string; body: string }) => (
	<div className='d-flex gap-5 align-items-start'>
		<i className={`bi bi-${icon} fs-lg fg-primary flex-shrink-0 mt-1`} />
		<div>
			<div className='fw-semibold fg-body lh-xs small'>{title}</div>
			<div className='setting-explainer mt-1'>{body}</div>
		</div>
	</div>
);

export default guideRow;
