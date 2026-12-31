import { readFileSync } from 'fs';
import { resolve } from 'path';
import type { Bracket, BracketGame, BracketMatchup, BracketSlot } from '../src/bracket';
import { bracketKindOf } from '../src/bracket';
import { bracketSeasonYear, clearBracketCache, fetchBracket } from '../src/bracketFetch';
import { proBracket } from '../src/bracketPro';
import type { ProKind } from '../src/bracketPro';
import type { BracketRow } from '../src/bracketSchemas';
import { parseBracketRows, parseStandingsConferences } from '../src/bracketSchemas';
import { cfpBracket, ncaaBracket, ncaaLinkIds } from '../src/bracketTournament';

const load = (name: string): unknown => JSON.parse(readFileSync(resolve(__dirname, 'fixtures/bracket', `${name}.json`), 'utf8'));
const rowsOf = (name: string): BracketRow[] => parseBracketRows(load(name));
const proOf = (kind: ProKind, rows = rowsOf(`${kind}Postseason`)): Bracket => (
	proBracket(kind, rows, parseStandingsConferences(load(`${kind}Standings`)))
);
const semifinalLinks = new Map([['401874300', 1], ['401874301', 2]]);

const roundOf = (bracket: Bracket, key: string, section = 0) => (
	bracket.sections[section]?.rounds.find(r => r.key === key)?.matchups ?? []
);

const names = (matchup: BracketMatchup): string[] => matchup.slots.map(slot => {
	if (slot.kind === 'team') return `${slot.team.abbreviation}${slot.team.seed ? `#${slot.team.seed}` : ''}`;
	if (slot.kind === 'pending') return `pending ${slot.teams.map(t => t.abbreviation).join('/')}`;
	return slot.kind;
});

const teamIdsOf = (matchup: BracketMatchup): string[] => matchup.slots.flatMap((slot: BracketSlot) => {
	if (slot.kind === 'team') return [slot.team.id];
	if (slot.kind === 'pending') return slot.teams.map(t => t.id);
	return [];
});

const expectFeedingRule = (bracket: Bracket): void => {
	for (const section of bracket.sections) {
		section.rounds.slice(0, -1).forEach((round, r) => {
			const next = (section.rounds[r + 1] as (typeof section.rounds)[number]).matchups;
			expect(next).toHaveLength(round.matchups.length / 2);
			next.forEach((matchup, i) => {
				matchup.slots.forEach((slot, side) => {
					const feeder = round.matchups[2 * i + side] as BracketMatchup;
					if (slot.kind === 'team') expect(teamIdsOf(feeder)).toContain(slot.team.id);
				});
			});
		});
	}
};

const game = (overrides: Partial<BracketGame>): BracketGame => ({
	id: '1',
	league: 'nba',
	startTime: '2026-05-01T00:00Z',
	...overrides,
});

describe('bracketKindOf', () => {
	it.each([
		[{ league: 'ncaaf', isPostseason: true, collegeTitleRound: true }, 'cfp'],
		[{ league: 'ncaab', isPostseason: true, collegeSeeded: true, postseasonLabel: 'West Region · First Four' }, 'ncaab'],
		[{ league: 'ncaaw', isPostseason: true, collegeSeeded: true }, 'ncaaw'],
		[{ league: 'nfl', isPostseason: true, postseasonLabel: 'AFC Wild Card Playoffs' }, 'nfl'],
		[{ league: 'nfl', isPostseason: true, postseasonLabel: 'Super Bowl LX' }, 'nfl'],
		[{ league: 'nba', isPostseason: true, postseasonLabel: 'East 1st Round · Game 1' }, 'nba'],
		[{ league: 'nba', isPostseason: true, postseasonLabel: 'NBA Finals · Game 3' }, 'nba'],
		[{ league: 'nhl', isPostseason: true, postseasonLabel: 'West 2nd Round · Game 5' }, 'nhl'],
		[{ league: 'nhl', isPostseason: true, postseasonLabel: 'Stanley Cup Final · Game 2' }, 'nhl'],
		[{ league: 'mlb', isPostseason: true, postseasonLabel: 'ALWC' }, 'mlb'],
		[{ league: 'mlb', isPostseason: true, postseasonLabel: 'World Series' }, 'mlb'],
	] as [Partial<BracketGame>, string][])('puts %j in the %s bracket', (partial, kind) => {
		expect(bracketKindOf(game(partial))).toBe(kind);
	});

	it.each([
		['the Pro Bowl', { league: 'nfl', isPostseason: true, postseasonLabel: 'Pro Bowl Games' }],
		['the NBA play-in', { league: 'nba', isPostseason: false, postseasonLabel: 'NBA Play-In · East · 7th Place vs 8th Place' }],
		['a play-in that arrives marked postseason', { league: 'nba', isPostseason: true, postseasonLabel: 'NBA Play-In · East · 8th Seed Game' }],
		['the NBA Cup final', { league: 'nba', isPostseason: true, postseasonLabel: 'Emirates NBA Cup · Championship' }],
		['a bowl that is not in the playoff', { league: 'ncaaf', isPostseason: true, postseasonLabel: 'Pop-Tarts Bowl' }],
		['a regular season game', { league: 'nhl', isPostseason: false, postseasonLabel: undefined }],
		['a postseason game with no round name', { league: 'mlb', isPostseason: true, postseasonLabel: undefined }],
		['the women\'s NIT', { league: 'ncaaw', isPostseason: true, collegeSeeded: undefined }],
		['a league with no bracket', { league: 'mls', isPostseason: true }],
	] as [string, Partial<BracketGame>][])('leaves out %s', (_, partial) => {
		expect(bracketKindOf(game(partial))).toBeNull();
	});
});

describe('the College Football Playoff while it is live (2026-27)', () => {
	const bracket = cfpBracket(rowsOf('cfp2026'), semifinalLinks);

	it('lays out 8, 4, 2 and 1 matchups, with the top four seeds on byes in the first round', () => {
		expect(bracket.sections.map(s => s.rounds.map(r => r.matchups.length))).toEqual([[8, 4, 2, 1]]);
		const first = roundOf(bracket, 'firstRound');
		const byes = first.filter(m => m.slots[1].kind === 'bye');
		expect(byes.map(m => names(m)[0])).toEqual(['WAKE#4', 'UGA#1', 'ND#3', 'UTAH#2']);
		expect(byes.every(m => m.gameIds.length === 0 && m.status === 'pre')).toBe(true);
	});

	it('records the first-round results and advances the winners into the quarterfinals', () => {
		const first = roundOf(bracket, 'firstRound');
		expect(names(first[1] as BracketMatchup)).toEqual(['TEX#5', 'BOIS#12']);
		expect(first[1]?.slots.map(s => s.kind === 'team' && s.outcome)).toEqual(['won', 'lost']);
		expect(first[5]?.slots.map(s => s.kind === 'team' && s.score)).toEqual([24, 25]);
		expect(roundOf(bracket, 'quarterfinal').map(names)).toEqual([
			['WAKE#4', 'TEX#5'],
			['UGA#1', 'BYU#8'],
			['ND#3', 'IOWA#11'],
			['UTAH#2', 'MIA#7'],
		]);
	});

	it('names each bowl as the sponsor does and leaves the title game without one', () => {
		expect(roundOf(bracket, 'quarterfinal').map(m => m.label)).toEqual([
			'Rose Bowl',
			'Chick-fil-A Peach Bowl',
			'Goodyear Cotton Bowl',
			'Vrbo Fiesta Bowl',
		]);
		expect(roundOf(bracket, 'semifinal').map(m => m.label)).toEqual(['Capital One Orange Bowl', 'Allstate Sugar Bowl']);
		expect(roundOf(bracket, 'championship')[0]?.label).toBeUndefined();
	});

	it('drops the sponsor line from a bowl\'s name', () => {
		const rows = rowsOf('cfp2026').map(row => (/Rose Bowl/.test(row.headline ?? '') ? { ...row, headline: 'College Football Playoff Quarterfinal at the Rose Bowl Game Pres. by Prudential' } : row));
		expect(roundOf(cfpBracket(rows), 'quarterfinal')[0]?.label).toBe('Rose Bowl');
	});

	it.each(['STATUS_POSTPONED', 'STATUS_CANCELED'])('treats a %s game as unplayed instead of a 0-0 final', name => {
		const competitor = (id: string) => ({ id, score: '0', team: { abbreviation: id } });
		const [row] = parseBracketRows({ events: [{ id: '1', competitions: [{ competitors: [competitor('5'), competitor('6')], status: { type: { name, state: 'post' } } }] }] });
		expect(row?.state).toBe('pre');
		expect(row?.sides.map(side => side.score)).toEqual([undefined, undefined]);
	});

	it('shows the semifinals and the title game as TBD placeholders that still open their game', () => {
		for (const matchup of [...roundOf(bracket, 'semifinal'), ...roundOf(bracket, 'championship')]) {
			expect(names(matchup)).toEqual(['tbd', 'tbd']);
			expect(matchup.status).toBe('pre');
			expect(matchup.gameIds).toHaveLength(1);
			expect(matchup.startTime).toBeDefined();
		}
		expect(roundOf(bracket, 'semifinal').map(m => m.gameIds[0])).toEqual(['401874300', '401874301']);
	});

	it('keeps connectors honest across the byes', () => {
		expectFeedingRule(bracket);
	});

	it('places the TBD semifinals by their bracket links, not by date, when the links disagree', () => {
		const swapped = cfpBracket(rowsOf('cfp2026'), new Map([['401874300', 2], ['401874301', 1]]));
		expect(roundOf(swapped, 'semifinal').map(m => m.gameIds[0])).toEqual(['401874301', '401874300']);
	});
});

describe('the College Football Playoff when finished (2025-26)', () => {
	const bracket = cfpBracket(rowsOf('cfp2025'));

	it('fills every round with a decided matchup', () => {
		expect(bracket.sections[0]?.rounds.flatMap(r => r.matchups).filter(m => m.slots[1].kind !== 'bye').every(m => m.status === 'post')).toBe(true);
		expect(roundOf(bracket, 'semifinal').map(names)).toEqual([['ORE#5', 'IU#1'], ['MISS#6', 'MIA#10']]);
	});

	it('crowns the champion in the last matchup', () => {
		const [title] = roundOf(bracket, 'championship');
		expect(names(title as BracketMatchup)).toEqual(['IU#1', 'MIA#10']);
		expect(title?.slots.map(s => s.kind === 'team' && s.outcome)).toEqual(['won', 'lost']);
		expect(title?.slots.map(s => s.kind === 'team' && s.score)).toEqual([27, 21]);
	});

	it('keeps connectors honest across the byes', () => {
		expectFeedingRule(bracket);
	});
});

describe('the NCAA men\'s tournament (2026)', () => {
	const rows = rowsOf('ncaab2026');
	const bracket = ncaaBracket('ncaab', rows);

	it('has the four regions and a Final Four section', () => {
		expect(bracket.sections.map(s => s.id)).toEqual(['east', 'midwest', 'south', 'west', 'finalFour']);
		expect(bracket.sections.slice(0, 4).map(s => s.name)).toEqual(['East', 'Midwest', 'South', 'West']);
		expect(bracket.sections[4]?.name).toBeUndefined();
		expect(bracket.sections.slice(0, 4).map(s => s.rounds.map(r => [r.key, r.matchups.length]))).toEqual(
			Array.from({ length: 4 }, () => [['firstRound', 8], ['secondRound', 4], ['sweet16', 2], ['elite8', 1]]),
		);
		expect(bracket.sections[4]?.rounds.map(r => [r.key, r.matchups.length])).toEqual([['finalFour', 2], ['championship', 1]]);
	});

	it('orders each region by the standard 1v16, 8v9, 5v12, 4v13, 6v11, 3v14, 7v10, 2v15 lines', () => {
		expect(roundOf(bracket, 'firstRound', 0).map(names)).toEqual([
			['DUKE#1', 'SIE#16'], ['OSU#8', 'TCU#9'], ['SJU#5', 'UNI#12'], ['KU#4', 'CBU#13'],
			['LOU#6', 'USF#11'], ['MSU#3', 'NDSU#14'], ['UCLA#7', 'UCF#10'], ['CONN#2', 'FUR#15'],
		]);
	});

	it('shows a First Four winner as a normal team in the first-round slot, in the order of play', () => {
		const midwest = roundOf(bracket, 'firstRound', 1);
		expect(names(midwest[0] as BracketMatchup)).toEqual(['MICH#1', 'HOW#16']);
		expect(names(midwest[4] as BracketMatchup)).toEqual(['TENN#6', 'M-OH#11']);
		expect(roundOf(bracket, 'firstRound', 3).map(m => names(m)[1])).toContain('TEX#11');
	});

	it('shows an undecided First Four game as a pending slot', () => {
		const placeholder = (row: BracketRow): BracketRow => ({
			...unplayed(row),
			sides: unplayed(row).sides.map(s => (s.team?.abbreviation === 'HOW' ? { ...s, teamId: '-1', team: undefined, rank: undefined } : s)),
		});
		const undecided = rows.map(row => {
			if (/Midwest Region - First Four/.test(row.headline ?? '') && row.sides.some(s => s.rank === 16)) return unplayed(row);
			return !/First Four/.test(row.headline ?? '') && row.sides.some(s => s.team?.abbreviation === 'HOW') ? placeholder(row) : row;
		});
		const midwest = roundOf(ncaaBracket('ncaab', undecided), 'firstRound', 1);
		expect(names(midwest[0] as BracketMatchup)).toEqual(['MICH#1', 'pending HOW/UMBC']);
		const slot = midwest[0]?.slots[1];
		expect(slot?.kind === 'pending' && slot.teams.map(t => t.seed)).toEqual([16, 16]);
		expect(midwest[0]?.status).toBe('pre');
	});

	it('carries seeds to the Final Four even when a later round reports every team as seed 1', () => {
		const flattened = rows.map(row => (
			/Final Four|National Championship/.test(row.headline ?? '')
				? { ...row, sides: row.sides.map(s => ({ ...s, rank: 1 })) }
				: row
		));
		const final = ncaaBracket('ncaab', flattened).sections[4];
		expect(final?.rounds[0]?.matchups.map(names)).toEqual([['CONN#2', 'ILL#3'], ['MICH#1', 'ARIZ#1']]);
		expect(final?.rounds[1]?.matchups.map(names)).toEqual([['CONN#2', 'MICH#1']]);
	});

	it('pairs the regions the way the Final Four games did', () => {
		const [semifinals] = bracket.sections[4]?.rounds ?? [];
		expect(semifinals?.matchups.map(m => m.gameIds)).toEqual([['401856598'], ['401856599']]);
		expect(bracket.sections[4]?.rounds[1]?.matchups[0]?.slots.map(s => s.kind === 'team' && s.outcome)).toEqual(['lost', 'won']);
	});

	it('keeps connectors honest in every section', () => {
		expectFeedingRule(bracket);
	});
});

describe('the NCAA women\'s tournament (2026)', () => {
	const rows = rowsOf('ncaaw2026');
	const bracket = ncaaBracket('ncaaw', rows);

	it('names the regions from the headline and lists them in order', () => {
		expect(bracket.sections.map(s => s.name)).toEqual(['Regional 1', 'Regional 2', 'Regional 3', 'Regional 4', undefined]);
	});

	it('gives a First Four winner its own seed rather than the seed of the line it fills', () => {
		const regional4 = roundOf(bracket, 'firstRound', 3);
		expect(names(regional4[0] as BracketMatchup)).toEqual(['SC#1', 'SOU#16']);
		expect(roundOf(bracket, 'secondRound', 3).map(names)).toContainEqual(['UVA#10', 'IOWA#2']);
	});

	it('carries a team\'s seed forward when the feed reports 1 for everyone late in the tournament', () => {
		const flattened = rows.map(row => (
			/Regional \d in \w+ - (?:Sweet 16|Elite 8)|Final Four|National Championship/.test(row.headline ?? '')
				? { ...row, sides: row.sides.map(s => ({ ...s, rank: 1 })) }
				: row
		));
		const late = ncaaBracket('ncaaw', flattened);
		expect(roundOf(late, 'sweet16', 3).map(names)).toEqual([['SC#1', 'OU#4'], ['TCU#3', 'UVA#10']]);
		expect(roundOf(late, 'elite8', 0).map(names)).toEqual([['CONN#1', 'ND#6']]);
	});

	it('keeps connectors honest in every section', () => {
		expectFeedingRule(bracket);
	});
});

const unplayed = (row: BracketRow): BracketRow => ({ ...row, state: 'pre', sides: row.sides.map(s => ({ ...s, score: undefined, winner: false })) });

const blankTeams = (row: BracketRow): BracketRow => ({
	...row,
	state: 'pre',
	sides: row.sides.map((s, i) => ({ teamId: `-${i + 1}`, team: undefined, rank: undefined, score: undefined, winner: false })),
});

describe('the Final Four pairing when no semifinal has teams', () => {
	const blankFinalFour = (rows: BracketRow[]) => rows.map(row => (/Final Four/.test(row.headline ?? '') ? blankTeams(row) : row));
	const semifinalsOf = (bracket: Bracket) => roundOf(bracket, 'finalFour', 4);

	it('takes the women\'s pairing from the fixed rule, Regional 1 v 4 and 2 v 3', () => {
		const bracket = ncaaBracket('ncaaw', blankFinalFour(rowsOf('ncaaw2026')));
		expect(semifinalsOf(bracket).map(names)).toEqual([['CONN#1', 'SC#1'], ['UCLA#1', 'TEX#1']]);
		expect(semifinalsOf(bracket).every(m => m.gameIds.length === 0)).toBe(true);
	});

	it('takes the men\'s pairing from the Elite 8 links', () => {
		const rows = blankFinalFour(rowsOf('ncaab2026'));
		const advances = new Map(rows.filter(r => /Elite 8/.test(r.headline ?? '')).map(r => [r.id, { advancesTo: /East|South/.test(r.headline ?? '') ? '322' : '323' }]));
		expect(semifinalsOf(ncaaBracket('ncaab', rows, advances)).map(names)).toEqual([['CONN#2', 'ILL#3'], ['MICH#1', 'ARIZ#1']]);
	});

	it('leaves the men\'s semifinal slots TBD rather than guessing when nothing says who meets', () => {
		const bracket = ncaaBracket('ncaab', blankFinalFour(rowsOf('ncaab2026')));
		expect(semifinalsOf(bracket).map(names)).toEqual([['tbd', 'tbd'], ['tbd', 'tbd']]);
	});

	it('asks for the four Elite 8 links only when the men\'s pairing is unknown', () => {
		const men = blankFinalFour(rowsOf('ncaab2026'));
		const elite8 = men.filter(r => /Elite 8/.test(r.headline ?? '')).map(r => r.id);
		expect(ncaaLinkIds(men).toSorted()).toEqual([...elite8, '401856598', '401856599'].toSorted());
		expect(ncaaLinkIds(rowsOf('ncaab2026'))).toEqual([]);
		expect(ncaaLinkIds(blankFinalFour(rowsOf('ncaaw2026')))).toEqual(['401856588', '401856589']);
	});

	it('does not read a pairing from a single decided Elite 8 game', () => {
		const rows = blankFinalFour(rowsOf('ncaab2026')).filter(r => !/Elite 8/.test(r.headline ?? '') || /West Region/.test(r.headline ?? ''));
		const bracket = ncaaBracket('ncaab', rows);
		expect(semifinalsOf(bracket).map(names)).toEqual([['tbd', 'tbd'], ['tbd', 'tbd']]);
		expect(names(roundOf(bracket, 'elite8', 3)[0] as BracketMatchup)).toEqual(['ARIZ#1', 'PUR#2']);
	});

	it('keeps a played semifinal where it is when only one has teams', () => {
		const rows = rowsOf('ncaab2026').map(row => (/Final Four/.test(row.headline ?? '') && row.id === '401856599' ? blankTeams(row) : row));
		const semifinals = semifinalsOf(ncaaBracket('ncaab', rows));
		expect(names(semifinals[0] as BracketMatchup)).toEqual(['CONN#2', 'ILL#3']);
		expect(names(semifinals[1] as BracketMatchup)).toEqual(['MICH#1', 'ARIZ#1']);
	});
});

describe('NCAA games whose teams are not known yet', () => {
	it('leaves a blanked round unplaced instead of guessing by date', () => {
		const rows = rowsOf('ncaab2026').map(row => (/East Region - 2nd Round/.test(row.headline ?? '') ? blankTeams(row) : row));
		const secondRound = roundOf(ncaaBracket('ncaab', rows), 'secondRound', 0);
		expect(secondRound.every(m => m.gameIds.length === 0 && m.startTime === undefined)).toBe(true);
		expect(secondRound.map(names)).toEqual([['DUKE#1', 'TCU#9'], ['SJU#5', 'KU#4'], ['LOU#6', 'MSU#3'], ['UCLA#7', 'CONN#2']]);
	});

	it('places them by their links when the links are known', () => {
		const all = rowsOf('ncaab2026');
		const blanked = all.filter(r => /East Region - 2nd Round/.test(r.headline ?? ''));
		const rows = all.map(row => (blanked.includes(row) ? blankTeams(row) : row));
		const links = new Map(blanked.map((row, i) => [row.id, { location: 4 - i }]));
		const secondRound = roundOf(ncaaBracket('ncaab', rows, links), 'secondRound', 0);
		expect(secondRound.map(m => m.gameIds[0])).toEqual(blanked.toReversed().map(r => r.id));
	});
});

describe('First Four games', () => {
	it('hang on the first-round matchup their winner fills', () => {
		const rows = rowsOf('ncaab2026');
		const howGame = rows.find(r => /Midwest Region - First Four/.test(r.headline ?? '') && r.sides.some(s => s.team?.abbreviation === 'HOW')) as BracketRow;
		const midwest = roundOf(ncaaBracket('ncaab', rows), 'firstRound', 1);
		expect(midwest[0]?.feederGameIds).toEqual([howGame.id]);
		expect(midwest[0]?.gameIds).not.toContain(howGame.id);
		expect(midwest[1]?.feederGameIds).toBeUndefined();
	});
});

describe('the NBA playoffs (2026)', () => {
	const bracket = proOf('nba');

	it('has one section of 8, 4, 2 and 1 series, East first, with the play-in left out', () => {
		expect(bracket.sections).toHaveLength(1);
		expect(bracket.sections[0]?.rounds.map(r => [r.key, r.matchups.length])).toEqual([
			['firstRound', 8], ['conferenceSemifinal', 4], ['conferenceFinal', 2], ['final', 1],
		]);
		const allGameIds = new Set(bracket.sections[0]?.rounds.flatMap(r => r.matchups.flatMap(m => m.gameIds)));
		const playIn = rowsOf('nbaPostseason').filter(r => r.seasonType === 5);
		expect(playIn.length).toBeGreaterThan(0);
		expect(playIn.some(r => allGameIds.has(r.id))).toBe(false);
	});

	it('seeds the first round 1v8, 4v5, 3v6, 2v7 with the East on top', () => {
		expect(roundOf(bracket, 'firstRound').map(names)).toEqual([
			['DET#1', 'ORL#8'], ['CLE#4', 'TOR#5'], ['NY#3', 'ATL#6'], ['BOS#2', 'PHI#7'],
			['OKC#1', 'PHX#8'], ['LAL#4', 'HOU#5'], ['DEN#3', 'MIN#6'], ['SA#2', 'POR#7'],
		]);
	});

	it('leaves an undecided seed TBD while its series is scheduled against nobody', () => {
		const firstRound = rowsOf('nbaPostseason').filter(r => /1st Round/.test(r.headline ?? '')).map(unplayed);
		const [eighth] = roundOf(proOf('nba', firstRound), 'firstRound')[0]!.slots.slice(1);
		const eighthId = eighth?.kind === 'team' ? eighth.team.id : '';
		const rows = firstRound.map(row => ({ ...row, sides: row.sides.map(side => (side.teamId === eighthId ? { teamId: '-1', winner: false } : side)) }));
		expect(names(roundOf(proOf('nba', rows), 'firstRound')[0]!)[1]).toBe('tbd');
	});

	it('counts series wins, marks the clinching team and keeps every game id', () => {
		const [detroit, , , boston] = roundOf(bracket, 'firstRound');
		expect(detroit?.slots.map(s => s.kind === 'team' && [s.seriesWins, s.outcome])).toEqual([[4, 'won'], [3, 'lost']]);
		expect(detroit?.series?.bestOf).toBe(7);
		expect(detroit?.series?.games).toHaveLength(7);
		expect(detroit?.gameIds).toHaveLength(7);
		expect(boston?.slots.map(s => s.kind === 'team' && s.outcome)).toEqual(['lost', 'won']);
		expect(detroit?.slots.some(s => s.kind === 'team' && s.score !== undefined)).toBe(false);
	});

	it('records the winner of every game in the series', () => {
		const [sweep] = roundOf(bracket, 'firstRound', 0).slice(4);
		const winners = sweep?.series?.games.map(g => g.winnerTeamId);
		expect(new Set(winners).size).toBe(1);
		expect(winners).toHaveLength(4);
	});

	it('plays the Finals between the two conference champions', () => {
		const [finals] = roundOf(bracket, 'final');
		expect(names(finals as BracketMatchup)).toEqual(['NY#3', 'SA#2']);
		expect(finals?.slots.map(s => s.kind === 'team' && s.seriesWins)).toEqual([4, 1]);
	});

	it('keeps connectors honest', () => {
		expectFeedingRule(bracket);
	});

	it('advances the winners it knows into the next round and leaves the rest TBD', () => {
		const withoutBostonPhilly = rowsOf('nbaPostseason').filter(r => !r.sides.some(s => s.team?.abbreviation === 'BOS'));
		const early = proOf('nba', withoutBostonPhilly.filter(r => /1st Round/.test(r.headline ?? '')));
		expect(roundOf(early, 'firstRound')[3]?.status).toBe('pre');
		expect(names(roundOf(early, 'firstRound')[3] as BracketMatchup)).toEqual(['BOS#2', 'PHI#7']);
		const semifinals = roundOf(early, 'conferenceSemifinal');
		expect(semifinals.map(names)).toEqual([['DET#1', 'CLE#4'], ['NY#3', 'tbd'], ['OKC#1', 'LAL#4'], ['MIN#6', 'SA#2']]);
		expect(semifinals.every(m => m.status === 'pre' && m.gameIds.length === 0)).toBe(true);
		expect(semifinals[1]?.series).toEqual({ bestOf: 7, games: [] });
		expect(names(roundOf(early, 'final')[0] as BracketMatchup)).toEqual(['tbd', 'tbd']);
		expectFeedingRule(early);
	});

	it('reports a series in progress as live, with the next unplayed game as its start time', () => {
		const rows = rowsOf('nbaPostseason');
		const series = rows.filter(r => /1st Round/.test(r.headline ?? '') && r.sides.some(s => s.team?.abbreviation === 'NY') && r.sides.some(s => s.team?.abbreviation === 'ATL'));
		const played = series.slice(0, 2);
		const next = { ...(series[2] as BracketRow), state: 'pre' as const, sides: (series[2] as BracketRow).sides.map(s => ({ ...s, score: undefined, winner: false })) };
		const rest = rows.filter(r => !series.includes(r));
		const [knicks] = roundOf(proOf('nba', [...rest.filter(r => /1st Round/.test(r.headline ?? '')), ...played, next]), 'firstRound').slice(2);
		expect(knicks?.status).toBe('in');
		expect(knicks?.startTime).toBe(next.date);
		expect(knicks?.slots.every(s => s.kind === 'team' && s.outcome === undefined)).toBe(true);
	});
});

describe('the NHL playoffs (2026)', () => {
	const bracket = proOf('nhl');

	it('pairs each division winner with a wild card and the other division\'s top two against each other', () => {
		expect(roundOf(bracket, 'firstRound').map(names)).toEqual([
			['CAR#1', 'OTT#6'], ['PIT#7', 'PHI#8'], ['BUF#2', 'BOS#5'], ['TB#3', 'MTL#4'],
			['COL#1', 'LA#8'], ['DAL#2', 'MIN#3'], ['VGK#4', 'UTA#6'], ['EDM#5', 'ANA#7'],
		]);
	});

	it('plays the Stanley Cup Final between the conference champions', () => {
		const [final] = roundOf(bracket, 'final');
		expect(names(final as BracketMatchup)).toEqual(['CAR#1', 'VGK#4']);
		expect(final?.slots.map(s => s.kind === 'team' && s.outcome)).toEqual(['won', 'lost']);
	});

	it('keeps connectors honest', () => {
		expectFeedingRule(bracket);
	});
});

describe('the MLB postseason (2026)', () => {
	const bracket = proOf('mlb');

	it('puts seeds 1 and 2 on byes in the Wild Card round, 4v5 above 3v6, the AL above the NL', () => {
		expect(roundOf(bracket, 'wildCard').map(names)).toEqual([
			['TB#1', 'bye'], ['NYY#4', 'BOS#5'], ['HOU#3', 'CHW#6'], ['CLE#2', 'bye'],
			['MIL#1', 'bye'], ['SD#4', 'CHC#5'], ['ATL#3', 'PHI#6'], ['LAD#2', 'bye'],
		]);
		expect(roundOf(bracket, 'wildCard').filter(m => m.slots[1].kind === 'bye').every(m => m.series === undefined)).toBe(true);
	});

	it('plays the Wild Card round as best-of-3, the Division Series as best-of-5 and the rest as best-of-7', () => {
		const bestOf = (key: string) => [...new Set(roundOf(bracket, key).filter(m => m.slots[1].kind !== 'bye').map(m => m.series?.bestOf))];
		expect([bestOf('wildCard'), bestOf('divisionSeries'), bestOf('championshipSeries'), bestOf('final')]).toEqual([[3], [5], [7], [7]]);
		const [atlanta] = roundOf(bracket, 'wildCard').slice(6);
		expect(atlanta?.slots.map(s => s.kind === 'team' && [s.seriesWins, s.outcome])).toEqual([[2, 'won'], [1, 'lost']]);
	});

	it('feeds each bye team into the Division Series against the lower-seeded winner', () => {
		expect(roundOf(bracket, 'divisionSeries').map(names)).toEqual([
			['TB#1', 'NYY#4'], ['CHW#6', 'CLE#2'], ['MIL#1', 'SD#4'], ['ATL#3', 'LAD#2'],
		]);
	});

	it('keeps connectors honest across the byes', () => {
		expectFeedingRule(bracket);
	});
});

describe('the NFL playoffs (2025-26)', () => {
	const bracket = proOf('nfl');

	it('gives each conference a #1 seed on a bye in the Wild Card round, the AFC on top', () => {
		const wildCard = roundOf(bracket, 'wildCard');
		expect(wildCard.filter(m => m.slots[1].kind === 'bye').map(m => names(m)[0])).toEqual(['DEN#1', 'SEA#1']);
		expect(wildCard).toHaveLength(8);
	});

	it('leaves the Pro Bowl out', () => {
		const ids = bracket.sections[0]?.rounds.flatMap(r => r.matchups.flatMap(m => m.gameIds)) ?? [];
		const proBowl = rowsOf('nflPostseason').filter(r => /Pro Bowl/.test(r.headline ?? ''));
		expect(proBowl).toHaveLength(1);
		expect(ids).not.toContain(proBowl[0]?.id);
		expect(ids).toHaveLength(13);
	});

	it('reseeds so that the #1 seed plays the lowest seed left', () => {
		expect(roundOf(bracket, 'divisional').map(names)).toEqual([
			['DEN#1', 'BUF#6'], ['NE#2', 'HOU#5'], ['SEA#1', 'SF#6'], ['CHI#2', 'LAR#5'],
		]);
	});

	it('reorders the Wild Card games so the connectors reach the reseeded matchups', () => {
		expect(roundOf(bracket, 'wildCard').slice(0, 4).map(names)).toEqual([
			['DEN#1', 'bye'], ['JAX#3', 'BUF#6'], ['NE#2', 'LAC#7'], ['PIT#4', 'HOU#5'],
		]);
		expectFeedingRule(bracket);
	});

	it('shows the reseeded Divisional matchups before those games are on the schedule', () => {
		const wildCardOnly = rowsOf('nflPostseason').filter(r => /Wild Card/.test(r.headline ?? ''));
		const early = proOf('nfl', wildCardOnly);
		const divisional = roundOf(early, 'divisional');
		expect(divisional.slice(0, 2).map(names)).toEqual([['DEN#1', 'BUF#6'], ['NE#2', 'HOU#5']]);
		expect(divisional.every(m => m.status === 'pre' && m.gameIds.length === 0)).toBe(true);
		expect(divisional[0]?.series).toBeUndefined();
		expectFeedingRule(early);
	});

	const playedBy = (decided: string[]) => rowsOf('nflPostseason').flatMap(row => {
		if (!/Wild Card/.test(row.headline ?? '')) return [];
		return row.sides.some(side => decided.includes(side.team?.abbreviation ?? '')) ? [row] : [unplayed(row)];
	});
	const divisionalOf = (rows: BracketRow[]) => roundOf(proOf('nfl', rows), 'divisional').map(names);

	it('holds a #4 or #5 seed back while reseeding could still send another team to the #1 seed', () => {
		expect(divisionalOf(playedBy(['LAR'])).slice(2)).toEqual([['SEA#1', 'tbd'], ['tbd', 'tbd']]);
	});

	it('settles the #1 seed\'s opponent as soon as no lower seed can be left', () => {
		expect(divisionalOf(playedBy(['NE', 'BUF'])).slice(0, 2)).toEqual([['DEN#1', 'BUF#6'], ['NE#2', 'tbd']]);
		expectFeedingRule(proOf('nfl', playedBy(['NE', 'BUF'])));
	});

	it('advances a #2 seed at once, since it never meets the #1 seed', () => {
		expect(divisionalOf(playedBy(['NE'])).slice(0, 2)).toEqual([['DEN#1', 'tbd'], ['NE#2', 'tbd']]);
	});

	it('shows no teams while the field is still open, rather than today\'s standings', () => {
		const open = proOf('nfl', playedBy([]).map(blankTeams));
		expect(open.sections[0]?.rounds.flatMap(r => r.matchups.flatMap(m => m.slots)).some(slot => slot.kind === 'team')).toBe(false);
	});

	it('plays the Super Bowl between the conference champions, with scores', () => {
		const [superBowl] = roundOf(bracket, 'final');
		expect(names(superBowl as BracketMatchup)).toEqual(['NE#2', 'SEA#1']);
		expect(superBowl?.slots.map(s => s.kind === 'team' && [s.score, s.outcome])).toEqual([[13, 'lost'], [29, 'won']]);
	});
});

describe('bracketSeasonYear', () => {
	it.each([
		['cfp', '2027-01-15T00:30Z', 2026],
		['cfp', '2026-12-19T01:00Z', 2026],
		['nfl', '2026-02-08T23:30Z', 2025],
		['nfl', '2026-01-11T18:00Z', 2025],
		['nba', '2026-06-14T00:30Z', 2026],
		['nhl', '2026-04-25T19:00Z', 2026],
		['mlb', '2026-10-29T00:00Z', 2026],
		['ncaab', '2026-04-07T00:50Z', 2026],
		['ncaaw', '2026-03-18T23:00Z', 2026],
	] as const)('puts a %s game at %s in season %i', (kind, startTime, season) => {
		expect(bracketSeasonYear(kind, startTime)).toBe(season);
	});
});

describe('fetchBracket', () => {
	const respond = (body: unknown): Response => ({ ok: true, status: 200, headers: new Headers(), json: async () => body } as Response);

	const stubFetch = () => {
		const urls: string[] = [];
		const links = load('cfpSemifinalLinks') as Record<string, unknown>;
		const stub = jest.spyOn(globalThis, 'fetch').mockImplementation(async input => {
			const url = String(input);
			urls.push(url);
			if (url.includes('/scoreboard?')) return respond(load('cfp2026'));
			return respond(links[url.match(/events\/(\d+)\//)?.[1] ?? ''] ?? {});
		});
		return { urls, stub };
	};

	beforeEach(() => {
		clearBracketCache();
		jest.resetModules();
	});

	const finalGame = game({ id: '401874322', league: 'ncaaf', startTime: '2027-01-26T00:30Z', isPostseason: true, collegeTitleRound: true });

	it('asks for the season the game belongs to, and for the two semifinal links only', async () => {
		const { urls } = stubFetch();
		const bracket = await fetchBracket(finalGame);
		const [board, ...rest] = urls;
		expect(rest[0]).toContain('/football/leagues/college-football/events/');
		expect(board).toContain('/football/college-football/scoreboard?dates=2026&');
		expect(board).toContain('groups=80');
		expect(rest.toSorted().map(u => u.match(/events\/(\d+)\//)?.[1])).toEqual(['401874300', '401874301']);
		expect(roundOf(bracket as Bracket, 'semifinal').map(m => m.gameIds[0])).toEqual(['401874300', '401874301']);
	});

	it('answers a second look from the cache without another request', async () => {
		const { urls } = stubFetch();
		await fetchBracket(finalGame);
		const before = urls.length;
		await fetchBracket(finalGame);
		expect(urls).toHaveLength(before);
	});

	it('answers null for a game that has no bracket', async () => {
		const { urls } = stubFetch();
		expect(await fetchBracket(game({ league: 'nfl', isPostseason: true, postseasonLabel: 'Pro Bowl Games' }))).toBeNull();
		expect(urls).toHaveLength(0);
	});

	it('does not cache an empty answer', async () => {
		const empty = game({ league: 'ncaab', startTime: '2026-03-20T00:00Z', isPostseason: true, collegeSeeded: true });
		const board = jest.spyOn(globalThis, 'fetch').mockImplementation(async () => respond({ events: [] }));
		expect(await fetchBracket(empty)).toBeNull();
		board.mockImplementation(async () => respond(load('ncaab2026')));
		const later = Date.now() + 60_000;
		jest.spyOn(Date, 'now').mockReturnValue(later);
		expect(await fetchBracket(empty)).not.toBeNull();
	});

	it('rejects with the abort reason when the caller cancels', async () => {
		stubFetch();
		const controller = new AbortController();
		const pending = fetchBracket(finalGame, { signal: controller.signal });
		controller.abort(new Error('closed'));
		await expect(pending).rejects.toThrow('closed');
	});
});
