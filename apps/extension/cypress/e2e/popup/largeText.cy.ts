import { liveState, onboardedPrefs, openTabs } from '../../support/fixtures';

const onboarded = { state: liveState(), tabs: openTabs, local: { onboardingCompleted: true }, sync: { prefs: onboardedPrefs() } };
const bumpText = (percent: number) => cy.document().then(doc => { doc.documentElement.style.fontSize = `${percent}%`; });

describe('Popup at "Very large" browser text (150%)', () => {
	it('keeps the header icons 8px apart at the normal size', () => {
		cy.openPopup(onboarded);
		cy.get('.popup-header-controls').should($controls => {
			expect(getComputedStyle($controls[0]!).columnGap, 'gap between header icons').to.equal('8px');
		});
	});

	it('keeps the master switch inside the header', () => {
		cy.openPopup(onboarded);
		cy.get('.game-card').should('exist');
		bumpText(150);
		cy.get('.popup-header').then($header => {
			const headerRight = $header[0]!.getBoundingClientRect().right;
			cy.get('#enableToggle').closest('.switch').should($switch => {
				expect($switch[0]!.getBoundingClientRect().right, 'right edge of the on/off switch').to.be.at.most(headerRight);
			});
		});
	});

	it('does not let team crests cover the score on a card', () => {
		cy.openPopup(onboarded);
		cy.get('.game-card').should('exist');
		bumpText(150);
		cy.get('.game-card').first().should($card => {
			const rects = (selector: string) => Array.from($card[0]!.querySelectorAll(selector)).map(element => element.getBoundingClientRect());
			const overlaps = rects('.team-crest').flatMap(crest => rects('.game-score-value').map(score => Math.max(0, Math.min(crest.right, score.right) - Math.max(crest.left, score.left))));
			expect(Math.max(...overlaps), 'px of crest and score overlap').to.equal(0);
		});
	});

	it('never draws the score smaller than at the normal size', () => {
		cy.openPopup(onboarded);
		cy.get('.game-card').should('exist');
		cy.get('.game-card').first().find('.game-score-value').first().then($score => {
			const normal = parseFloat(getComputedStyle($score[0]!).fontSize);
			bumpText(150);
			cy.get('.game-card').first().find('.game-score-value').first().should($large => {
				expect(parseFloat(getComputedStyle($large[0]!).fontSize), 'score font size at 150%').to.be.at.least(normal);
			});
		});
	});

	it('does not break a team name mid-word in the game detail header', () => {
		cy.openPopup(onboarded);
		cy.get('.game-card').first().click();
		cy.get('.game-detail-shell').should('exist');
		bumpText(150);
		cy.get('.game-detail-team-name').should($names => {
			const broken: string[] = [];
			$names.each((_, element) => {
				const node = element.firstChild as Text | null;
				if (node?.nodeType !== 3) return;
				for (const word of (node.textContent ?? '').matchAll(/\S+/g)) {
					const range = element.ownerDocument.createRange();
					range.setStart(node, word.index!);
					range.setEnd(node, word.index! + word[0].length);
					if (new Set(Array.from(range.getClientRects()).map(rect => Math.round(rect.top))).size > 1) broken.push(word[0]);
				}
			});
			expect(broken, 'words split across lines').to.deep.equal([]);
		});
	});
});
