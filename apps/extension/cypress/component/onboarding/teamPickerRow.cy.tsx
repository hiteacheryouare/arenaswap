import type { EspnTeamEntry } from '@arenaswap/sideline';
import TeamPickerRow from '../../../entrypoints/popup/components/teamPickerRow';
import { bodyTextContrast, contrastRatio } from '../../support/contrast';

const greenCrest = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAD0lEQVR4nGNgaPZAIOI4AEWjDLFo9OSUAAAAAElFTkSuQmCC';

const team = (over: Partial<EspnTeamEntry> = {}): EspnTeamEntry => ({
	leagueId: 'nba', id: '2', name: 'Boston Celtics', abbreviation: 'BOS', ...over,
});

describe('teamPickerRow', () => {
	it('tints the disc from the crest, with a crossOrigin that allows the read', () => {
		cy.mount(<TeamPickerRow team={team({ logo: greenCrest })} isSelected={false} onToggle={() => {}} />);

		cy.get('.team-pick-crest').should(([el]: JQuery<HTMLElement>) => {
			expect(getComputedStyle(el).backgroundImage).to.contain('0, 131, 72');
		});
		cy.get('.team-pick-crest img').should('have.attr', 'crossorigin', 'anonymous');
	});

	it('leaves a plain disc with legible initials when there is no crest', () => {
		cy.mount(<TeamPickerRow team={team({ logo: undefined })} isSelected={false} onToggle={() => {}} />);

		cy.get('.team-pick-crest').should(([disc]: JQuery<HTMLElement>) => {
			expect(getComputedStyle(disc).backgroundImage).to.equal('none');
			const initials = disc.querySelector('.crest-initials')!;
			expect(initials.textContent).to.equal('BOS');
			expect(contrastRatio(getComputedStyle(initials).color, getComputedStyle(disc).backgroundColor)).to.be.at.least(bodyTextContrast);
		});
	});

	it('toggles from anywhere on the row, the team name included', () => {
		const onToggle = cy.spy().as('toggle');
		cy.mount(<TeamPickerRow team={team()} isSelected={false} onToggle={onToggle} />);
		cy.contains('Boston Celtics').click();
		cy.get('@toggle').should('have.been.calledOnce');
		cy.get('button[aria-label="Add Boston Celtics to favorites"]').should('have.length', 1);
	});
});
