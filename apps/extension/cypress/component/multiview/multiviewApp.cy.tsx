import type { Game, MultiviewFrameStatusMessage, MultiviewLineup } from '@arenaswap/core/types';
import en from '../../../locales/en.json';
import App from '../../../entrypoints/multiview/app';
import { makeGame } from '../../support/fixtures';
import '../../../assets/multiview.scss';

const multiviewTabId = 50;

const emulateReducedMotion = (on: boolean) => Cypress.automation('remote:debugger:protocol', {
	command: 'Emulation.setEmulatedMedia',
	params: { features: on ? [{ name: 'prefers-reduced-motion', value: 'reduce' }] : [] },
});

const team = (id: string, abbreviation: string, color: string) => ({ id, name: abbreviation, abbreviation, score: 0, color });

const games: Game[] = [
	makeGame('g1', { league: 'nfl', sportType: 'football', awayTeam: team('mia', 'MIA', '#008E97'), homeTeam: team('bal', 'BAL', '#241773') }),
	makeGame('g2', { league: 'nfl', sportType: 'football', awayTeam: team('nyj', 'NYJ', '#125740'), homeTeam: team('cle', 'CLE', '#FF3C00') }),
	makeGame('g3', { league: 'nhl', sportType: 'hockey', awayTeam: team('bos', 'BOS', '#FFB81C'), homeTeam: team('tor', 'TOR', '#00205B') }),
	makeGame('g4', { league: 'nba', sportType: 'basketball', awayTeam: team('lal', 'LAL', '#552583'), homeTeam: team('gsw', 'GSW', '#1D428A') }),
	makeGame('g5', { league: 'nba', sportType: 'basketball', awayTeam: team('bos', 'BOS', '#007A33'), homeTeam: team('mia', 'MIA', '#98002E') }),
	makeGame('g6', { league: 'nhl', sportType: 'hockey', awayTeam: team('edm', 'EDM', '#041E42'), homeTeam: team('cgy', 'CGY', '#C8102E') }),
	makeGame('g7', { league: 'nfl', sportType: 'football', awayTeam: team('gb', 'GB', '#203731'), homeTeam: team('chi', 'CHI', '#0B162A') }),
];

const streamPage = (label: string, color: string) => `data:text/html,${encodeURIComponent(
	`<body style="margin:0;display:grid;place-items:center;height:100vh;background:${color};color:#fff;font:600 32px system-ui">${label}</body>`,
)}`;

const lineupOf = (count: number, featuredGameId = 'g1', solo = false): MultiviewLineup => ({
	boxes: games.slice(0, count).map((game, index) => ({ gameId: game.id, url: streamPage(game.awayTeam.abbreviation, ['#1b2a41', '#3a1f2b', '#1f3a2b', '#2b2b3a', '#3a2b1f', '#1f2b3a', '#2b3a1f'][index]) })),
	featuredGameId,
	solo,
	games: games.slice(0, count),
});

const lineupOnSites = (urls: string[]): MultiviewLineup => {
	for (const hostname of new Set(urls.map(url => new URL(url).hostname))) {
		cy.intercept({ hostname }, { headers: { 'content-type': 'text/html' }, body: '<body style="margin:0;background:#1b2a41"></body>' });
	}
	return {
		boxes: urls.map((url, index) => ({ gameId: games[index].id, url })),
		featuredGameId: 'g1',
		solo: false,
		games: games.slice(0, urls.length),
	};
};

interface multiviewHandle {
	report: (gameId: string, frameId: number, time: number, playing?: boolean, paused?: boolean, duration?: number | null) => Promise<unknown>;
	land: (gameId: string, frameId: number, href: string) => Promise<unknown>;
	update: (lineup: MultiviewLineup) => void;
	sent: { type: string;[key: string]: unknown }[];
	mutes: { frameId: number; muted: boolean }[];
}

const mountMultiview = (lineup: MultiviewLineup | null) => {
	cy.viewport(1280, 720);
	const listeners: ((message: unknown, sender: unknown) => unknown)[] = [];
	const sent: multiviewHandle['sent'] = [];
	const mutes: multiviewHandle['mutes'] = [];

	(window as unknown as Record<string, unknown>).browser = {
		runtime: {
			sendMessage: (message: { type: string }) => {
				sent.push(message);
				return Promise.resolve(message.type === 'GET_MULTIVIEW' ? lineup : undefined);
			},
			onMessage: {
				addListener: (listener: (message: unknown, sender: unknown) => unknown) => { listeners.push(listener); },
				removeListener: (listener: (message: unknown, sender: unknown) => unknown) => {
					listeners.splice(listeners.indexOf(listener), 1);
				},
			},
		},
		tabs: {
			getCurrent: () => Promise.resolve({ id: multiviewTabId }),
			sendMessage: (_tabId: number, message: { muted: boolean }, { frameId }: { frameId: number }) => {
				mutes.push({ frameId, muted: message.muted });
				return Promise.resolve();
			},
			remove: () => Promise.resolve(),
		},
		webNavigation: { getFrame: () => Promise.resolve(null) },
		i18n: { getUILanguage: () => 'en-US' },
	};

	document.documentElement.style.margin = '0';
	document.body.style.margin = '0';
	cy.mount(<App />);
	if (lineup) cy.get('.multiview-box').should('have.length', lineup.boxes.length);

	const report = (status: Omit<MultiviewFrameStatusMessage, 'type' | 'firstLevel'>, frameId: number) => Promise.all(listeners.map(listener => listener(
		{ type: 'MULTIVIEW_FRAME_STATUS', firstLevel: true, ...status },
		{ tab: { id: multiviewTabId }, frameId },
	))).then(replies => replies.find(reply => reply !== undefined));

	return cy.wrap<multiviewHandle>({
		report: (gameId, frameId, time, playing = true, paused = !playing, duration = null) => report({ name: gameId, href: '', playing, paused, time, duration }, frameId),
		land: (gameId, frameId, href) => report({ name: gameId, href, playing: false, paused: true, time: 0, duration: null }, frameId),
		update: next => listeners.forEach(listener => listener({ type: 'MULTIVIEW_UPDATED', tabId: multiviewTabId, ...next }, {})),
		sent,
		mutes,
	}, { log: false }).as('multiview');
};

const play = (gameId: string, frameId: number) => cy.get<multiviewHandle>('@multiview').then(async handle => {
	await handle.report(gameId, frameId, 1);
	await handle.report(gameId, frameId, 2);
});

const shownBoxes = () => cy.get('.multiview-box');

const overlaps = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const watermarkOffPictures = () => cy.get('.multiview-watermark').should(([watermark]) => {
	if (getComputedStyle(watermark).visibility !== 'visible') return;
	const boxes = [...document.querySelectorAll('.multiview-box:not(.multiview-box-hidden)')].map(box => box.getBoundingClientRect());
	const spot = watermark.getBoundingClientRect();
	expect(boxes.filter(box => overlaps(spot, box)), 'boxes under the watermark').to.have.length(0);
	expect(spot.right).to.be.at.most(window.innerWidth);
	expect(spot.bottom).to.be.at.most(window.innerHeight);
});

const offAir = (gameId: string) => cy.get(`[data-game-id="${gameId}"]`).should('have.attr', 'data-on-air', 'false')
	.find('.multiview-off-air').should('not.have.class', 'multiview-off-air-gone');
const onAir = (gameId: string) => cy.get(`[data-game-id="${gameId}"]`).should('have.attr', 'data-on-air', 'true')
	.find('.multiview-off-air').should('have.class', 'multiview-off-air-gone');

const reportEverySecond = (gameId: string, frameId: number, seconds: number, report: { from: number; advancing: boolean; playing?: boolean; paused?: boolean }) => {
	for (let second = 1; second <= seconds; second++) {
		cy.tick(1000);
		cy.get<multiviewHandle>('@multiview').then(handle => handle.report(gameId, frameId, report.advancing ? report.from + second : report.from, report.playing ?? true, report.paused ?? false));
	}
};

const heard = (gameId: string) => {
	cy.get('.multiview-box-audible iframe').should('have.length', 1).and('have.attr', 'name', gameId);
	cy.get('[aria-label="Sound on"]').should('have.length', 1);
	cy.get('.multiview-box-audible [aria-label="Sound on"]').should('have.length', 1);
};

const twoFrames = (win: Window) => new Cypress.Promise<void>(resolve => {
	win.requestAnimationFrame(() => win.requestAnimationFrame(() => resolve()));
});

describe('Multiview page', () => {
	afterEach(() => {
		cy.wrap(emulateReducedMotion(false));
		cy.document({ log: false }).then(doc => {
			delete (doc as { visibilityState?: unknown }).visibilityState;
		});
	});

	it('titles its tab with the translated Multiview name', () => {
		mountMultiview(lineupOf(2));
		cy.document().its('title').should('equal', `${en.setup.groupMultiview} · ArenaSwap`);
	});

	it('puts every box in its place at once, each behind its off-air card until its stream plays', () => {
		mountMultiview(lineupOf(3));
		['g1', 'g2', 'g3'].forEach(offAir);
		cy.get('[data-game-id="g1"]').should('have.css', 'grid-column-start', '1');
		cy.get('[data-game-id="g1"] .multiview-off-air-crest').should('have.length', 2);
		cy.get<multiviewHandle>('@multiview').then(handle => handle.report('g1', 11, 5, true).then(() => handle.report('g1', 11, 5, true)));
		offAir('g1');
		play('g2', 12);
		onAir('g2');
		offAir('g3');
		cy.get('[data-game-id="g2"] .multiview-off-air').should('have.css', 'opacity', '0');
	});

	it('brings the card back while a stream stalls, and takes it away again when it picks up', () => {
		cy.clock(0, ['Date', 'setInterval', 'clearInterval']);
		mountMultiview(lineupOf(2));
		play('g1', 11);
		onAir('g1');
		reportEverySecond('g1', 11, 2, { from: 2, advancing: false });
		onAir('g1');
		reportEverySecond('g1', 11, 2, { from: 2, advancing: false });
		offAir('g1');
		reportEverySecond('g1', 11, 1, { from: 2, advancing: true });
		onAir('g1');
	});

	it('leaves a paused player on show, so whatever it paused for is not hidden', () => {
		cy.clock(0, ['Date', 'setInterval', 'clearInterval']);
		mountMultiview(lineupOf(2));
		play('g1', 11);
		reportEverySecond('g1', 11, 6, { from: 2, advancing: false, playing: false, paused: true });
		onAir('g1');
		cy.tick(4000);
		offAir('g1');
	});

	it('shows a player that never starts after half a minute, in case it is waiting on a click or a sign-in', () => {
		cy.clock(0, ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout']);
		mountMultiview(lineupOf(2));
		cy.get<multiviewHandle>('@multiview').then(handle => handle.report('g2', 12, 0, false));
		cy.get('.multiview-stream').should('have.length', 2);
		cy.window().then(twoFrames);
		cy.tick(29_000);
		offAir('g2');
		cy.tick(2000);
		onAir('g2');
		onAir('g1');
	});

	it('keeps every card up while it warms up out of sight, and starts the half minute once the tab is shown', () => {
		let visibility: DocumentVisibilityState = 'hidden';
		cy.document().then(doc => Object.defineProperty(doc, 'visibilityState', { configurable: true, get: () => visibility }));
		cy.clock(0, ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout']);
		mountMultiview(lineupOf(2));
		cy.tick(60_000);
		offAir('g1');
		offAir('g2');
		cy.document().then(doc => {
			visibility = 'visible';
			doc.dispatchEvent(new Event('visibilitychange'));
		});
		// Quirk: being shown changes nothing on screen to retry on, so React gets two painted frames to commit
		// the effect that starts the half minute.
		cy.window().then(twoFrames);
		cy.tick(29_000);
		offAir('g1');
		cy.tick(2000);
		onAir('g1');
	});

	it('starts boxes on one streaming site one at a time, and a box on another site straight away', () => {
		mountMultiview(lineupOnSites(['https://stream.test/live/mia', 'https://stream.test/live/nyj', 'https://other.test/watch/bos']));
		cy.get('iframe[name="g1"]').should('have.attr', 'src', 'https://stream.test/live/mia');
		cy.get('iframe[name="g3"]').should('have.attr', 'src', 'https://other.test/watch/bos');
		cy.get('[data-game-id="g2"] iframe').should('not.exist');
		offAir('g2');
		play('g1', 11);
		cy.get('iframe[name="g2"]').should('have.attr', 'src', 'https://stream.test/live/nyj');
	});

	it('starts the next box on a site anyway once the one ahead of it has had 15 seconds', () => {
		cy.clock(0, ['Date', 'setInterval', 'clearInterval']);
		mountMultiview(lineupOnSites(['https://stream.test/live/mia', 'https://stream.test/live/nyj']));
		cy.window().then(twoFrames);
		cy.tick(14_000);
		cy.get('[data-game-id="g2"] iframe').should('not.exist');
		cy.tick(1000);
		cy.get('iframe[name="g2"]').should('have.attr', 'src', 'https://stream.test/live/nyj');
	});

	it('reloads a box once when its site moves it onto another box\'s game', () => {
		mountMultiview(lineupOnSites(['https://stream.test/live/mia', 'https://other.test/watch/nyj']));
		cy.get('iframe[name="g2"]').then($first => {
			cy.get<multiviewHandle>('@multiview').then(handle => handle.land('g2', 12, 'https://stream.test/live/mia'));
			cy.get('iframe[name="g2"]').should($second => expect($second[0]).not.to.equal($first[0]))
				.and('have.attr', 'src', 'https://other.test/watch/nyj');
		});
		cy.get('iframe[name="g2"]').then($second => {
			cy.get<multiviewHandle>('@multiview').then(handle => handle.land('g2', 13, 'https://stream.test/live/mia'));
			cy.wait(500);
			cy.get('iframe[name="g2"]').should($third => expect($third[0]).to.equal($second[0]));
		});
	});

	it('tells the background which streams play, and gives the sound to the big box only', () => {
		mountMultiview(lineupOf(3));
		play('g1', 11);
		play('g2', 12);
		cy.get<multiviewHandle>('@multiview').should(handle => {
			expect(handle.sent.filter(message => message.type === 'MULTIVIEW_READY').at(-1)).to.deep.equal({ type: 'MULTIVIEW_READY', gameIds: ['g1', 'g2'] });
		});
		cy.get<multiviewHandle>('@multiview').then(async handle => {
			expect(await handle.report('g1', 11, 3)).to.deep.equal({ muted: false });
			expect(await handle.report('g2', 12, 3)).to.deep.equal({ muted: true });
		});
	});

	it('lays four boxes out as one big box with three 16:9 pictures stacked beside it, all inside the window', () => {
		mountMultiview(lineupOf(4));
		['g1', 'g2', 'g3', 'g4'].forEach((gameId, index) => play(gameId, 11 + index));
		shownBoxes().should('have.length', 4);

		cy.get('.multiview-grid').then($grid => {
			const grid = $grid[0].getBoundingClientRect();
			expect(grid.right).to.be.at.most(1280.5);
			expect(grid.bottom).to.be.at.most(720.5);
		});
		cy.get('iframe[name="g1"]').then($big => {
			cy.get('iframe[name="g2"]').then($small => {
				const big = $big[0].getBoundingClientRect();
				const small = $small[0].getBoundingClientRect();
				expect(small.width / small.height).to.be.closeTo(16 / 9, 0.02);
				expect(big.width).to.be.closeTo(small.width * 3 + 8, 1);
				expect(big.top).to.be.closeTo(small.top, 1);
			});
		});
		cy.document().then(doc => {
			expect(doc.documentElement.scrollWidth).to.be.at.most(doc.documentElement.clientWidth);
			expect(doc.documentElement.scrollHeight).to.be.at.most(doc.documentElement.clientHeight);
		});
		cy.get('.multiview-bar').first().should('contain.text', 'MIA').and('contain.text', 'BAL');
	});

	it('shrinks the grid to its gaps alone in a very short window', () => {
		mountMultiview(lineupOf(4));
		cy.viewport(1280, 60);
		cy.get('.multiview-grid').should($grid => {
			const style = getComputedStyle($grid[0]);
			const gap = parseFloat(style.getPropertyValue('--multiview-gap'));
			const columns = style.gridTemplateColumns.split(' ').length;
			const grid = $grid[0].getBoundingClientRect();
			expect(grid.width, 'only the gaps are left').to.be.closeTo((columns - 1) * gap, 0.5);
			expect(grid.height).to.be.at.least(0);
		});
	});

	it('places the wordmark, or hides it, for every layout it can land in', () => {
		mountMultiview(lineupOf(2));
		cy.get('.multiview-watermark').should('be.visible').and('have.attr', 'src', '/images/full_logo_white_on_transparent.svg');
		watermarkOffPictures();
		cy.get('.multiview-grid').then(([grid]) => {
			cy.get('.multiview-watermark').should(([watermark]) => {
				expect(watermark.getBoundingClientRect().top).to.be.above(grid.getBoundingClientRect().bottom);
				expect(window.innerWidth - watermark.getBoundingClientRect().right).to.be.closeTo(16, 1);
			});
		});

		cy.viewport(1000, 720);
		cy.get<multiviewHandle>('@multiview').then(handle => handle.update(lineupOf(5)));
		shownBoxes().should('have.length', 5);
		cy.get('.multiview-watermark').should('be.visible');
		watermarkOffPictures();
		cy.get('.multiview-grid').then(([grid]) => {
			cy.get('.multiview-watermark').should(([watermark]) => {
				const spot = watermark.getBoundingClientRect();
				const area = grid.getBoundingClientRect();
				expect(area.right - spot.right).to.be.closeTo(16, 1);
				expect(area.bottom - spot.bottom).to.be.closeTo(16, 1);
			});
		});

		cy.viewport(1280, 720);
		cy.get<multiviewHandle>('@multiview').then(handle => handle.update(lineupOf(4)));
		shownBoxes().should('have.length', 4);
		cy.get('.multiview-watermark').should('have.css', 'visibility', 'hidden');

		cy.viewport(1120, 630);
		cy.get<multiviewHandle>('@multiview').then(handle => handle.update(lineupOf(2)));
		shownBoxes().should('have.length', 2);
		cy.get('.multiview-watermark').should('be.visible');
		cy.get<multiviewHandle>('@multiview').then(handle => handle.update(lineupOf(1)));
		shownBoxes().should('have.length', 1);
		cy.get('.multiview-watermark').should('have.css', 'visibility', 'hidden');
	});

	it('keeps the watermark off every picture, or out of sight, for every box count and window shape', () => {
		const windows: [number, number][] = [[1280, 720], [1920, 960], [1000, 720], [1440, 1000], [1120, 630]];
		mountMultiview(lineupOf(1));
		for (const count of [1, 2, 3, 4, 5, 6, 7]) {
			cy.get<multiviewHandle>('@multiview').then(handle => handle.update(lineupOf(count)));
			for (const [width, height] of windows) {
				cy.viewport(width, height);
				shownBoxes().should('have.length', count);
				watermarkOffPictures();
			}
		}
	});

	it('moves the big box and the sound to a new leader without reloading', () => {
		mountMultiview(lineupOf(3));
		['g1', 'g2', 'g3'].forEach((gameId, index) => play(gameId, 11 + index));
		shownBoxes().should('have.length', 3);
		heard('g1');
		cy.get('.multiview-box-audible').should($box => {
			expect(parseFloat(getComputedStyle($box[0], '::after').borderTopWidth)).to.be.greaterThan(0);
			expect(getComputedStyle($box[0], '::after').opacity).to.equal('1');
		});

		cy.get('iframe[name="g3"]').then($before => {
			cy.get<multiviewHandle>('@multiview').then(handle => handle.update(lineupOf(3, 'g3')));
			cy.get('iframe[name="g3"]').closest('.multiview-box').should('have.css', 'grid-column-start', '1');
			cy.get('iframe[name="g3"]').should($after => expect($after[0]).to.equal($before[0]));
		});
		cy.get<multiviewHandle>('@multiview').should(handle => {
			expect(handle.mutes.filter(mute => !mute.muted).map(mute => mute.frameId).at(-1)).to.equal(13);
		});
		heard('g3');
		cy.get('[data-game-id="g3"]').should($moving => {
			expect(getComputedStyle($moving[0]).transform).not.to.equal('none');
		});
		cy.get('.multiview-grid').then($grid => {
			cy.get('[data-game-id="g3"]').should($settled => {
				expect(getComputedStyle($settled[0]).transform).to.equal('none');
				expect($settled[0].getBoundingClientRect().left).to.be.closeTo($grid[0].getBoundingClientRect().left, 1);
			});
		});
	});

	it('moves only the sound and outline to a new leader when two boxes share the grid evenly', () => {
		mountMultiview(lineupOf(2));
		['g1', 'g2'].forEach((gameId, index) => play(gameId, 11 + index));
		heard('g1');

		const rects = () => ['g1', 'g2'].map(gameId => document.querySelector(`[data-game-id="${gameId}"]`)!.getBoundingClientRect().toJSON() as DOMRect);
		cy.then(rects).then(before => {
			cy.get<multiviewHandle>('@multiview').then(handle => handle.update(lineupOf(2, 'g2')));
			heard('g2');
			for (const gameId of ['g1', 'g2']) {
				cy.get(`[data-game-id="${gameId}"]`).should($box => expect(getComputedStyle($box[0]).transform).to.equal('none'));
			}
			cy.then(rects).should('deep.equal', before);
		});
	});

	it('shows the big box alone across the grid, with the others see-through behind it and still loaded', () => {
		mountMultiview(lineupOf(3));
		['g1', 'g2', 'g3'].forEach((gameId, index) => play(gameId, 11 + index));

		cy.get('iframe').then($before => {
			cy.get<multiviewHandle>('@multiview').then(handle => handle.update(lineupOf(3, 'g2', true)));
			cy.get('.multiview-grid').then($grid => {
				cy.get('[data-game-id="g2"]').should($solo => {
					const grid = $grid[0].getBoundingClientRect();
					const solo = $solo[0].getBoundingClientRect();
					expect(getComputedStyle($solo[0]).transform).to.equal('none');
					expect(solo.width).to.be.closeTo(grid.width, 1);
					expect(solo.height).to.be.closeTo(grid.height, 1);
					expect(getComputedStyle($solo[0]).opacity).to.equal('1');
				});
			});
			for (const gameId of ['g1', 'g3']) {
				cy.get(`[data-game-id="${gameId}"]`).should($hidden => {
					expect(getComputedStyle($hidden[0]).opacity).to.equal('0');
					expect(getComputedStyle($hidden[0]).visibility).to.equal('visible');
					expect($hidden[0].getBoundingClientRect().width).to.be.greaterThan(0);
					expect($hidden[0]).to.have.attr('inert');
				});
			}
			cy.get('iframe').should($after => expect($after.toArray()).to.deep.equal($before.toArray()));
		});
		heard('g2');

		cy.get<multiviewHandle>('@multiview').then(handle => handle.update(lineupOf(3, 'g2')));
		cy.get('[data-game-id="g1"]').should($back => {
			expect(getComputedStyle($back[0]).opacity).to.equal('1');
			expect($back[0]).not.to.have.attr('inert');
		});
	});

	it('goes off the air when the background did not open it, and closes its own tab', () => {
		mountMultiview(null);
		cy.get('.multiview-closed-title').should('have.text', "That's a Wrap");
		cy.get('.multiview-empty').should('contain.text', 'This Multiview is closed');
		cy.get('.multiview-backdrop').should('not.exist');
		cy.get('.multiview-closed').should($page => {
			expect(getComputedStyle($page[0]).backgroundColor).to.equal('rgb(0, 0, 0)');
		});

		cy.window().then(win => cy.stub((win as unknown as { browser: { tabs: { remove: () => Promise<void> } } }).browser.tabs, 'remove').as('remove').resolves());
		cy.contains('button', 'Close tab').click();
		cy.get('@remove').should('have.been.calledOnceWith', multiviewTabId);
	});

	it('runs the beams and arrows, and clears each arrow once it lands', () => {
		mountMultiview(lineupOf(2));
		cy.get('.multiview-light .multiview-beam').should($beams => {
			expect($beams).to.have.length.greaterThan(0);
			const clocks = $beams.toArray().map(beam => getComputedStyle(beam).animationDuration);
			expect(new Set(clocks).size, 'each beam on its own clock').to.equal($beams.length);
			for (const beam of $beams.toArray()) expect(beam.getAnimations().every(animation => animation.playState === 'running')).to.equal(true);
		});
		cy.get('.multiview-light .multiview-flight', { timeout: 4000 }).first().then($flight => {
			const head = $flight.find('.multiview-flight-head')[0];
			expect(head.getAnimations().map(animation => animation.playState)).to.deep.equal(['running']);
			expect(getComputedStyle(head).offsetPath).to.match(/^path\(/);
			expect(getComputedStyle($flight.find('.multiview-flight-line')[0]).strokeDasharray).to.not.equal('none');
			for (const animation of $flight[0].getAnimations({ subtree: true })) animation.finish();
		});
		cy.get('.multiview-flight').should('have.length', 0);
	});

	it('holds the beams still and sends no arrows when motion is reduced', () => {
		cy.wrap(emulateReducedMotion(true));
		// Quirk: Under a loaded run the emulation can reach the page after the mount reads it.
		cy.window().should(win => expect(win.matchMedia('(prefers-reduced-motion: reduce)').matches).to.equal(true));
		cy.clock(0, ['setTimeout', 'setInterval', 'Date']);
		mountMultiview(lineupOf(2));
		cy.tick(5000);
		cy.get('.multiview-flight').should('not.exist');
		cy.get('.multiview-beam').each($beam => expect($beam[0].getAnimations()).to.have.length(0));
	});
});
