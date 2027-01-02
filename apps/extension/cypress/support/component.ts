import './commands';
import './safetyNet/containmentCommand';
import '@cypress/code-coverage/support';
import { mount } from 'cypress/react';
import { resetSharedModules } from './safetyNet/freshWorld';

import '../../assets/bootstrap.scss';
import '../../assets/global.scss';
import '../../assets/guide.scss';
import '../../assets/settingsBackup.scss';

Cypress.Commands.add('mount', mount);

Cypress.on('uncaught:exception', error => !error.message.includes('ResizeObserver loop'));

beforeEach(resetSharedModules);

beforeEach(() => {
	(window as unknown as Record<string, unknown>).browser = {
		permissions: { contains: () => Promise.resolve(false) },
		runtime: { sendMessage: () => Promise.resolve() },
	};
});

declare global {
	namespace Cypress {
		interface Chainable {
			mount: typeof mount;
		}
	}
}
