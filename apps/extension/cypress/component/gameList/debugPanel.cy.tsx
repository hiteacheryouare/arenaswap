import type { DebugState, SessionRecording } from '@arenaswap/core/types';
import PopupFooter from '../../../entrypoints/popup/components/popupFooter';

const minute = 60_000;

let recording: SessionRecording | null = null;

const debugState = (now: number): DebugState => ({
	pollModes: { nba: 'eager', nhl: 'dormant' },
	leagueIntervals: { nba: 12_000, nhl: 300_000 },
	demoMode: false,
	lastSwitchTime: now - 3 * minute,
	pendingSwitch: null,
	heldSwitch: null,
	liveGameCount: 2,
	upcomingGameCount: 4,
	totalGameCount: 6,
	tabRegistry: [],
	onStandbyStream: false,
	standbyStreamTabId: null,
	commercialBreaks: {},
	scores: [],
	gameLabels: {},
	enabledLeagues: ['nba', 'nhl'],
	sensitivity: 5,
	cooldownSeconds: 30,
	switchDelaySeconds: 0,
	contentAwareSwitching: true,
	workerStartedAt: now - 90 * minute,
	leagueLastGoodAt: { nba: now - 4_000 },
	leagueFailures: { nhl: 2 },
	recording,
});

const emptyArea = { get: () => Promise.resolve({}) };

let sentTypes: string[] = [];
let openedPages: string[] = [];
let finishRefresh: () => void = () => {};

const answer = ({ type, enabled }: { type: string; enabled?: boolean }) => {
	sentTypes.push(type);
	if (type === 'SET_SESSION_RECORDING') {
		const now = Date.now();
		recording = enabled ? { startedAt: now, stoppedAt: null } : { startedAt: now - 125 * minute, stoppedAt: now };
		return Promise.resolve();
	}
	if (type === 'REFRESH_SCOREBOARDS') return new Promise<void>(resolve => { finishRefresh = resolve; });
	return Promise.resolve(debugState(Date.now()));
};

const installBrowser = () => {
	sentTypes = [];
	openedPages = [];
	recording = null;
	(window as unknown as Record<string, unknown>).browser = {
		runtime: {
			id: 'arenaswap-test',
			getManifest: () => ({ version: '3.0.0', manifest_version: 3, permissions: ['tabs', 'declarativeNetRequestWithHostAccess'] }),
			sendMessage: answer,
			getURL: (path: string) => path,
			getPlatformInfo: () => Promise.resolve({ os: 'mac', arch: 'arm' }),
		},
		tabs: { create: ({ url }: { url: string }) => { openedPages.push(url); return Promise.resolve(); } },
		storage: { sync: emptyArea, local: emptyArea, session: emptyArea },
		permissions: { contains: () => Promise.resolve(true) },
		notifications: { getPermissionLevel: () => Promise.resolve('granted') },
		i18n: { getUILanguage: () => 'en-US' },
	};
};

const openPanel = () => {
	for (let tap = 0; tap < 10; tap++) cy.get('.popup-signature-heart').click();
	cy.get('.popup-debug-panel').should('be.visible');
};

const row = (label: string) => cy.contains('.debug-label', new RegExp(`^${label}$`)).siblings('.debug-value');

describe('the debug panel', () => {
	beforeEach(() => {
		installBrowser();
		cy.mount(<div className='popup-container d-flex flex-column'><PopupFooter /></div>);
	});

	it('shows the build, permissions and worker health', () => {
		openPanel();
		row('Built').should('contain.text', String(new Date(__ARENASWAP_BUILD__.builtAt).getFullYear()));
		row('Multiview access').should('have.text', 'Granted');
		row('Notifications').should('have.text', 'Granted');
		row('Worker up').should('have.text', '1h 30m');
		row('NBA').should('contain.text', 'ok 4s ago').and('not.contain.text', 'failed');
		row('NHL').should('contain.text', 'no good poll yet').find('.debug-break').should('have.text', ' · 2 failed');
	});

	it('copies every section as text for a bug report', () => {
		cy.window().then(win => cy.stub(win.navigator.clipboard, 'writeText').as('writeText').resolves());
		openPanel();
		cy.contains('button', 'Copy all').click();
		cy.contains('button', 'Copied').should('exist');
		cy.get('@writeText').should('have.been.calledOnce').then(stub => {
			const text = (stub as unknown as sinon.SinonStub).firstCall.args[0] as string;
			expect(text).to.match(/^ArenaSwap debug · \d{4}-/);
			expect(text).to.contain('## Runtime\nVersion: 3.0.0');
			expect(text).to.contain(`Built on: ${__ARENASWAP_BUILD__.environment} · ${__ARENASWAP_BUILD__.timeZone}`);
			expect(text).to.contain('## Permissions\nMultiview access: Granted');
			expect(text).to.contain('NHL: dormant · 300.0s · no good poll yet · 2 failed');
			expect(text).to.contain('## Storage\nSync: 0 keys');
		});
	});

	it('polls every league on demand and reloads the panel once it lands', () => {
		openPanel();
		cy.get('button[aria-label="Poll every league now"]').click();
		cy.get('button[aria-label="Poll every league now"]').should('be.disabled');
		cy.wrap(sentTypes).should('include', 'REFRESH_SCOREBOARDS').then(() => {
			const loadsBefore = sentTypes.filter(type => type === 'GET_DEBUG_STATE').length;
			finishRefresh();
			cy.get('button[aria-label="Poll every league now"]').should('not.be.disabled');
			cy.wrap(sentTypes).should(types => {
				expect(types.filter(type => type === 'GET_DEBUG_STATE').length).to.be.greaterThan(loadsBefore);
			});
		});
	});

	it('turns the session recording on and off, and exports from its own tab', () => {
		openPanel();
		row('Record this session').should('have.text', 'Off');
		cy.get('#sessionRecordingToggle').click();
		row('Record this session').should('contain.text', 'On for');
		cy.get('#sessionRecordingToggle').should('be.checked').click();
		row('Record this session').should('have.text', 'Off, 2h 5m kept');
		cy.get('#sessionRecordingToggle').should('not.be.checked');
		cy.contains('button', 'Export session').click();
		cy.wrap(openedPages).should('deep.equal', ['/sessionExport.html']);
	});
});
