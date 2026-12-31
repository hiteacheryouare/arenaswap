const width = 296;
const height = 46;
const swagCount = 3;
const swagWidth = width / swagCount;

const strands = [
	{ name: 'purple', inset: 3, drop: 38, radius: 2.4 },
	{ name: 'gold', inset: 7, drop: 28, radius: 2.2 },
	{ name: 'green', inset: 11, drop: 18, radius: 2.4 },
];

const round = (value: number): number => Math.round(value * 100) / 100;

const disc = (x: number, y: number, r: number): string => (
	`M${round(x - r)} ${round(y)}a${round(r)} ${round(r)} 0 1 0 ${round(2 * r)} 0a${round(r)} ${round(r)} 0 1 0 ${round(-2 * r)} 0Z`
);

const beadCenters = (from: number, to: number, drop: number, radius: number): [number, number][] => {
	const centers: [number, number][] = [];
	const samples = 400;
	for (let i = 0; i <= samples; i += 1) {
		const across = i / samples;
		const x = from + (to - from) * across;
		const y = 3 + drop * (1 - (2 * across - 1) ** 2);
		const last = centers.at(-1);
		if (!last || Math.hypot(x - last[0], y - last[1]) >= radius * 2.05) centers.push([x, y]);
	}
	return centers;
};

const strandPaths = strands.map(({ name, inset, drop, radius }) => {
	const centers = Array.from({ length: swagCount }, (_, i) => (
		beadCenters(i * swagWidth + inset, (i + 1) * swagWidth - inset, drop, radius)
	)).flat();
	return {
		name,
		beads: centers.map(([x, y]) => disc(x, y, radius)).join(''),
		shine: centers.map(([x, y]) => disc(x - radius * 0.3, y - radius * 0.35, radius * 0.32)).join(''),
	};
});

const holidayBeads = () => (
	<svg className='holiday-beads' viewBox={`0 0 ${width} ${height}`} aria-hidden='true'>
		{strandPaths.map(({ name, beads, shine }) => (
			<g key={name}>
				<path d={beads} className={`holiday-beads-${name}`} />
				<path d={shine} className={`holiday-beads-${name}-shine`} />
			</g>
		))}
		{Array.from({ length: swagCount - 1 }, (_, i) => (
			<g key={i} transform={`translate(${round((i + 1) * swagWidth)} 6)`}>
				<circle r={6.5} className='holiday-doubloon-rim' />
				<circle r={5.5} className='holiday-doubloon' />
				<path d='M-3.6 0Q0 -4.2 3.6 0Q0 4.2 -3.6 0Z' className='holiday-beads-purple' />
				<path d='M-1.6 0H1.6' className='holiday-doubloon-laces' />
			</g>
		))}
	</svg>
);

export default holidayBeads;
