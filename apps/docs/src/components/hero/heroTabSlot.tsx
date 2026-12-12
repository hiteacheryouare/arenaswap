const noop = () => {};

export const tabSlotLabel = (template: string, number: number, host: string) => (
	template.split('{number}').join(String(number)).split('{host}').join(host)
);

const HeroTabSlot = ({ label }: { label: string }) => (
	<div className='game-card-tab-assign' data-card-control='true'>
		<select className='form-control form-control-sm' value={label} disabled aria-label={label} onChange={noop}>
			<option>{label}</option>
		</select>
	</div>
);

export default HeroTabSlot;
