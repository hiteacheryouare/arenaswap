const flagCount = 8;
const flagWidth = 36;
const flagHeight = 31;
const flagGap = 3.6;
const stripWidth = 320;
const stripHeight = 42;
const scallops = 6;
const scallopWidth = flagWidth / scallops;
const flagColors = ['#e6277e', '#12a5a0', '#f58220', '#7a3fa0', '#f5b81c', '#2f9e44', '#d7263d', '#1f7fc4'];

const round = (value: number): number => Math.round(value * 100) / 100;

const diamond = (x: number, y: number, w: number, h: number): string => (
	`M${round(x)} ${round(y - h)}l${w} ${h}l${-w} ${h}l${-w} ${-h}Z`
);

const hole = (x: number, y: number, r: number): string => (
	`M${round(x - r)} ${round(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`
);

const petalCut = (x: number, y: number, angle: number): string => {
	const at = (along: number, across: number): string => (
		`${round(x + along * Math.cos(angle) - across * Math.sin(angle))} ${round(y + along * Math.sin(angle) + across * Math.cos(angle))}`
	);
	return `M${at(1.6, 0)}Q${at(3.6, 2.3)} ${at(7.2, 0)}Q${at(3.6, -2.3)} ${at(1.6, 0)}Z`;
};

const flowerCut = (x: number, y: number): string => (
	Array.from({ length: 8 }, (_, i) => petalCut(x, y, (i * Math.PI) / 4)).join('') + hole(x, y, 0.9)
);

const footballCut = (x: number, y: number): string => (
	`M${x - 9} ${y}Q${x} ${y - 9.5} ${x + 9} ${y}Q${x} ${y + 9.5} ${x - 9} ${y}Z`
	+ [-3, -1, 1, 3].map(lace => `M${round(x + lace - 0.4)} ${y - 1.8}h.8v3.6h-.8Z`).join('')
);

const flagPath = (cutout: string): string => {
	const across = Array.from({ length: scallops }, (_, i) => i * scallopWidth + scallopWidth / 2);
	const hem = across.toReversed().map(x => `Q${round(x)} ${flagHeight + 3} ${round(x - scallopWidth / 2)} ${flagHeight - 3}`).join('');
	const sides = [3.6, flagWidth - 3.6].flatMap(x => [9.5, 14.5, 19.5].map(y => diamond(x, y, 1.3, 1.9))).join('');
	return `M0 0H${flagWidth}V${flagHeight - 3}${hem}Z${cutout}${sides}`
		+ across.map(x => diamond(x, flagHeight - 5, 1.2, 1.9) + hole(x, 3.8, 0.9)).join('');
};

const flower = flagPath(flowerCut(flagWidth / 2, 14.5));
const football = flagPath(footballCut(flagWidth / 2, 14.5));

const cordAt = (x: number): number => 2 + 7 * (1 - ((x - stripWidth / 2) / (stripWidth / 2)) ** 2);

const firstFlagX = (stripWidth - flagCount * flagWidth - (flagCount - 1) * flagGap) / 2;

const flags = flagColors.map((color, i) => {
	const x = firstFlagX + i * (flagWidth + flagGap);
	const tilt = (Math.atan2(cordAt(x + flagWidth) - cordAt(x), flagWidth) * 180) / Math.PI;
	return { color, d: i % 2 === 0 ? flower : football, transform: `translate(${round(x)} ${round(cordAt(x))}) rotate(${round(tilt)})` };
});

const holidayPapelPicado = () => (
	<svg className='holiday-papel-picado' viewBox={`0 0 ${stripWidth} ${stripHeight}`} aria-hidden='true'>
		{flags.map(flag => <path key={flag.color} d={flag.d} fill={flag.color} fillRule='evenodd' transform={flag.transform} />)}
		<path d={`M0 2Q${stripWidth / 2} 16 ${stripWidth} 2`} className='holiday-papel-picado-cord' />
	</svg>
);

export default holidayPapelPicado;
