import type { Game } from '@arenaswap/core/types';
import DvrGuide from '../../../entrypoints/popup/components/dvrGuide';
import StartDvrRow from '../../../entrypoints/popup/components/startDvrRow';
import { makeGame } from '../../support/fixtures';
import { inEveryLocale } from '../../support/safetyNet/locales';
import { mountInPopup } from '../../support/safetyNet/mountInPopup';

const game = makeGame('g1', { status: 'pre' });

const expectNothingCutOff = (selector: string) => cy.get(selector).each($element => {
	const element = $element[0]!;
	expect(element.scrollWidth, `${element.textContent} fits`).to.be.at.most(element.clientWidth + 1);
});

describe('Start DVR in every language', () => {
	inEveryLocale('fits its buttons on one line beside the explanation', locale => {
		const row = (shown: Game) => <div className='gd-setup'><StartDvrRow game={shown} /></div>;
		for (const shown of [game, { ...game, dvr: 'saved' as const }]) {
			mountInPopup(row(shown), locale);
			expectNothingCutOff('.gd-setup, .gd-setup-button');
			cy.get('.gd-setup-button').invoke('outerHeight').should('be.lessThan', 36);
			cy.get('.gd-setup-explainer').invoke('outerWidth').should('be.greaterThan', 110);
		}
	});

	inEveryLocale('explains itself without running off the screen', locale => {
		mountInPopup(<DvrGuide onStart={() => {}} />, locale);
		expectNothingCutOff('.standby-guide-content, .game-card, #dvrGuideStart');
	});
});
