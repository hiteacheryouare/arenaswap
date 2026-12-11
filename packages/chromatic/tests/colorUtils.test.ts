import { colorDifference, hexToLab, labChroma } from '../src/colorMath';
import { crestBacking, pendingSwitchCrest, resolveChartLineColors, readableInkOn, readableTeamInkOnCard, resolveTeamColorPair, teamDisplayInk, teamRowWash } from '../src/colorUtils';

jest.mock('../src/logoSwitchColor', () => {
	const read: Record<string, string | null> = {
		'https://a.espncdn.com/i/teamlogos/ncaa/500-dark/120.png': '#F8DB3F',
		'https://a.espncdn.com/i/teamlogos/ncaa/500-dark/97.png': '#050403',
		'https://a.espncdn.com/i/teamlogos/ncaa/500-dark/213.png': null,
		'https://a.espncdn.com/i/teamlogos/ncaa/500-dark/164.png': null,
		'https://a.espncdn.com/i/teamlogos/soccer/500-dark/364.png': null,
		'https://a.espncdn.com/i/teamlogos/nhl/500-dark/scoreboard/tb.png': null,
		'https://a.espncdn.com/i/teamlogos/nhl/500-dark/scoreboard/tor.png': null,
	};
	return { cachedLogoSwitchColor: (crest: string) => (crest in read ? read[crest] : undefined) };
});

const appleMatchups: [string, { color: string; alternateColor: string; logo?: string }, { color: string; alternateColor: string }, string, string][] = [
	['PHI @ ATL', { color: '#E81828', alternateColor: '#003278' }, { color: '#0C2340', alternateColor: '#BA0C2F' }, '#E81828', '#0C2340'],
	['CHC @ SD', { color: '#0E3386', alternateColor: '#CC3433' }, { color: '#2F241D', alternateColor: '#FFC425' }, '#0E3386', '#2F241D'],
	['SEA @ CGY', { color: '#000D33', alternateColor: '#A3DCE4' }, { color: '#DD1A32', alternateColor: '#000000' }, '#000D33', '#DD1A32'],
	['NY @ PHI', { color: '#1D428A', alternateColor: '#F58426' }, { color: '#1D428A', alternateColor: '#E01234' }, '#F58426', '#1D428A'],
	['MD @ NEB', { color: '#CE1126', alternateColor: '#FFFFFF', logo: 'https://a.espncdn.com/i/teamlogos/ncaa/500/120.png' }, { color: '#E31937', alternateColor: '#FFFFFF' }, '#F8DB3F', '#E31937'],
	['NYY @ TB', { color: '#132448', alternateColor: '#C4CED4' }, { color: '#092C5C', alternateColor: '#8FBCE6' }, '#C4CED4', '#092C5C'],
	['UTSA @ RICE', { color: '#0C2340', alternateColor: '#F15A22' }, { color: '#00205B', alternateColor: '#C1C6C8' }, '#F15A22', '#00205B'],
	['MIA @ CLEM', { color: '#F47423', alternateColor: '#035131' }, { color: '#F56600', alternateColor: '#FFFFFF' }, '#035131', '#F56600'],
	['DET @ CAR', { color: '#0076B6', alternateColor: '#BBBBBB' }, { color: '#0085CA', alternateColor: '#000000' }, '#BBBBBB', '#0085CA'],
	['LOU @ NCSU', { color: '#C9001F', alternateColor: '#FFFFFF', logo: 'https://a.espncdn.com/i/teamlogos/ncaa/500/97.png' }, { color: '#CC0000', alternateColor: '#FFFFFF' }, '#050403', '#CC0000'],
	['TB @ NYY', { color: '#092C5C', alternateColor: '#8FBCE6' }, { color: '#132448', alternateColor: '#C4CED4' }, '#8FBCE6', '#132448'],
	['SAC @ LAL', { color: '#5A2D81', alternateColor: '#6A7A82' }, { color: '#552583', alternateColor: '#FDB927' }, '#6A7A82', '#552583'],
	['BUF @ CBJ', { color: '#00468B', alternateColor: '#FDB71A' }, { color: '#002D62', alternateColor: '#E31937' }, '#FDB71A', '#002D62'],
	['ALA @ MSST', { color: '#9E1B32', alternateColor: '#FFFFFF' }, { color: '#5D1725', alternateColor: '#C1C6C8' }, '#9E1B32', '#5D1725'],
	['CLE @ TB', { color: '#002B5C', alternateColor: '#E31937' }, { color: '#092C5C', alternateColor: '#8FBCE6' }, '#E31937', '#092C5C'],
	['TB @ CLE', { color: '#092C5C', alternateColor: '#8FBCE6' }, { color: '#002B5C', alternateColor: '#E31937' }, '#8FBCE6', '#002B5C'],
	['NJ @ DET', { color: '#E30B2B', alternateColor: '#000000' }, { color: '#E30526', alternateColor: '#FFFFFF' }, '#000000', '#E30526'],
	['WSH @ CAR', { color: '#D71830', alternateColor: '#0B1F41' }, { color: '#E30426', alternateColor: '#000000' }, '#0B1F41', '#E30426'],
	['DET @ MIN', { color: '#1D428A', alternateColor: '#C8102E' }, { color: '#266092', alternateColor: '#79BC43' }, '#C8102E', '#266092'],
	['NAVY @ UTSA', { color: '#00225B', alternateColor: '#B5A67C' }, { color: '#0C2340', alternateColor: '#F15A22' }, '#B5A67C', '#0C2340'],
	['PSU @ MICH', { color: '#061440', alternateColor: '#FFFFFF', logo: 'https://a.espncdn.com/i/teamlogos/ncaa/500/213.png' }, { color: '#00274C', alternateColor: '#FFCB05' }, '#000000', '#00274C'],
	['RUTG @ MD', { color: '#CE0E2D', alternateColor: '#FFFFFF', logo: 'https://a.espncdn.com/i/teamlogos/ncaa/500/164.png' }, { color: '#CE1126', alternateColor: '#FFFFFF' }, '#ffffff', '#CE1126'],
	['LIV @ BRE', { color: '#D11317', alternateColor: '#FFFFFF', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/364.png' }, { color: '#F42727', alternateColor: '#0F1C3F' }, '#ffffff', '#F42727'],
	['TB @ NYR', { color: '#003E7E', alternateColor: '#FFFFFF', logo: 'https://a.espncdn.com/i/teamlogos/nhl/500/scoreboard/tb.png' }, { color: '#0056AE', alternateColor: '#E51937' }, '#003E7E', '#0056AE'],
	['TOR @ CBJ', { color: '#003E7E', alternateColor: '#FFFFFF', logo: 'https://a.espncdn.com/i/teamlogos/nhl/500/scoreboard/tor.png' }, { color: '#002D62', alternateColor: '#E31937' }, '#003E7E', '#002D62'],
	['VAN @ STL', { color: '#FFFFFF', alternateColor: '#12284C' }, { color: '#EC1458', alternateColor: '#001544' }, '#12284C', '#EC1458'],
	['COV @ TOT', { color: '#87CCED', alternateColor: '#FFFFFF' }, { color: '#FFFFFF', alternateColor: '#0B1426' }, '#87CCED', '#0B1426'],
	['MAN @ LEE', { color: '#DA020E', alternateColor: '#4169E1' }, { color: '#FFFFFF', alternateColor: '#FFCD00' }, '#DA020E', '#FFCD00'],
];

describe('resolveTeamColorPair paints a matchup the way Apple Sports does', () => {
	test.each(appleMatchups)('%s', (_, away, home, awayExpected, homeExpected) => {
		expect(resolveTeamColorPair(away, home)).toEqual([awayExpected, homeExpected]);
	});
});

describe('pendingSwitchCrest', () => {
	const alabama = { color: '#9E1B32', alternateColor: '#FFFFFF', logo: 'https://a.espncdn.com/i/teamlogos/ncaa/500/333.png' };
	const redHome = { color: '#A6192E' };
	const [, readAway, readHome] = appleMatchups.find(([name]) => name === 'MD @ NEB')!;

	test('asks for the away crest when a clash needs a colour out of it', () => {
		expect(pendingSwitchCrest(alabama, redHome)).toEqual({ crest: 'https://a.espncdn.com/i/teamlogos/ncaa/500-dark/333.png', primary: '#9E1B32' });
	});

	test('asks for nothing once the crest has been read, when there is no clash, or when the alternate will do', () => {
		expect(pendingSwitchCrest(readAway, readHome)).toBeNull();
		expect(pendingSwitchCrest(alabama, { color: '#0C2340' })).toBeNull();
		expect(pendingSwitchCrest({ ...alabama, alternateColor: '#000000' }, redHome)).toBeNull();
	});
});

describe('resolveTeamColorPair', () => {
	test('keeps both primaries when they are already far apart', () => {
		expect(resolveTeamColorPair({ color: '#FF0000' }, { color: '#00FF00' })).toEqual(['#FF0000', '#00FF00']);
	});

	test('falls back to the supplied defaults for a missing or malformed colour', () => {
		expect(resolveTeamColorPair({}, {}, '#111111', '#EEEEEE')).toEqual(['#111111', '#EEEEEE']);
		const [a, h] = resolveTeamColorPair({ color: 'not-a-color' }, { color: '#00FF00' }, '#123456', '#f87171');
		expect(a).toBe('#123456');
		expect(a).toMatch(/^#[\da-fA-F]{6}$/);
		expect(h).toMatch(/^#[\da-fA-F]{6}$/);
	});

	test('keeps both primaries when no usable alternate exists', () => {
		expect(resolveTeamColorPair({ color: '#00468B' }, { color: '#002D62' }, '#2274A5', '#F75C03')).toEqual(['#00468B', '#002D62']);
		const alabama = { color: '#9E1B32', alternateColor: '#FFFFFF' };
		expect(resolveTeamColorPair(alabama, { color: '#A6192E' })).toEqual(['#9E1B32', '#A6192E']);
		expect(resolveTeamColorPair(alabama, { color: '#A6192E', alternateColor: '#000000' })).toEqual(['#9E1B32', '#A6192E']);
	});

	test('changes the away team and leaves the home team, whichever way round they are', () => {
		const knicks = { color: '#1D428A', alternateColor: '#F58426' };
		const sixers = { color: '#1D428A', alternateColor: '#E01234' };
		expect(resolveTeamColorPair(knicks, sixers)[1]).toBe('#1D428A');
		expect(resolveTeamColorPair(sixers, knicks)[1]).toBe('#1D428A');
	});

	test('picks black, white or nothing by how dark the away team is', () => {
		const navyHome = { color: '#0A1A4A' };
		expect(resolveTeamColorPair({ color: '#061440' }, navyHome)[0]).toBe('#000000');
		expect(resolveTeamColorPair({ color: '#003E7E' }, { color: '#002D62' })[0]).toBe('#003E7E');
		expect(resolveTeamColorPair({ color: '#CE0E2D' }, { color: '#CE1126' })[0]).toBe('#ffffff');
	});

	test('draws a club that publishes white in its alternate', () => {
		expect(resolveTeamColorPair({ color: '#FFFFFF', alternateColor: '#12284C' }, { color: '#EC1458' })).toEqual(['#12284C', '#EC1458']);
		expect(resolveTeamColorPair({ color: '#DA020E' }, { color: '#FFFFFF', alternateColor: '#FFCD00' })).toEqual(['#DA020E', '#FFCD00']);
	});
});

const srgbChannel = (value: number): number => {
	const c = value / 255;
	return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

const luminanceOf = (hex: string): number => {
	const [red, green, blue] = [1, 3, 5].map(at => Number.parseInt(hex.slice(at, at + 2), 16));
	return 0.2126 * srgbChannel(red!) + 0.7152 * srgbChannel(green!) + 0.0722 * srgbChannel(blue!);
};

const contrastOnCard = (hex: string): number => (0.9536 + 0.05) / (luminanceOf(hex) + 0.05);

const hueOf = (hex: string): number | null => {
	const [red, green, blue] = [1, 3, 5].map(at => Number.parseInt(hex.slice(at, at + 2), 16));
	const max = Math.max(red!, green!, blue!);
	const min = Math.min(red!, green!, blue!);
	if (max === min) return null;
	const span = max - min;
	const sector = max === red! ? ((green! - blue!) / span) % 6
		: max === green! ? ((blue! - red!) / span) + 2
		: ((red! - green!) / span) + 4;
	return Math.round(((sector * 60) + 360) % 360);
};

const hueDrift = (result: string, source: string): number => {
	const drift = Math.abs(hueOf(result)! - hueOf(source)!);
	return Math.min(drift, 360 - drift);
};

const expectSameHue = (result: string, source: string): void => {
	expect(hueDrift(result, source)).toBeLessThanOrEqual(5);
};

describe('readableTeamInkOnCard', () => {
	test('every colour it returns clears 4.5:1 on the card, and only the failing ones move', () => {
		const teamColors = [
			'#FCB514', '#FFB81C', '#E81828', '#ED1E36', '#002D72', '#CE1141', '#F74902',
			'#F75C03', '#041E42', '#071B2C', '#FFFFFF', '#000000', '#FFFF00', '#00FF00',
		];
		const failures: string[] = [];
		for (const color of teamColors) {
			if (contrastOnCard(readableTeamInkOnCard(color)) < 4.5) failures.push(`${color} still under 4.5:1`);
		}
		expect(failures).toEqual([]);
		for (const failing of ['#FCB514', '#FFB81C', '#E81828']) {
			const result = readableTeamInkOnCard(failing);
			expect(result).not.toBe(failing);
			expect(luminanceOf(result)).toBeLessThan(luminanceOf(failing));
			expectSameHue(result, failing);
		}
		for (const passing of ['#002D72', '#CE1141']) {
			expect(readableTeamInkOnCard(passing)).toBe(passing);
		}
	});

	test('falls back rather than emitting a malformed colour', () => {
		expect(readableTeamInkOnCard(undefined)).toBe('#111827');
		expect(readableTeamInkOnCard(null)).toBe('#111827');
		expect(readableTeamInkOnCard('not-a-color')).toBe('#111827');
		expect(readableTeamInkOnCard('#fff')).toBe('#111827');
	});
});

describe('unreadable colours', () => {
	test('get no wash and a plain white crest disc, which still lifts a crest off a dark page', () => {
		expect(teamRowWash(undefined)).toBeUndefined();
		expect(teamRowWash('')).toBeUndefined();
		expect(teamRowWash('rgb(1,2,3)')).toBeUndefined();
		expect(crestBacking(undefined)).toBe('#ffffff');
		expect(crestBacking(null)).toBe('#ffffff');
		expect(crestBacking('')).toBe('#ffffff');
		expect(crestBacking('rgb(1,2,3)')).toBe('#ffffff');
	});
});

const contrastOn = (ink: string, surface: string): number => {
	const [a, b] = [luminanceOf(ink), luminanceOf(surface)];
	return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

describe('teamDisplayInk', () => {
	const pennState = { color: '#FFFFFF', alternateColor: '#061440' };

	test('names a club on its white band in the navy that club also owns, whatever the case of the band', () => {
		expect(teamDisplayInk(pennState, '#FFFFFF')).toBe('#061440');
		expect(teamDisplayInk(pennState, '#ffffff')).toBe('#061440');
	});

	test('keeps white where white reads, which is most of the league and the mid-tones', () => {
		expect(teamDisplayInk(pennState, '#061440')).toBe('#ffffff');
		expect(teamDisplayInk({ color: '#0C2340', alternateColor: '#C8102E' }, '#0C2340')).toBe('#ffffff');
		expect(teamDisplayInk({ color: '#A71930' }, '#A71930')).toBe('#ffffff');
		expect(teamDisplayInk({ color: '#4B9CD3' }, '#4B9CD3')).toBe('#ffffff');
	});

	test('falls back to the near-black only when the club has no other colour to give', () => {
		expect(teamDisplayInk({ color: '#FFB81C' }, '#FFB81C')).toBe('#111827');
		expect(teamDisplayInk({ color: '#B1B3B3', alternateColor: '#FFFFFF' }, '#B1B3B3')).toBe('#111827');
	});

	test('reads a colourless team on the fallback rail', () => {
		expect(teamDisplayInk({}, '#dee2e6')).toBe('#111827');
		expect(teamDisplayInk({}, 'not-a-color')).toBe('#ffffff');
	});

	test('every ink it picks clears 3:1 on the band it is drawn on', () => {
		const teams = [
			pennState,
			{ color: '#FFB81C' },
			{ color: '#B1B3B3', alternateColor: '#FFFFFF' },
			{ color: '#FFFFFF', alternateColor: '#C99700' },
			{ color: '#0C2340', alternateColor: '#C8102E' },
			{ color: '#FFCB05', alternateColor: '#00274C' },
			{ color: '#F1C40F' },
			{ color: '#000000', alternateColor: '#FFFFFF' },
		];
		for (const team of teams) {
			for (const surface of [team.color, team.alternateColor]) {
				if (!surface) continue;
				expect(contrastOn(teamDisplayInk(team, surface), surface)).toBeGreaterThanOrEqual(3);
			}
		}
	});
});

describe('readableInkOn', () => {
	test('keeps white on the darks and flips to the near-black on the lights', () => {
		const darks = ['#0C2340', '#002D72', '#003594', '#4F2683', '#860038', '#C8102E'];
		const lights = ['#FFB81C', '#FDBB30', '#FFFFFF', '#F1C40F', '#B1B3B3'];
		expect(darks.map((surface) => readableInkOn(surface))).toEqual(darks.map(() => '#ffffff'));
		expect(lights.map((surface) => readableInkOn(surface))).toEqual(lights.map(() => '#111827'));
	});

	test('takes the caller\'s own pair of inks', () => {
		expect(readableInkOn('#0C2340', '#f8fafc', '#000000')).toBe('#f8fafc');
		expect(readableInkOn('#FFB81C', '#f8fafc', '#000000')).toBe('#000000');
	});

	test('takes the light ink on a background it cannot read', () => {
		expect(readableInkOn('not-a-color')).toBe('#ffffff');
		expect(readableInkOn('')).toBe('#ffffff');
	});

	test('keeps white across the band where neither ink clears the bar, and flips only once the near-black overtakes it', () => {
		const stillWhite = ['#E03A3E', '#0080C6', '#777777', '#7b7b7b'];
		const nowDark = ['#EF3B24', '#0085CA', '#008E97', '#7c7c7c'];
		expect(stillWhite.map((surface) => readableInkOn(surface))).toEqual(stillWhite.map(() => '#ffffff'));
		expect(nowDark.map((surface) => readableInkOn(surface))).toEqual(nowDark.map(() => '#111827'));
	});

	test('never hands back the less legible of its two inks, on any grey it can be given', () => {
		for (let channel = 0; channel <= 255; channel++) {
			const grey = `#${channel.toString(16).padStart(2, '0').repeat(3)}`;
			const chosen = readableInkOn(grey);
			const rejected = chosen === '#ffffff' ? '#111827' : '#ffffff';
			expect(contrastOn(chosen, grey)).toBeGreaterThanOrEqual(contrastOn(rejected, grey));
		}
	});

	test('cannot measure an ink that is not a hex, and returns the unreadable one anyway', () => {
		expect(readableInkOn('#FFFFFF', 'white')).toBe('white');
		expect(readableInkOn('#FFFFFF', 'var(--as-fg-body)')).toBe('var(--as-fg-body)');
	});
});

describe('crestBacking', () => {
	test('lands the tint at the alpha the rest of the product uses, over a white base', () => {
		expect(crestBacking('#E81828')).toContain('#E8182828');
		expect(teamRowWash('#E81828')).toContain('#E8182828');
		expect(crestBacking('#0C2340').endsWith('#ffffff')).toBe(true);
	});
});

describe('resolveChartLineColors', () => {
	test('switches a side when lifting brings two distinct blues together', () => {
		const yankees = { color: '#0C2340', alternateColor: '#C4CED3' };
		const dodgers = { color: '#005A9C', alternateColor: '#EF3E42' };
		expect(resolveTeamColorPair(yankees, dodgers)).toEqual(['#0C2340', '#005A9C']);
		const [a, h] = resolveChartLineColors(yankees, dodgers, 'dark');
		expect(colorDifference(a, h)).toBeGreaterThanOrEqual(11);
	});
});

const lightened = (color: string): string => (
	resolveChartLineColors({ color }, { color: '#FFC72C' }, 'dark')[0]
);

const contrastOnChart = (hex: string): number => (luminanceOf(hex) + 0.05) / (0.0055 + 0.05);

const chromaOf = (hex: string): number => labChroma(hexToLab(hex)!);

describe('lightening a chart colour for the dark chart', () => {
	test('keeps the team recognisable and readable', () => {
		const scaled = [
			['Mets navy', '#002D72'],
			['Yankees navy', '#0C2340'],
			['Packers green', '#203731'],
			['Vikings purple', '#4F2683'],
			['Dodgers blue', '#005A9C'],
			['dark green', '#00694E'],
		];
		const mixed = [
			['pure blue', '#0000ff'],
			['navy', '#000080'],
			['dark blue', '#00008B'],
			['near-black blue', '#010040'],
		];
		const problems: string[] = [];
		for (const [label, color] of [...scaled, ...mixed]) {
			const result = lightened(color!);
			if (result === color) problems.push(`${label} came back unchanged`);
			if (contrastOnChart(result) < 3) problems.push(`${label} reads under 3:1`);
			if (hueDrift(result, color!) > 5) problems.push(`${label} drifted off its hue`);
		}
		for (const [label, color] of scaled) {
			if (chromaOf(lightened(color!)) < chromaOf(color!) * 0.7) problems.push(`${label} lost its chroma`);
		}
		expect(problems).toEqual([]);

		const black = lightened('#000000');
		expect(hueOf(black)).toBeNull();
		expect(contrastOnChart(black)).toBeGreaterThanOrEqual(3);
		expect(lightened('#C8102E')).toBe('#C8102E');
	});
});

const onLight = (color: string): string => (
	resolveChartLineColors({ color }, { color: '#00A651' }, 'light')[0]
);

const contrastOnWhite = (hex: string): number => 1.05 / (luminanceOf(hex) + 0.05);

describe('a chart colour on the light surface', () => {
	test('is darkened to clear 3:1 and keeps its hue, unless it already reads', () => {
		const problems: string[] = [];
		for (const [label, color] of [['Penguins gold', '#FCB514'], ['Carolina blue', '#7BAFD4'], ['pale fallback blue', '#60a5fa'], ['pure yellow', '#ffff00']]) {
			const result = onLight(color!);
			if (result === color) problems.push(`${label} came back unchanged`);
			if (contrastOnWhite(result) < 3) problems.push(`${label} reads under 3:1`);
			if (hueDrift(result, color!) > 5) problems.push(`${label} drifted off its hue`);
		}
		expect(problems).toEqual([]);
		expect(onLight('#0C2340')).toBe('#0C2340');
	});
});
