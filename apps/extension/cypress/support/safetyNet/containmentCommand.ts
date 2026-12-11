import { findContainmentViolations, loadFontsUsedIn, type containmentOptions } from './containment';
import { activeLocaleSweep } from './locales';

const violationsIn = (root: HTMLElement, options: containmentOptions) => (
	findContainmentViolations(root, options).map(violation => `[${violation.rule}] ${violation.message}`)
);

Cypress.Commands.add('assertContained', { prevSubject: 'element' }, (subject: JQuery<HTMLElement>, options: containmentOptions = {}) => {
	cy.wrap(null, { log: false }).then(() => loadFontsUsedIn(subject[0]));
	const sweep = activeLocaleSweep();
	if (!sweep) {
		cy.wrap(subject, { log: false }).should(([root]: JQuery<HTMLElement>) => {
			const messages = violationsIn(root, options);
			expect(messages, `everything stays inside its surface:\n${messages.join('\n')}`).to.deep.equal([]);
		});
		return cy.wrap(subject, { log: false });
	}
	let settleBy: number | undefined;
	let settled: string[] = [];
	cy.wrap(subject, { log: false }).should(([root]: JQuery<HTMLElement>) => {
		settleBy ??= performance.now() + Cypress.config('defaultCommandTimeout') * 0.75;
		settled = violationsIn(root, options);
		if (settled.length > 0 && performance.now() < settleBy) throw new Error(`still settling:\n${settled.join('\n')}`);
	});
	cy.then(() => sweep.misfits.push(...settled.map(message => `[${sweep.folder}] ${message}`)));
	return cy.wrap(subject, { log: false });
});

declare global {
	namespace Cypress {
		interface Chainable {
			assertContained: (options?: containmentOptions) => Chainable<JQuery<HTMLElement>>;
		}
	}
}
