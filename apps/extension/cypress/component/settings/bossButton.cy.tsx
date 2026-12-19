import { useState } from 'react';
import { PopupHeader } from '@arenaswap/ui/src/components/popupChrome';
import BossDecoyInput from '../../../entrypoints/popup/components/bossDecoyInput';
import de from '../../../locales/de.json';
import { TranslationContext, translateFrom } from '@arenaswap/ui/src/components/i18nContext';

const mountHeader = (props: { interactive?: boolean; bossShortcut?: string; onBossButton?: () => void } = {}) => {
	cy.viewport(320, 560);
	cy.mount(
		<div className='popup-container'>
			<PopupHeader enabled interactive={props.interactive} onToggleEnabled={cy.stub()} onOpenSettings={cy.stub()} onStartTour={cy.stub()} onOpenGuide={cy.stub()} onBossButton={props.onBossButton} bossShortcut={props.bossShortcut} />
		</div>,
	);
};

describe('the boss button in the header', () => {

	it('titles the button with the shortcut when bound, plain name otherwise', () => {
		mountHeader({ onBossButton: cy.stub(), bossShortcut: 'Alt+Shift+X' });
		cy.get('button[aria-label="Boss is coming"]').should('have.attr', 'title', 'Boss is coming (Alt+Shift+X)');
		mountHeader({ onBossButton: cy.stub() });
		cy.get('button[aria-label="Boss is coming"]').should('have.attr', 'title', 'Boss is coming');
	});

	it('is absent on the website header and inert on a header that is only shown', () => {
		mountHeader();
		cy.get('.bi-incognito').should('not.exist');
		cy.get('.bi-gear-fill').should('exist');
		mountHeader({ onBossButton: cy.stub(), interactive: false });
		cy.get('.bi-incognito').parent().should('be.disabled').and('have.attr', 'tabindex', '-1');
	});

	it('is the same size as the other header icons and leaves the cog last', () => {
		mountHeader({ onBossButton: cy.stub() });
		cy.get('.popup-settings-button').then(($buttons: JQuery<HTMLElement>) => {
			expect($buttons).to.have.length(4);
			expect($buttons[0]!.querySelector('.bi-incognito')).to.not.equal(null);
			expect($buttons[3]!.querySelector('.bi-gear-fill')).to.not.equal(null);
			const sizes = [...$buttons].map(button => `${button.getBoundingClientRect().width}x${button.getBoundingClientRect().height}`);
			expect(new Set(sizes).size, sizes.join(' ')).to.equal(1);
		});
	});

	it('fits in the 320px popup next to the wordmark, even with a long German tooltip', () => {
		cy.viewport(320, 560);
		cy.mount(
			<TranslationContext.Provider value={translateFrom(key => {
				const [group, name] = key.split('.');
				return (de as unknown as Record<string, Record<string, string>>)[group!]?.[name!];
			})}>
				<div className='popup-container'>
					<PopupHeader enabled onToggleEnabled={cy.stub()} onOpenSettings={cy.stub()} onStartTour={cy.stub()} onOpenGuide={cy.stub()} onBossButton={cy.stub()} bossShortcut='Alt+Shift+X' />
				</div>
			</TranslationContext.Provider>,
		);
		cy.get('.popup-header').then(([header]: JQuery<HTMLElement>) => {
			expect(header!.scrollWidth).to.be.at.most(header!.clientWidth);
			const bar = header!.getBoundingClientRect();
			header!.querySelectorAll('button, input, svg').forEach(node => {
				const box = node.getBoundingClientRect();
				expect(box.right, node.tagName).to.be.at.most(bar.right + 0.5);
			});
		});
		cy.get('button[aria-label="Chef kommt"]').should('have.attr', 'title', 'Chef kommt (Alt+Shift+X)');
	});
});

const DecoyField = ({ initial = '', shortcut, onSave }: { initial?: string; shortcut?: string; onSave: (url: string) => void }) => {
	const [saved, setSaved] = useState(initial);
	return (
		<div className='popup-container p-5'>
			<BossDecoyInput value={saved} shortcut={shortcut} disabled={false} onChange={url => { setSaved(url); onSave(url); }} />
			<output data-testid='saved'>{saved}</output>
		</div>
	);
};

describe('the decoy page setting', () => {
	beforeEach(() => cy.viewport(320, 400));

	it('saves a tidy https address on blur and on Enter, never mid-typing', () => {
		const onSave = cy.stub().as('save');
		cy.mount(<DecoyField onSave={onSave} />);
		cy.get('label[for="bossDecoyInput"]').should('exist');
		cy.get('#bossDecoyInput').type('docs.goo');
		cy.get('@save').should('not.have.been.called');
		cy.get('#bossDecoyInput').type('gle.com/spreadsheets/d/abc/edit').blur();
		cy.get('@save').should('have.been.calledOnceWith', 'https://docs.google.com/spreadsheets/d/abc/edit');
		cy.get('#bossDecoyInput').should('have.value', 'https://docs.google.com/spreadsheets/d/abc/edit');
		cy.get('#bossDecoyInput').clear().type('example.com/board{enter}');
		cy.get('@save').should('have.been.calledTwice').and('have.been.calledWith', 'https://example.com/board');
	});

	it('flags a non-address, keeps the old one, clears the flag on edit, and empties on clear', () => {
		const onSave = cy.stub().as('save');
		cy.mount(<DecoyField initial='https://example.com/board' onSave={onSave} />);
		cy.get('#bossDecoyInput').clear().type('my budget sheet').blur();
		cy.get('#bossDecoyInput').should('have.class', 'is-invalid').and('have.attr', 'aria-invalid', 'true');
		cy.contains("That doesn't look like a web address.").should('be.visible');
		cy.get('@save').should('not.have.been.called');
		cy.get('[data-testid="saved"]').should('have.text', 'https://example.com/board');
		cy.get('#bossDecoyInput').type('x');
		cy.get('#bossDecoyInput').should('not.have.class', 'is-invalid');
		cy.get('#bossDecoyInput').clear().blur();
		cy.get('@save').should('have.been.calledOnceWith', '');
		cy.get('#bossDecoyInput').should('have.value', '');
	});

	it('puts the shortcut the browser registered in the tooltip', () => {
		cy.mount(<DecoyField shortcut='Alt+Shift+X' onSave={cy.stub()} />);
		cy.contains('Shortcut:').should('not.exist');
		cy.get('.setting-tooltip-btn').focus();
		cy.get('.tooltip').should('contain.text', 'Shortcut: Alt+Shift+X');
	});

	it('leaves the shortcut out of the tooltip when there is none', () => {
		cy.mount(<DecoyField onSave={cy.stub()} />);
		cy.get('.setting-tooltip-btn').focus();
		cy.get('.tooltip').should('contain.text', 'boss button takes you').and('not.contain.text', 'Shortcut:');
	});

});
