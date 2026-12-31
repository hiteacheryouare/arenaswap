import type { Game, LeagueId } from '@arenaswap/core/types';
import GuideGrid from '../../../entrypoints/guide/guideGrid';
import { buildBar, buildHeatCurve, type guideBar } from '../../../entrypoints/guide/guideHeat';
import { gutterPx } from '../../../entrypoints/guide/guideLayout';
import { makeGame } from '../../support/fixtures';

const fontFace = ($el: JQuery<HTMLElement>) => getComputedStyle($el[0]!).fontFamily.split(',')[0]!.replace(/["']/g, '');

const now = new Date('2026-09-13T20:00:00Z').getTime();

const bar = (id: string, league: LeagueId, startTime: string, overrides: Partial<Game> = {}, isFavorite = false): guideBar => {
	const game = makeGame(id, {
		league,
		sportType: league === 'nfl' ? 'football' : 'basketball',
		status: 'pre',
		startTime,
		homeTeam: { id: `${id}-h`, name: 'Home', abbreviation: 'HOM', score: 0, color: '#002244' },
		awayTeam: { id: `${id}-a`, name: 'Away', abbreviation: 'AWY', score: 0, color: '#0B162A' },
		...overrides,
	});
	const built = buildBar(game, isFavorite, now);
	if (!built) throw new Error('expected a bar');
	return built;
};

const lightness = (element: HTMLElement): number => {
	const [r, g, b] = getComputedStyle(element).backgroundColor.match(/\d+/g)!.slice(0, 3).map(Number);
	return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

const nflSunday = (): guideBar[] => [
	...Array.from({ length: 6 }, (_, i) => bar(`early-${i}`, 'nfl', '2026-09-13T17:00:00Z')),
	...Array.from({ length: 3 }, (_, i) => bar(`late-${i}`, 'nfl', '2026-09-13T20:25:00Z')),
	bar('nba-1', 'nba', '2026-09-14T00:00:00Z'),
];

const mountGrid = (bars: guideBar[], showBand = true, width = 1280, nowValue: number | null = now, selectedGameId?: string) => {
	cy.viewport(width, 800);
	const { band } = buildHeatCurve(bars, { weightFavorites: true, favoriteBonusPoints: 10 });
	cy.mount(
		<div className='guide-page'>
			<div className='guide-scroller'>
				<GuideGrid bars={bars} band={showBand ? band : null} leagueLogos={{}} now={nowValue} selectedGameId={selectedGameId} onOpen={() => {}} />
			</div>
		</div>,
	);
};

const mountPage = (bars: guideBar[], width: number, height: number) => {
	cy.viewport(width, height);
	cy.mount(
		<div className='guide-page'>
			<header className='guide-header' />
			<div className='guide-main'>
				<div className='guide-scroller'>
					<GuideGrid bars={bars} band={null} leagueLogos={{}} now={null} onOpen={() => {}} />
				</div>
			</div>
		</div>,
	);
};

describe('the guide grid', () => {
	it('reads each kind of game off its bar', () => {
		mountGrid(nflSunday());
		cy.get('.guide-bar').should('have.length', 10);
		cy.get('.guide-league').should('have.length', 2);
		cy.get('.guide-league-label').then(($labels: JQuery<HTMLElement>) => {
			expect([...$labels].map(l => l.textContent)).to.deep.equal(['NBA', 'NFL']);
		});
		cy.get('.guide-bar-shape').each(($bar: JQuery<HTMLElement>) => {
			expect($bar[0]!.getBoundingClientRect().width).to.be.greaterThan(200);
		});
		cy.get('.guide-bar').first().find('.guide-crest-disc').should('have.length', 2);
		cy.get('.guide-bar').first().find('.guide-crest-disc.is-bare').should('have.length', 2);
		cy.get('.guide-league-disc').should('have.length', 2);
		cy.get('.guide-league-disc').first().then(([disc]: JQuery<HTMLElement>) => {
			const backing = getComputedStyle(disc).backgroundColor;
			expect(backing).to.not.equal('rgba(0, 0, 0, 0)');
			const [r, g, b] = backing.match(/\d+/g)!.slice(0, 3).map(Number);
			expect((0.2126 * r! + 0.7152 * g! + 0.0722 * b!) / 255, 'the disc is a light plate').to.be.greaterThan(0.5);
		});
		cy.get('.guide-row').first().then(([row]: JQuery<HTMLElement>) => {
			expect(parseFloat(getComputedStyle(row).borderBottomWidth)).to.be.greaterThan(0);
			const [r, g, b] = getComputedStyle(row).borderBottomColor.match(/\d+/g)!.slice(0, 3).map(Number);
			const rule = 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
			expect(rule, 'the hairline reads against the page').to.be.greaterThan(26);
		});

		mountGrid([
			bar('later', 'nfl', '2026-09-14T00:20:00Z', { broadcasts: ['NBC', 'Peacock'] }),
			bar('live', 'nfl', '2026-09-13T19:00:00Z', {
				status: 'in', period: 2, clockSeconds: 312,
				awayTeam: { id: 'a', name: 'Away', abbreviation: 'KC', score: 14 },
				homeTeam: { id: 'h', name: 'Home', abbreviation: 'LAC', score: 13 },
			}),
			bar('done', 'nfl', '2026-09-13T13:00:00Z', {
				status: 'post', finalPeriodSuffix: 'OT',
				awayTeam: { id: 'a', name: 'Away', abbreviation: 'BUF', score: 31 },
				homeTeam: { id: 'h', name: 'Home', abbreviation: 'MIA', score: 10 },
			}),
			bar('draw', 'nfl', '2026-09-13T13:00:00Z', {
				status: 'post',
				awayTeam: { id: 'a', name: 'Away', abbreviation: 'ARS', score: 2 },
				homeTeam: { id: 'h', name: 'Home', abbreviation: 'LIV', score: 2 },
			}),
			bar('plain', 'nfl', '2026-09-13T17:00:00Z'),
			bar('mine', 'nfl', '2026-09-13T17:00:00Z', {}, true),
			bar('hoops', 'nba', '2026-09-14T00:00:00Z'),
		]);
		cy.get('.guide-bar').should('have.length', 7).each(($bar: JQuery<HTMLElement>) => {
			cy.wrap($bar).find('.guide-crest-disc').should('have.length', 2);
			cy.wrap($bar).find('.guide-bar-team').should('have.length', 2);
			expect($bar.find('.guide-bar-shape')[0]!.getBoundingClientRect().width).to.be.greaterThan(200);
		});
		cy.get('.guide-league-label').should('have.length', 2);

		cy.get("[data-game-id='live'] .guide-bar-shape").then(([live]: JQuery<HTMLElement>) => {
			cy.get("[data-game-id='later'] .guide-bar-shape").then(([scheduled]: JQuery<HTMLElement>) => {
				expect(lightness(live!), 'the live bar').to.be.greaterThan(lightness(scheduled!));
				expect(getComputedStyle(live!).borderColor).to.not.equal(getComputedStyle(scheduled!).borderColor);
			});
			cy.get("[data-game-id='done'] .guide-bar-shape").then(([final]: JQuery<HTMLElement>) => {
				expect(lightness(final!)).to.be.lessThan(lightness(live!));
			});
		});
		cy.get('.guide-bar-live').should('have.length', 1);

		cy.get("[data-game-id='plain'] .guide-bar-shape").then(([plain]: JQuery<HTMLElement>) => {
			cy.get("[data-game-id='mine'] .guide-bar-shape").then(([mine]: JQuery<HTMLElement>) => {
				expect(getComputedStyle(mine!).backgroundColor).to.equal(getComputedStyle(plain!).backgroundColor);
			});
		});
		cy.get('.guide-bar-star').should('have.length', 1);

		cy.get("[data-game-id='done'] .guide-crest-disc").each(($crest: JQuery<HTMLElement>) => {
			let element: HTMLElement | null = $crest[0]!;
			while (element) {
				expect(parseFloat(getComputedStyle(element).opacity)).to.equal(1);
				element = element.parentElement;
			}
		});

		cy.get("[data-game-id='live'] .guide-bar-score").then(($scores: JQuery<HTMLElement>) => {
			expect([...$scores].map(score => score.textContent)).to.deep.equal(['14', '13']);
		});
		cy.get("[data-game-id='live'] .guide-bar-status").should('have.text', 'Q2 • 5:12').and($el => expect(fontFace($el), 'the period').to.not.equal('Lekton'));
		cy.get("[data-game-id='live'] .guide-bar-at").should('not.exist');
		cy.get("[data-game-id='live'] .guide-bar-status .game-status-clock").should('have.text', '5:12').and($el => expect(fontFace($el), 'the clock').to.equal('Lekton'));

		cy.get("[data-game-id='done'] .guide-bar-status").should('have.text', 'Final/OT');
		cy.get("[data-game-id='done'] .guide-bar-side.is-loser").should('have.length', 1).and('contain.text', 'MIA');
		cy.get("[data-game-id='done']").contains('.guide-bar-side', 'BUF').find('.guide-bar-score').then(([winner]: JQuery<HTMLElement>) => {
			cy.get("[data-game-id='done']").contains('.guide-bar-side', 'MIA').find('.guide-bar-score').then(([loser]: JQuery<HTMLElement>) => {
				expect(getComputedStyle(loser!).color).to.not.equal(getComputedStyle(winner!).color);
			});
		});
		cy.get("[data-game-id='draw'] .guide-bar-side.is-loser").should('not.exist');

		cy.get("[data-game-id='later'] .guide-bar-score").should('not.exist');
		cy.get("[data-game-id='later'] .guide-bar-time").should('exist');
		cy.get("[data-game-id='later'] .guide-bar-at").should('exist');
		cy.get("[data-game-id='later'] .guide-bar-network").should('have.text', 'NBC');

		mountGrid([]);
		cy.get('.guide-canvas').should('not.exist');

		mountGrid([bar('a', 'nfl', '2026-09-13T17:00:00Z'), bar('b', 'nfl', '2026-09-13T17:00:00Z')], false, 1280, null, 'b');
		cy.get("[data-selected='true']").should('have.length', 1).and('have.attr', 'data-game-id', 'b');
	});

	it('shows the first network\'s logo on a scheduled bar, sized to the bar, and its name when the logo will not load', () => {
		const svgLogo = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="80"><rect width="300" height="80" fill="#fff"/></svg>')}`;
		mountGrid([bar('net', 'nfl', '2026-09-14T00:20:00Z', { broadcasts: ['NBC', 'Peacock'], broadcastLogos: { NBC: { darkLogo: svgLogo } } })]);
		cy.get("[data-game-id='net'] .guide-bar-network img.network-logo")
			.should('have.attr', 'alt', 'NBC')
			.and('have.attr', 'src', svgLogo)
			.and($logo => {
				const logo = $logo[0]!.getBoundingClientRect();
				const content = $logo[0]!.closest('.guide-bar-content')!.getBoundingClientRect();
				expect(logo.height, 'logo height').to.be.greaterThan(6);
				expect(logo.height, 'fits inside the bar').to.be.at.most(content.height);
			});

		mountGrid([bar('net', 'nfl', '2026-09-14T00:20:00Z', { broadcasts: ['NBC'], broadcastLogos: { NBC: { darkLogo: 'data:image/png;base64,AAAA' } } })]);
		cy.get("[data-game-id='net'] .guide-bar-network").should('have.text', 'NBC').find('img').should('not.exist');
	});

	it('draws each edge in the team colour, visitor on the left and host on the left for soccer', () => {
		const orange = { id: 'a-a', name: 'Away', abbreviation: 'AWY', score: 0, color: '#FB4F14' };
		mountGrid([bar('a', 'nfl', '2026-09-13T17:00:00Z', { awayTeam: orange })]);
		cy.get('.guide-bar-shape').first().then(([element]: JQuery<HTMLElement>) => {
			expect(getComputedStyle(element, '::before').backgroundColor).to.equal('rgb(251, 79, 20)');
			expect(getComputedStyle(element, '::after').backgroundColor).to.equal('rgb(0, 34, 68)');
		});

		mountGrid([bar('a', 'epl', '2026-09-13T17:00:00Z', { sportType: 'soccer', awayTeam: orange })]);
		cy.get('.guide-bar-shape').first().then(([element]: JQuery<HTMLElement>) => {
			expect(getComputedStyle(element, '::before').backgroundColor).to.equal('rgb(0, 34, 68)');
		});
		cy.get('.guide-bar-team').first().should('have.text', 'HOM');
	});

	it('puts the now line where now is and lands every hour label on its own gridline', () => {
		mountGrid([
			bar('started', 'nfl', '2026-09-13T17:00:00Z'),
			bar('later', 'nfl', '2026-09-13T23:00:00Z'),
		]);
		cy.get('.guide-now').then(([line]: JQuery<HTMLElement>) => {
			const x = line!.getBoundingClientRect().left;
			cy.get('.guide-bar').then(([started, later]: JQuery<HTMLElement>) => {
				expect(started!.getBoundingClientRect().left).to.be.lessThan(x);
				expect(later!.getBoundingClientRect().left).to.be.greaterThan(x);
			});
		});

		mountGrid(nflSunday());
		cy.get('.guide-ruler-mark').first().find('.guide-ruler-label').then(([label]: JQuery<HTMLElement>) => {
			const track = label.closest('.guide-ruler-track')!.getBoundingClientRect();
			expect(label.getBoundingClientRect().left).to.be.at.least(track.left - 1);
		});
		cy.get('.guide-gridline').then(($lines: JQuery<HTMLElement>) => {
			const lines = [...$lines].map(line => line.getBoundingClientRect().left);
			cy.get('.guide-ruler-mark').then(($marks: JQuery<HTMLElement>) => {
				expect($marks.length).to.equal(lines.length);
				[...$marks].forEach((mark, index) => {
					expect(mark.getBoundingClientRect().left, `hour ${index}`).to.be.closeTo(lines[index]!, 1);
				});
			});
		});

		mountGrid([bar('a', 'nfl', '2026-09-13T17:00:00Z')], true, 1280, null);
		cy.get('.guide-now').should('not.exist');
		mountGrid([bar('a', 'nfl', '2026-09-13T17:00:00Z')]);
		cy.get('.guide-now').should('exist');
	});

	it('keeps the league name and the matchup pinned beside the league column while scrolled', () => {
		mountGrid(nflSunday(), true, 500);
		cy.get('.guide-scroller').scrollTo(600, 0);
		cy.get('.guide-league').first().then(([gutter]: JQuery<HTMLElement>) => {
			const scroller = gutter.closest('.guide-scroller')!.getBoundingClientRect();
			expect(gutter.getBoundingClientRect().left).to.be.closeTo(scroller.left, 1);
			expect(gutter.getBoundingClientRect().width).to.equal(gutterPx);
		});

		mountGrid([bar('early', 'nfl', '2026-09-13T17:00:00Z')], true, 400);
		cy.get('.guide-scroller').scrollTo(340, 0);
		cy.get('.guide-bar').first().then(([element]: JQuery<HTMLElement>) => {
			const barBox = element.querySelector('.guide-bar-shape')!.getBoundingClientRect();
			const content = element.querySelector('.guide-bar-content')!.getBoundingClientRect();
			const scroller = element.closest('.guide-scroller')!.getBoundingClientRect();
			expect(barBox.left).to.be.lessThan(scroller.left);
			expect(content.left).to.be.at.least(scroller.left + gutterPx - 1);
			expect(content.right).to.be.at.most(barBox.right + 1);
		});

		mountGrid([bar('early', 'nfl', '2026-09-13T17:00:00Z'), bar('late', 'nfl', '2026-09-14T02:00:00Z')], true, 600);
		cy.get("[data-game-id='early']").should('not.have.attr', 'data-cut');
		cy.get('.guide-scroller').scrollTo('right');
		cy.get("[data-game-id='early']").should('have.attr', 'data-cut');
		cy.get("[data-game-id='early'] .guide-bar-shape").should('have.css', 'opacity', '0');
		cy.get("[data-game-id='early'] .guide-bar-content").should('be.visible');
		cy.get("[data-game-id='early']").then(([element]: JQuery<HTMLElement>) => {
			const shape = element.querySelector('.guide-bar-shape')!.getBoundingClientRect();
			const content = element.querySelector('.guide-bar-content')!.getBoundingClientRect();
			const scroller = element.closest('.guide-scroller')!.getBoundingClientRect();
			expect(shape.right, 'the bar itself is gone').to.be.lessThan(scroller.left + gutterPx);
			expect(content.left).to.be.closeTo(scroller.left + gutterPx, 1);
			expect(content.width).to.be.greaterThan(100);
		});
	});

	it('keeps the background on a bar too short for its network name and truncates the name', () => {
		mountGrid([bar('long', 'nba', '2026-09-14T00:00:00Z', { broadcasts: ['NBA League Pass International Extra'] })]);
		cy.get('.guide-bar').should('not.have.attr', 'data-cut');
		cy.get('.guide-bar-shape').should('have.css', 'opacity', '1');
		cy.get('.guide-bar').then(([element]: JQuery<HTMLElement>) => {
			const shape = element!.querySelector('.guide-bar-shape')!.getBoundingClientRect();
			const content = element!.querySelector('.guide-bar-content')!.getBoundingClientRect();
			expect(content.right).to.be.at.most(shape.right + 0.5);
		});
		cy.get('.guide-bar-network-name').should(([network]: JQuery<HTMLElement>) => {
			expect(network!.scrollWidth).to.be.greaterThan(network!.clientWidth);
			expect(getComputedStyle(network!).textOverflow).to.equal('ellipsis');
		});
	});

	it('drops the team logos, not the clock or the background, on a bar with no room for them', () => {
		const team = (side: string, score: number) => ({ id: side, name: side, abbreviation: 'STONE', score, color: '#002244' });
		mountGrid([bar('tight', 'nba', '2026-09-13T18:00:00Z', { status: 'in', period: 4, clockSeconds: 0, homeTeam: team('h', 144), awayTeam: team('a', 106) }, true)]);
		cy.get('.guide-bar').should('have.attr', 'data-tight');
		cy.get('.guide-bar').should('not.have.attr', 'data-cut');
		cy.get('.guide-crest-disc').should('not.be.visible');
		cy.get('.guide-bar-shape').should('have.css', 'opacity', '1');
		cy.get('.guide-bar').then(([element]: JQuery<HTMLElement>) => {
			const shape = element!.querySelector('.guide-bar-shape')!.getBoundingClientRect();
			const content = element!.querySelector('.guide-bar-content')!.getBoundingClientRect();
			expect(content.right).to.be.at.most(shape.right + 0.5);
		});
	});

	it('draws the keyboard focus ring on the text of a bar that is cut down to text', () => {
		mountGrid([bar('early', 'nfl', '2026-09-13T17:00:00Z'), bar('late', 'nfl', '2026-09-14T02:00:00Z')], true, 600);
		cy.get('.guide-scroller').scrollTo('right');
		cy.get("[data-game-id='early']").should('have.attr', 'data-cut');
		cy.get("[data-game-id='early']").focus();
		cy.get("[data-game-id='early']").should($element => expect($element[0]!.matches(':focus-visible')).to.equal(true));
		cy.get("[data-game-id='early'] .guide-bar-content").should('have.css', 'outline-style', 'solid').and('have.css', 'outline-width', '2px');
	});

	it('shows no hour label that is only partly on screen and draws the now line under the league column', () => {
		mountGrid(nflSunday(), true, 700);
		cy.get('.guide-scroller').scrollTo(190, 0);
		cy.get('.guide-ruler-label[data-clipped]').should('have.length.at.least', 1);
		cy.get('.guide-scroller').should(([scroller]: JQuery<HTMLElement>) => {
			const view = scroller!.getBoundingClientRect();
			for (const label of scroller!.querySelectorAll<HTMLElement>('.guide-ruler-label:not([data-clipped])')) {
				const box = label.getBoundingClientRect();
				expect(box.left).to.be.at.least(view.left + gutterPx - 0.5);
				expect(box.right).to.be.at.most(view.right + 0.5);
			}
		});

		cy.then(() => {
			mountGrid([bar('early', 'nfl', '2026-09-13T17:00:00Z'), bar('late', 'nba', '2026-09-14T02:00:00Z')], true, 600);
		});
		cy.get('.guide-now').then(([line]: JQuery<HTMLElement>) => {
			const scroller = line!.closest('.guide-scroller') as HTMLElement;
			const canvas = line!.closest('.guide-canvas')!;
			const canvasX = line!.getBoundingClientRect().left - canvas.getBoundingClientRect().left;
			scroller.scrollLeft = canvasX - gutterPx / 2;
			// Quirk: elementFromPoint skips anything the pointer passes through, which the overlay is built to be.
			line!.parentElement!.style.pointerEvents = 'auto';
			line!.style.pointerEvents = 'auto';
			const box = line!.getBoundingClientRect();
			const view = scroller.getBoundingClientRect();
			expect(box.left - view.left, 'the line is under the gutter').to.be.closeTo(gutterPx / 2, 2);
			const hit = document.elementFromPoint(box.left + 1, box.top + 40);
			expect(hit, 'something is drawn there').to.not.equal(null);
			expect(hit!.closest('.guide-league'), 'the league column is on top').to.not.equal(null);
			const group = document.querySelectorAll('.guide-group')[1]!;
			const league = group.querySelector('.guide-league')!;
			expect(league.getBoundingClientRect().top, 'the rule is inside the gutter cell').to.be.closeTo(group.getBoundingClientRect().top, 0.01);
			expect(getComputedStyle(league).borderTopWidth).to.equal('1px');
		});
	});

	it('scrolls inside the tab both ways once a day outgrows it, with the ruler and leagues pinned', () => {
		const busy = Array.from({ length: 30 }, (_, i) => bar(`busy-${i}`, i % 2 ? 'nba' : 'nfl', new Date(Date.parse('2026-09-13T16:00:00Z') + i * 20 * 60_000).toISOString()));
		mountPage(busy, 1000, 600);
		cy.get('.guide-scroller').should(([scroller]) => {
			const root = document.documentElement;
			expect(root.scrollHeight, 'the tab itself does not scroll').to.be.at.most(root.clientHeight);
			expect(scroller!.scrollHeight).to.be.greaterThan(scroller!.clientHeight);
			expect(scroller!.scrollWidth).to.be.greaterThan(scroller!.clientWidth);
			expect(scroller!.getBoundingClientRect().bottom).to.be.at.most(600 + 0.5);
		});
		cy.get('.guide-scroller').scrollTo(300, 250);
		cy.get('.guide-scroller').should(([scroller]) => {
			const top = scroller!.getBoundingClientRect().top;
			const left = scroller!.getBoundingClientRect().left;
			const ruler = scroller!.querySelector('.guide-ruler')!.getBoundingClientRect();
			expect(ruler.top, 'the hour ruler stays on top').to.be.closeTo(top, 0.5);
			expect(ruler.height, 'the rows do not squash the ruler').to.be.closeTo(40, 0.5);
			expect(document.elementFromPoint(left + 400, ruler.top + ruler.height / 2)!.closest('.guide-ruler'), 'no bar paints over the ruler').to.not.equal(null);
			expect(scroller!.querySelector('.guide-league')!.getBoundingClientRect().left, 'league names stay on the left').to.be.closeTo(left, 0.5);
		});
	});
});
