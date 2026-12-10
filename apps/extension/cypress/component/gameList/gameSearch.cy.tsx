import { useRef, useState } from 'react';
import MainView from '../../../entrypoints/popup/components/mainView';
import type { Game, UserPreferences } from '@arenaswap/core/types';
import { createDefaultUserPreferences } from '@arenaswap/core/constants';
import { PopupSectionTitle } from '@arenaswap/ui/src/components/popupChrome';
import GameSearchTitle from '../../../entrypoints/popup/components/gameSearchTitle';
import UpcomingDayPager from '../../../entrypoints/popup/components/upcomingDayPager';

const prefs: UserPreferences = { ...createDefaultUserPreferences(), enabledLeagues: ['nba', 'nhl'], proTipsEnabled: false };

const dayAt = (offsetDays: number) => {
	const date = new Date();
	date.setDate(date.getDate() + offsetDays);
	date.setHours(23, 0, 0, 0);
	return date.toISOString();
};

const team = (id: string, name: string, abbreviation: string) => ({ id, name, abbreviation, score: 0 });

const pre = (id: string, away: ReturnType<typeof team>, home: ReturnType<typeof team>, offsetDays: number, extra: Partial<Game> = {}): Game => ({
	id,
	status: 'pre',
	league: 'nba',
	sportType: 'basketball',
	startTime: dayAt(offsetDays),
	period: 0,
	clockSeconds: 0,
	awayTeam: away,
	homeTeam: home,
	...extra,
});

const celtics = team('2', 'Boston Celtics', 'BOS');
const knicks = team('18', 'New York Knicks', 'NY');
const sixers = team('20', 'Philadelphia 76ers', 'PHI');
const lakers = team('13', 'Los Angeles Lakers', 'LAL');
const flyers = team('15', 'Philadelphia Flyers', 'PHI');
const bruins = team('1', 'Boston Bruins', 'BOS');

const slate: Game[] = [
	pre('bos-ny', celtics, knicks, 0, { broadcasts: ['TNT'] }),
	pre('phi-lal', sixers, lakers, 0, { venueName: 'Crypto.com Arena' }),
	pre('phi-bos-nhl', flyers, bruins, 0, { league: 'nhl', sportType: 'hockey' }),
	pre('lal-bos', lakers, celtics, 1),
	pre('ny-phi', knicks, sixers, 1),
];

const cards = () => cy.get('[data-testid^="game-card-"]');

const Harness = ({ games = slate, userPrefs = prefs }: { games?: Game[]; userPrefs?: UserPreferences }) => {
	const scrollOffsetRef = useRef(0);
	const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
	const [searchQuery, setSearchQuery] = useState<string | null>(null);
	const [view, setView] = useState<'main' | 'detail'>('main');
	if (view === 'detail') return <button type='button' data-testid='fake-back' onClick={() => setView('main')}>Back</button>;
	return (
		<>
			<button type='button' data-testid='fake-open-detail' onClick={() => setView('detail')}>Open</button>
			<MainView
				prefs={userPrefs}
				prefsLoaded
				isLoading={false}
				hasError={false}
				games={games}
				scores={[]}
				leagueLogos={{}}
				registry={[]}
				favoriteTeamIds={new Set()}
				gameBoosts={{}}
				openTabs={[]}
				onStandbyStream={false}
				onOpenGameDetail={() => {}}
				onOpenSetup={() => {}}
				suggestionCount={0}
				onReviewSuggestions={() => {}}
				onDismissSuggestions={() => {}}
				onStartWalkthrough={() => {}}
				onOpenGuide={() => {}}
				onRefresh={() => {}}
				showReviewPrompt={false}
				onToggleEnabled={() => {}}
				onDismissReviewPrompt={() => {}}
				onLeaveReview={() => {}}
				onToggleFavoriteTeam={() => {}}
				onRegistryChange={() => {}}
				formatTabLabel={() => 'Tab'}
				scrollOffsetRef={scrollOffsetRef}
				selectedDayKey={selectedDayKey}
				onSelectDay={setSelectedDayKey}
				searchQuery={searchQuery}
				onSearchQueryChange={setSearchQuery}
			/>
		</>
	);
};

const mount = (games?: Game[], userPrefs?: UserPreferences) => {
	cy.viewport(320, 600);
	cy.mount(<Harness games={games} userPrefs={userPrefs} />);
};

const openSearch = () => cy.get('[data-testid="game-search-open"]').click();

describe('Game search on Up Next', () => {
	it('opens from the title row with the field focused, in place of the title', () => {
		mount();
		cy.contains('.popup-section-title', 'Up Next').should('exist');
		openSearch();
		cy.get('[data-testid="game-search-input"]').should('be.focused');
		cy.contains('.popup-section-title', 'Up Next').should('not.be.visible');
		cy.get('[data-testid="upcoming-day-label"]').should('have.text', 'Today');
	});

	it('narrows the shown day to the games that match', () => {
		mount();
		cards().should('have.length', 3);
		openSearch();
		cy.get('[data-testid="game-search-input"]').type('celtics');
		cards().should('have.length', 1);
		cy.get('[data-testid="game-card-bos-ny"]').should('exist');
	});

	it('matches league, network and venue, and needs every word to land', () => {
		mount();
		openSearch();
		cy.get('[data-testid="game-search-input"]').type('nhl');
		cards().should('have.length', 1);
		cy.get('[data-testid="game-card-phi-bos-nhl"]').should('exist');

		cy.get('[data-testid="game-search-input"]').clear().type('tnt');
		cy.get('[data-testid="game-card-bos-ny"]').should('exist');
		cards().should('have.length', 1);

		cy.get('[data-testid="game-search-input"]').clear().type('crypto');
		cy.get('[data-testid="game-card-phi-lal"]').should('exist');
		cards().should('have.length', 1);

		cy.get('[data-testid="game-search-input"]').clear().type('philadelphia nba');
		cy.get('[data-testid="game-card-phi-lal"]').should('exist');
		cards().should('have.length', 1);
	});

	it('keeps the query when paging to another day', () => {
		mount();
		openSearch();
		cy.get('[data-testid="game-search-input"]').type('lakers');
		cy.get('[data-testid="game-card-phi-lal"]').should('exist');
		cy.get('[data-testid="upcoming-day-next"]').click();
		cy.get('[data-testid="upcoming-day-label"]').should('have.text', 'Tomorrow');
		cy.get('[data-testid="game-search-input"]').should('have.value', 'lakers');
		cards().should('have.length', 1);
		cy.get('[data-testid="game-card-lal-bos"]').should('exist');
	});

	it('says so when nothing on the day matches, and keeps the pager', () => {
		mount();
		openSearch();
		cy.get('[data-testid="game-search-input"]').type('zamboni');
		cards().should('have.length', 0);
		cy.get('[data-testid="game-search-empty"]').should('contain.text', 'zamboni');
		cy.get('[data-testid="upcoming-day-pager"]').should('exist');
	});

	it('wraps a long unbroken query inside the no-match line', () => {
		mount();
		openSearch();
		cy.get('[data-testid="game-search-input"]').type('q'.repeat(60));
		cy.get('[data-testid="game-search-empty"]').should(([message]: JQuery<HTMLElement>) => {
			expect(message.scrollWidth).to.be.at.most(message.clientWidth);
		});
		cy.get('.popup-container').should(([container]: JQuery<HTMLElement>) => {
			expect(container.scrollWidth).to.be.at.most(container.clientWidth);
		});
	});

	it('closes with the button, restoring the whole day and handing focus back', () => {
		mount();
		openSearch();
		cy.get('[data-testid="game-search-input"]').type('celtics');
		cy.get('[data-testid="game-search-close"]').click();
		cy.get('[data-testid="game-search"]').should('not.exist');
		cards().should('have.length', 3);
		cy.get('[data-testid="game-search-open"]').should('be.focused');
	});

	it('closes on Escape without letting the key through to the popup', () => {
		mount();
		openSearch();
		cy.get('[data-testid="game-search-input"]').type('celtics');
		cy.document().then(doc => {
			doc.addEventListener('keydown', event => {
				if (event.key === 'Escape') expect(event.defaultPrevented, 'Escape default prevented').to.equal(true);
			}, { once: true });
		});
		cy.get('[data-testid="game-search-input"]').type('{esc}');
		cy.get('[data-testid="game-search"]').should('not.exist');
		cards().should('have.length', 3);
	});

	it('holds the search across a trip into a game, without stealing focus on the way back', () => {
		mount();
		openSearch();
		cy.get('[data-testid="game-search-input"]').type('knicks');
		cy.get('[data-testid="fake-open-detail"]').click();
		cy.get('[data-testid="fake-back"]').click();
		cy.get('[data-testid="game-search-input"]').should('have.value', 'knicks').and('not.be.focused');
		cards().should('have.length', 1);
	});

	it('opens without moving the pager', () => {
		mount();
		cy.get('[data-testid="upcoming-day-pager"]').then(([pager]) => {
			const before = pager!.getBoundingClientRect().top;
			openSearch();
			cy.get('[data-testid="upcoming-day-pager"]').should(([after]) => {
				expect(after!.getBoundingClientRect().top).to.be.closeTo(before, 0.5);
			});
		});
	});

	it('fits the longest placeholder we ship inside the field', () => {
		mount();
		openSearch();
		cy.get('[data-testid="game-search"]').should(([field]) => {
			expect(field!.scrollWidth).to.be.at.most(field!.clientWidth);
		});
	});
});

const live = (id: string, away: ReturnType<typeof team>, home: ReturnType<typeof team>): Game => ({
	...pre(id, away, home, 0),
	status: 'in',
	period: 2,
	clockSeconds: 300,
});

const final = (id: string, away: ReturnType<typeof team>, home: ReturnType<typeof team>): Game => ({
	...pre(id, away, home, -1),
	status: 'post',
	period: 4,
	awayTeam: { ...away, score: 101 },
	homeTeam: { ...home, score: 99 },
});

const acrossSlate: Game[] = [
	live('live-lal-phi', lakers, sixers),
	pre('bos-ny', celtics, knicks, 0),
	pre('phi-bos-nhl', flyers, bruins, 0, { league: 'nhl', sportType: 'hockey' }),
	final('final-ny-bos', knicks, celtics),
];

const acrossPrefs: UserPreferences = { ...prefs, keepFinalGames: true };

const heading = (title: string) => cy.contains('.popup-section-title', title);

describe('Game search across sections', () => {
	it('offers the search on the top section', () => {
		mount(acrossSlate, acrossPrefs);
		cy.get('[data-testid="game-search-open"]').should('have.length', 1);
		cy.get('.game-search-title').should('contain.text', 'Live Games');
	});

	it('searches live, upcoming and final games at once under their own dividers', () => {
		mount(acrossSlate, acrossPrefs);
		cards().should('have.length', 4);
		openSearch();
		cy.get('[data-testid="game-search-input"]').type('celtics');
		heading('Live Games').should('not.exist');
		heading('Up Next').should('exist');
		heading('Final').should('exist');
		cy.get('[data-testid="game-card-bos-ny"]').should('exist');
		cy.get('[data-testid="game-card-final-ny-bos"]').should('exist');
		cards().should('have.length', 2);
	});

	it('moves the search to the first section that still has matches', () => {
		mount(acrossSlate, acrossPrefs);
		openSearch();
		cy.get('[data-testid="game-search-input"]').type('lakers');
		cy.get('.game-search-title').should('contain.text', 'Live Games');
		cy.get('[data-testid="game-search-input"]').clear();
		cy.get('[data-testid="game-search-input"]').type('celtics');
		cy.get('.game-search-title').should('contain.text', 'Up Next');
		cy.get('[data-testid="game-search-input"]').clear();
		cy.get('[data-testid="game-search-input"]').type('knicks');
		cy.get('.game-search-title').should('contain.text', 'Up Next');
		cy.get('[data-testid="game-search-input"]').clear();
		cy.get('.game-search-title').should('contain.text', 'Live Games');
	});

	it('keeps focus and every keystroke when typing moves the search to another section', () => {
		mount(acrossSlate, acrossPrefs);
		openSearch();
		cy.get('[data-testid="game-search-input"]').type('flyers');
		cy.get('.game-search-title').should('contain.text', 'Up Next');
		cy.get('[data-testid="game-search-input"]').should('have.value', 'flyers').and('be.focused');
		cards().should('have.length', 1);
	});

	it('puts the search back on the top section when it closes', () => {
		mount(acrossSlate, acrossPrefs);
		openSearch();
		cy.get('[data-testid="game-search-input"]').type('flyers');
		cy.get('[data-testid="game-search-close"]').click();
		cy.get('[data-testid="game-search"]').should('not.exist');
		cy.get('.game-search-title').should('contain.text', 'Live Games');
		cards().should('have.length', 4);
	});

	it('says so under the top section when no game matches anywhere', () => {
		mount(acrossSlate, { ...acrossPrefs, showUpcomingGames: false });
		openSearch();
		cy.get('[data-testid="game-search-input"]').type('zamboni');
		cards().should('have.length', 0);
		cy.get('[data-testid="game-search-empty"]').should('contain.text', 'zamboni').and('not.contain.text', 'this day');
		cy.get('.game-search-title').should('contain.text', 'Live Games');
	});
});

const dodgers = team('19', 'Los Angeles Dodgers', 'LAD');
const yankees = team('10', 'New York Yankees', 'NYY');
const ohioState = team('194', 'Ohio State Buckeyes', 'OSU');
const oregon = team('2483', 'Oregon Ducks', 'ORE');

const titleSlate: Game[] = [
	pre('world-series', dodgers, yankees, 0, { league: 'mlb', sportType: 'baseball', isPostseason: true, postseasonLabel: 'World Series - Game 6' }),
	pre('rose-bowl', oregon, ohioState, 0, { league: 'ncaaf', sportType: 'football', isPostseason: true, postseasonLabel: 'Rose Bowl Game' }),
	pre('east-semis', celtics, knicks, 0, { isPostseason: true, postseasonLabel: 'East Semifinals - Game 5' }),
	pre('regular', lakers, sixers, 0),
];

const titlePrefs: UserPreferences = { ...prefs, enabledLeagues: ['nba', 'mlb', 'ncaaf'] };

const search = (query: string) => cy.get('[data-testid="game-search-input"]').clear().type(query);

describe('Game search by the title in the card corner', () => {
	it('finds the title in the corner of the card', () => {
		mount(titleSlate, titlePrefs);
		cards().should('have.length', 4);
		openSearch();
		search('world series');
		cards().should('have.length', 1);
		cy.get('[data-testid="game-card-world-series"]').should('exist');

		search('bowl');
		cards().should('have.length', 1);
		cy.get('[data-testid="game-card-rose-bowl"]').should('exist');

		search('semifinals');
		cards().should('have.length', 1);
		cy.get('[data-testid="game-card-east-semis"]').should('exist');
	});

	it('finds every postseason game by "playoffs", even when its title names only the round', () => {
		mount(titleSlate, titlePrefs);
		openSearch();
		search('playoffs');
		cards().should('have.length', 3);
		cy.get('[data-testid="game-card-regular"]').should('not.exist');

		search('knicks playoffs');
		cards().should('have.length', 1);
		cy.get('[data-testid="game-card-east-semis"]').should('exist');
	});

	it('finds the translated preseason and doubleheader labels the card shows', () => {
		mount([
			pre('spring', dodgers, yankees, 0, { league: 'mlb', sportType: 'baseball', isPreseason: true }),
			pre('nightcap', yankees, dodgers, 0, { league: 'mlb', sportType: 'baseball', doubleheaderGame: 2 }),
			pre('regular', lakers, sixers, 0),
		], titlePrefs);
		openSearch();
		search('spring training');
		cards().should('have.length', 1);
		cy.get('[data-testid="game-card-spring"]').should('exist');

		search('game 2 of 2');
		cards().should('have.length', 1);
		cy.get('[data-testid="game-card-nightcap"]').should('exist');
	});
});

const fieldAnimation = (field: HTMLElement) => field.getAnimations()[0] as CSSAnimation | undefined;

describe('Up Next search motion', () => {
	it('grows out of the magnifier', () => {
		mount();
		cy.get('[data-testid="game-search-open"]').then(([magnifier]) => {
			const magnifierRight = magnifier!.getBoundingClientRect().right;
			openSearch();
			cy.get('[data-testid="game-search"]').should(([field]) => {
				const animation = fieldAnimation(field!);
				expect(animation?.animationName).to.equal('game-search-expand');
				animation!.pause();
				animation!.currentTime = 0;
				const box = field!.getBoundingClientRect();
				expect(box.width, 'starts magnifier-sized').to.be.closeTo(28.8, 0.5);
				expect(box.right, 'right edge on the title row end').to.be.at.least(magnifierRight - 0.5);
			});
			cy.get('[data-testid="game-search"]').then(([field]) => fieldAnimation(field!)!.finish());
			cy.get('[data-testid="game-search"]').should(([field]) => {
				expect(field!.getBoundingClientRect().width).to.be.greaterThan(250);
			});
		});
	});

	it('paints an opaque surface over the title it covers', () => {
		mount();
		openSearch();
		cy.get('[data-testid="game-search"]').should(([field]) => {
			const alpha = getComputedStyle(field!).backgroundColor.match(/[\d.]+/g)?.[3];
			expect(alpha === undefined || Number(alpha) === 1, `opaque background, got ${getComputedStyle(field!).backgroundColor}`).to.equal(true);
		});
	});

	it('does not replay the entrance when it comes back already open', () => {
		mount();
		openSearch();
		cy.get('[data-testid="game-search-input"]').type('knicks');
		cy.get('[data-testid="fake-open-detail"]').click();
		cy.get('[data-testid="fake-back"]').click();
		cy.get('[data-testid="game-search"]').should(([field]) => {
			expect(field!.getAnimations()).to.have.length(0);
		});
	});

	it('folds back into the magnifier before the day comes back', () => {
		mount();
		openSearch();
		cy.get('[data-testid="game-search-input"]').type('celtics');
		cy.get('[data-testid="game-search"]').should(([field]) => expect(field!.getAnimations()).to.have.length(0));
		cy.get('[data-testid="game-search-close"]').click();
		cy.get('[data-testid="game-search"]').should(([field]) => {
			const animation = fieldAnimation(field!);
			expect(animation?.animationName).to.equal('game-search-collapse');
			animation!.pause();
		});
		cy.contains('.popup-section-title', 'Up Next').should('be.visible');
		cards().should('have.length', 1);
		cy.get('[data-testid="game-search"]').then(([field]) => fieldAnimation(field!)!.finish());
		cy.get('[data-testid="game-search"]').should('not.exist');
		cards().should('have.length', 3);
	});

	it('lays out the closed row exactly where the bare title sat', () => {
		cy.viewport(320, 600);
		const pager = <UpcomingDayPager dayLabel='Today' index={0} total={2} onSelect={() => {}} />;
		cy.mount(
			<div className='popup-container d-flex flex-row gap-0'>
				<div className='w-50' data-testid='bare'><div className='mt-3'><PopupSectionTitle first>Up Next</PopupSectionTitle>{pager}</div></div>
				<div className='w-50' data-testid='row'><div className='mt-3'><GameSearchTitle title='Up Next' focusHandoffRef={{ current: false }} query={null} onQueryChange={() => {}} first />{pager}</div></div>
			</div>,
		);
		cy.get('[data-testid="bare"] [data-testid="upcoming-day-pager"]').then(([bare]) => {
			cy.get('[data-testid="row"] [data-testid="upcoming-day-pager"]').should(([row]) => {
				expect(row!.getBoundingClientRect().top).to.be.closeTo(bare!.getBoundingClientRect().top, 0.1);
			});
		});
	});
});
