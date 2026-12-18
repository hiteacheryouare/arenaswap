import type { Game, LeagueId, SportType, TabRegistration, Team } from '@arenaswap/core/types';
import {
	applyTabSuggestions,
	assignTabToGame,
	dismissSuggestions,
	filterDismissedSuggestions,
	isSuggestableUrl,
	normalizeDismissedSuggestions,
	scoreTabGamePair,
	suggestTabAssignments,
	tabSuggestionWeights,
	type SuggestionTab,
	type TabSuggestion,
} from '../utils/tabSuggestions';

const team = (id: string, name: string, abbreviation: string): Team => ({ id, name, abbreviation, score: 0 });

const makeGame = (
	id: string,
	league: LeagueId,
	sportType: SportType,
	home: Team,
	away: Team,
	overrides: Partial<Game> = {},
): Game => ({
	id,
	league,
	sportType,
	homeTeam: home,
	awayTeam: away,
	period: 1,
	clockSeconds: 600,
	status: 'in',
	...overrides,
});

const makeTab = (id: number, title: string, url: string): SuggestionTab => ({ id, title, url });

const localTime = (day: number, hour: number): Date => new Date(2026, 7, day, hour);
const now = localTime(28, 12).getTime();

const celticsKnicks = makeGame(
	'401704999', 'nba', 'basketball',
	team('2', 'Boston Celtics', 'BOS'),
	team('18', 'New York Knicks', 'NYK'),
);
const celticsHeat = makeGame(
	'401705000', 'nba', 'basketball',
	team('2', 'Boston Celtics', 'BOS'),
	team('14', 'Miami Heat', 'MIA'),
	{ status: 'pre', startTime: localTime(28, 19).toISOString() },
);
const celticsKnicksLater = makeGame(
	'401705111', 'nba', 'basketball',
	team('2', 'Boston Celtics', 'BOS'),
	team('18', 'New York Knicks', 'NYK'),
	{ status: 'pre', startTime: localTime(28, 21).toISOString() },
);
const buckeyesWolverines = makeGame(
	'401600001', 'ncaaf', 'football',
	team('194', 'Ohio State Buckeyes', 'OSU'),
	team('130', 'Michigan Wolverines', 'MICH'),
);
const liverpoolArsenal = makeGame(
	'704789', 'epl', 'soccer',
	team('364', 'Liverpool FC', 'LIV'),
	team('359', 'Arsenal', 'ARS'),
);
const redSoxBlueJays = makeGame(
	'401580002', 'mlb', 'baseball',
	team('2', 'Boston Red Sox', 'BOS'),
	team('14', 'Toronto Blue Jays', 'TOR'),
);
const madridBarcelona = makeGame(
	'401590003', 'laliga', 'soccer',
	team('86', 'Real Madrid', 'RMA'),
	team('83', 'Barcelona', 'BAR'),
);

describe('scoreTabGamePair', () => {
	describe('matches that must not happen', () => {
		it('ignores look-alikes of a city: a newspaper, or a name shared with a team', () => {
			const tab = makeTab(1, 'Boston Globe - Local News', 'https://bostonglobe.com/');
			expect(scoreTabGamePair(tab, celticsKnicks)).toBe(0);
			expect(scoreTabGamePair(tab, redSoxBlueJays)).toBe(0);
			const nytimes = makeTab(2, 'The New York Times', 'https://nytimes.com/');
			expect(scoreTabGamePair(nytimes, celticsKnicks)).toBe(0);
		});

		it('does not match an abbreviation inside a longer word or on its own', () => {
			const tab = makeTab(3, 'Best Jobs in Boston', 'https://example.com/jobs/boston');
			expect(scoreTabGamePair(tab, celticsKnicks)).toBe(0);
			const extension = makeTab(4, 'OSU Extension Service', 'https://extension.osu.edu/');
			expect(scoreTabGamePair(extension, buckeyesWolverines)).toBe(0);
		});

		it('ignores a club-form word standing alone', () => {
			const tab = makeTab(5, 'Real Sociedad transfer news', 'https://example.com/real-sociedad');
			expect(scoreTabGamePair(tab, madridBarcelona)).toBe(0);
		});
	});

	describe('matches that must happen', () => {
		const threshold = tabSuggestionWeights.preCheckThreshold;

		it('recognises the matchup however a stream tab words it', () => {
			const atleti = makeGame(
				'401590004', 'laliga', 'soccer',
				team('1068', 'Atletico Madrid', 'ATM'),
				team('83', 'Barcelona', 'BAR'),
			);
			const cases: [SuggestionTab, Game][] = [
				[makeTab(10, 'Celtics vs Knicks Live Stream', 'https://streameast.io/nba/celtics-vs-knicks'), celticsKnicks],
				[makeTab(11, 'Red Sox @ Blue Jays', 'https://example.com/watch'), redSoxBlueJays],
				[makeTab(12, 'Liverpool vs Arsenal live', 'https://example.com/watch'), liverpoolArsenal],
				[makeTab(13, 'Real Madrid vs Barcelona', 'https://example.com/watch'), madridBarcelona],
				[makeTab(14, 'Ohio State vs Michigan | Watch', 'https://example.com/watch'), buckeyesWolverines],
				[makeTab(15, 'BOS 102 - NYK 98 - Final', 'https://example.com/scores'), celticsKnicks],
				[makeTab(16, 'Atlético Madrid vs Barcelona', 'https://example.com/watch'), atleti],
			];
			for (const [tab, game] of cases) {
				expect({ tab: tab.title, atOrAbove: scoreTabGamePair(tab, game) >= threshold }).toEqual({ tab: tab.title, atOrAbove: true });
			}

			const fromUrl = makeTab(17, 'Live Stream', 'https://x.tv/nba/boston-celtics-vs-new-york-knicks');
			expect(scoreTabGamePair(fromUrl, celticsKnicks)).toBeGreaterThan(50);
			expect(scoreTabGamePair(makeTab(18, '', 'https://x.com/s?q=Boston%20Celtics%20Knicks'), celticsKnicks)).toBeGreaterThan(0);
			expect(() => scoreTabGamePair(makeTab(19, 'Celtics Knicks', 'https://x.com/%E0%A4%A'), celticsKnicks)).not.toThrow();
		});
	});

	describe('league corroboration', () => {
		it('a league mention helps a row but cannot surface one', () => {
			expect(scoreTabGamePair(makeTab(20, 'NBA Scores and Standings', 'https://espn.com/nba/scoreboard'), celticsKnicks)).toBe(0);
			const bare = scoreTabGamePair(makeTab(21, 'Celtics live', 'https://example.com/watch'), celticsKnicks);
			const withLeague = scoreTabGamePair(makeTab(22, 'Celtics live', 'https://espn.com/nba/x'), celticsKnicks);
			expect(withLeague).toBeGreaterThan(bare);
		});

		it('takes the max of label and path rather than the sum', () => {
			expect(scoreTabGamePair(makeTab(23, 'NBA Celtics live', 'https://espn.com/nba/x'), celticsKnicks))
				.toBe(scoreTabGamePair(makeTab(24, 'Celtics live', 'https://espn.com/nba/x'), celticsKnicks));
		});

		it('does not fire on fragments of a dotted soccer path', () => {
			const tab = makeTab(25, 'eng 1 news', 'https://example.com/eng/1');
			expect(scoreTabGamePair(tab, liverpoolArsenal)).toBe(0);
		});
	});

	describe('the ESPN event id', () => {
		it('matches when the id sits behind a recognisable key', () => {
			const tab = makeTab(30, 'Knicks vs Celtics', 'https://www.espn.com/nba/game/_/gameId/401704999/knicks-celtics');
			expect(scoreTabGamePair(tab, celticsKnicks)).toBeGreaterThan(120);
		});

		it('ignores numbers that are not event ids: a bare id, a six-digit soccer id in a product URL, a demo id', () => {
			const tab = makeTab(31, '', 'https://example.com/watch?t=401704999');
			expect(scoreTabGamePair(tab, celticsKnicks)).toBe(0);
			const product = makeTab(32, 'Running Shoes', 'https://shop.example.com/product/704789');
			expect(scoreTabGamePair(product, liverpoolArsenal)).toBe(0);
			const mock = makeGame('mock-1', 'nba', 'basketball', team('2', 'Boston Celtics', 'BOS'), team('18', 'New York Knicks', 'NYK'));
			const demo = makeTab(33, '', 'https://example.com/gameId/mock-1');
			expect(scoreTabGamePair(demo, mock)).toBe(0);
		});
	});
});

describe('suggestTabAssignments', () => {
	const base = { games: [celticsKnicks, celticsHeat, buckeyesWolverines], registry: [] as TabRegistration[], now };

	it('breaks ties: live over scheduled, then the earlier kickoff over the lower id', () => {
		const tab = makeTab(1, 'Celtics vs Knicks Live', 'https://example.com/watch');
		const [first, ...rest] = suggestTabAssignments({ ...base, games: [celticsKnicksLater, celticsKnicks], tabs: [tab] });
		expect(first.gameId).toBe(celticsKnicks.id);
		expect(rest).toHaveLength(0);
		const earlierKickoffHigherId = makeGame(
			'401700002', 'nba', 'basketball',
			team('2', 'Boston Celtics', 'BOS'),
			team('18', 'New York Knicks', 'NYK'),
			{ status: 'in', startTime: '2026-08-28T19:00:00Z' },
		);
		const laterKickoffLowerId = makeGame(
			'401700001', 'nba', 'basketball',
			team('2', 'Boston Celtics', 'BOS'),
			team('18', 'New York Knicks', 'NYK'),
			{ status: 'in', startTime: '2026-08-28T22:00:00Z' },
		);
		const [earliest] = suggestTabAssignments({
			...base,
			games: [laterKickoffLowerId, earlierKickoffHigherId],
			tabs: [tab],
		});
		expect(earliest.gameId).toBe(earlierKickoffHigherId.id);
	});

	it('gives each tab exactly one row, its best game', () => {
		const tab = makeTab(1, 'Celtics vs Knicks Live', 'https://example.com/watch');
		const suggestions = suggestTabAssignments({ ...base, tabs: [tab] });
		expect(suggestions).toHaveLength(1);
		expect(suggestions[0].gameId).toBe(celticsKnicks.id);
	});

	it('leaves a weak row unchecked and checks a strong one', () => {
		const strong = makeTab(1, 'Celtics vs Knicks Live', 'https://espn.com/nba/x');
		const weak = makeTab(2, 'Ohio State Buckeyes roster', 'https://example.com/roster');
		const suggestions = suggestTabAssignments({ ...base, tabs: [strong, weak] });
		expect(suggestions.find(s => s.tabId === 1)?.preChecked).toBe(true);
		expect(suggestions.find(s => s.tabId === 2)?.preChecked).toBe(false);
	});

	it('excludes paired tabs and games, the extension\'s own pages, non-web tabs, the standby stream tab and finished games', () => {
		const tab = makeTab(1, 'Celtics vs Knicks Live', 'https://example.com/watch');
		const other = makeTab(2, 'Celtics vs Knicks Mirror', 'https://example.com/mirror');
		expect(suggestTabAssignments({ ...base, tabs: [tab], registry: [{ tabId: 1, gameId: 'unrelated' }] })).toHaveLength(0);
		expect(suggestTabAssignments({ ...base, tabs: [other], registry: [{ tabId: 9, gameId: celticsKnicks.id }] })
			.every(s => s.gameId !== celticsKnicks.id)).toBe(true);

		const own = makeTab(1, 'ArenaSwap - Celtics vs Knicks', 'chrome-extension://abcdef/popup.html');
		const blank = makeTab(2, 'Celtics vs Knicks', 'about:blank');
		const settings = makeTab(3, 'Celtics vs Knicks', 'edge://settings');
		expect(suggestTabAssignments({ ...base, tabs: [own, blank, settings] })).toHaveLength(0);

		const standby = makeTab(7, 'Celtics vs Knicks Live', 'https://example.com/watch');
		expect(suggestTabAssignments({ ...base, tabs: [standby], standbyStreamTabId: 7 })).toHaveLength(0);

		const done = makeGame('401704998', 'nba', 'basketball', team('2', 'Boston Celtics', 'BOS'), team('18', 'New York Knicks', 'NYK'), { status: 'post' });
		expect(suggestTabAssignments({ tabs: [tab], games: [done], registry: [] })).toHaveLength(0);
	});

	it('suggests a game that starts later today', () => {
		const tab = makeTab(1, 'Celtics vs Knicks Preview', 'https://example.com/watch');
		const [first] = suggestTabAssignments({ ...base, games: [celticsKnicksLater], tabs: [tab] });
		expect(first?.gameId).toBe(celticsKnicksLater.id);
	});

	it('holds a game scheduled for tomorrow until its day comes, and skips one with no start time', () => {
		const tab = makeTab(1, 'Celtics vs Knicks Preview', 'https://example.com/watch');
		const tomorrow = { ...celticsKnicksLater, startTime: localTime(29, 1).toISOString() };
		expect(suggestTabAssignments({ ...base, games: [tomorrow], tabs: [tab] })).toHaveLength(0);
		expect(suggestTabAssignments({ ...base, games: [tomorrow], tabs: [tab], now: localTime(29, 0).getTime() })).toHaveLength(1);
		const undated = { ...celticsKnicksLater, startTime: undefined };
		expect(suggestTabAssignments({ ...base, games: [undated], tabs: [tab] })).toHaveLength(0);
	});

	it('drops dismissed pairs', () => {
		const tab = makeTab(1, 'Celtics vs Knicks Live', 'https://example.com/watch');
		expect(suggestTabAssignments({ ...base, tabs: [tab], dismissed: [`1:${celticsKnicks.id}`] })).toHaveLength(0);
	});

	it('produces identical output regardless of input order', () => {
		const tabs = [
			makeTab(1, 'Celtics vs Knicks Live', 'https://example.com/watch'),
			makeTab(2, 'Ohio State vs Michigan', 'https://example.com/cfb'),
		];
		const forward = suggestTabAssignments({ ...base, tabs });
		const reversed = suggestTabAssignments({ ...base, tabs: tabs.toReversed(), games: base.games.toReversed() });
		expect(reversed).toEqual(forward);
	});
});

describe('registry writes', () => {
	it('keeps one tab per game and one game per tab', () => {
		const registry: TabRegistration[] = [{ tabId: 1, gameId: 'a' }, { tabId: 2, gameId: 'b' }];
		expect(assignTabToGame(registry, 2, 'a')).toEqual([{ tabId: 2, gameId: 'a' }]);
	});

	it('drops a later accepted row that collides with an earlier one', () => {
		const accepted: TabSuggestion[] = [
			{ tabId: 1, gameId: 'a', score: 90, preChecked: true },
			{ tabId: 2, gameId: 'a', score: 70, preChecked: true },
			{ tabId: 1, gameId: 'b', score: 60, preChecked: false },
		];
		expect(applyTabSuggestions([], accepted)).toEqual([{ tabId: 1, gameId: 'a' }]);
	});
});

describe('dismissal', () => {
	const shown: TabSuggestion[] = [
		{ tabId: 1, gameId: 'a', score: 90, preChecked: true },
		{ tabId: 2, gameId: 'b', score: 40, preChecked: false },
	];

	it('records every shown pair, not just the checked ones', () => {
		const dismissed = dismissSuggestions([], shown);
		expect(dismissed).toEqual(['1:a', '2:b']);
		expect(filterDismissedSuggestions(shown, dismissed)).toHaveLength(0);
	});

	it('lets a genuinely new pair through, and re-raises a dismissed tab that navigates to a different game', () => {
		const dismissed = dismissSuggestions([], shown);
		const fresh: TabSuggestion = { tabId: 3, gameId: 'c', score: 80, preChecked: true };
		expect(filterDismissedSuggestions([...shown, fresh], dismissed)).toEqual([fresh]);
		const moved: TabSuggestion = { tabId: 1, gameId: 'c', score: 80, preChecked: true };
		expect(filterDismissedSuggestions([moved], dismissed)).toEqual([moved]);
	});

	it('normalizes whatever session storage hands back', () => {
		expect(normalizeDismissedSuggestions(undefined)).toEqual([]);
		expect(normalizeDismissedSuggestions('x')).toEqual([]);
		expect(normalizeDismissedSuggestions([1, 'a:b', 'a:b', ''])).toEqual(['a:b']);
	});
});

describe('isSuggestableUrl', () => {
	it('accepts ordinary web pages and rejects browser surfaces', () => {
		expect(isSuggestableUrl('https://espn.com/nba')).toBe(true);
		expect(isSuggestableUrl('')).toBe(false);
		for (const url of ['chrome://extensions', 'about:blank', 'file:///tmp/x', 'view-source:https://x.com', 'moz-extension://a/b.html']) {
			expect(isSuggestableUrl(url)).toBe(false);
		}
	});
});

describe('same-city collisions', () => {
	const ramsChargers = makeGame(
		'401700010', 'nfl', 'football',
		team('24', 'Los Angeles Chargers', 'LAC'),
		team('14', 'Los Angeles Rams', 'LAR'),
	);
	const dodgersBraves = makeGame(
		'401580011', 'mlb', 'baseball',
		team('15', 'Atlanta Braves', 'ATL'),
		team('19', 'Los Angeles Dodgers', 'LAD'),
	);
	const cubsWhiteSox = makeGame(
		'401580012', 'mlb', 'baseball',
		team('16', 'Chicago White Sox', 'CWS'),
		team('16', 'Chicago Cubs', 'CHC'),
	);

	const mlbTab = makeTab(40, 'MLB - Xfinity Stream',
		'https://www.xfinity.com/stream/live/Watch-MLB-Baseball---Los-Angeles-Dodgers-at-Atlanta-Braves/5628918118244997105/FS1HD');

	it('does not let one city stand in for two teams that share it, or a bare city for either of them', () => {
		expect(scoreTabGamePair(mlbTab, ramsChargers)).toBe(0);
		const tab = makeTab(41, 'Chicago', 'https://example.com/chicago');
		expect(scoreTabGamePair(tab, cubsWhiteSox)).toBe(0);
	});

	it('still matches same-city games, and leaves half a matchup unchecked', () => {
		expect(scoreTabGamePair(mlbTab, dodgersBraves)).toBeGreaterThanOrEqual(tabSuggestionWeights.preCheckThreshold);

		const nicknames = makeTab(42, 'Rams vs Chargers live', 'https://example.com/watch');
		expect(scoreTabGamePair(nicknames, ramsChargers)).toBeGreaterThan(50);

		const oneTeam = makeTab(43, 'Los Angeles Rams', 'https://example.com/watch');
		const ramsSeahawks = makeGame(
			'401700014', 'nfl', 'football',
			team('26', 'Seattle Seahawks', 'SEA'),
			team('14', 'Los Angeles Rams', 'LAR'),
		);
		const halfCredit = scoreTabGamePair(oneTeam, ramsChargers);
		expect(halfCredit).toBeGreaterThan(0);
		expect(halfCredit).toBeLessThan(tabSuggestionWeights.preCheckThreshold);
		expect(halfCredit).toBe(scoreTabGamePair(oneTeam, ramsSeahawks));

		const xfinity = makeTab(44, 'All Channels - Xfinity Stream',
			'https://www.xfinity.com/stream/live/Watch-NFL-Football---Pittsburgh-Steelers-at-Buffalo-Bills/5032472274863868105/NFLHD');
		const billsSteelers = makeGame(
			'401700013', 'nfl', 'football',
			team('2', 'Buffalo Bills', 'BUF'),
			team('23', 'Pittsburgh Steelers', 'PIT'),
		);
		expect(scoreTabGamePair(xfinity, billsSteelers)).toBeGreaterThanOrEqual(tabSuggestionWeights.preCheckThreshold);
		expect(scoreTabGamePair(xfinity, ramsChargers)).toBe(0);
	});
});
