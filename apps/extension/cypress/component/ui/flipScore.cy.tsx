import { useState } from 'react';
import FlipScore from '@arenaswap/ui/src/components/flipScore';

const ScoreHarness = () => {
	const [score, setScore] = useState(10);
	return (
		<>
			<FlipScore value={score} className='fw-bold lh-1 game-score-value' />
			<button type='button' onClick={() => setScore(value => value + 1)}>Score</button>
		</>
	);
};

const expectScoreFont = () => {
	cy.get('.game-score-value').then($score => {
		const scoreFont = getComputedStyle($score[0]).fontFamily;
		expect(scoreFont).to.match(/^"DM Sans"/);
		cy.get('.flip-score-digit').each($digit => {
			expect(getComputedStyle($digit[0]).fontFamily, $digit[0].className).to.equal(scoreFont);
		});
	});
};

describe('FlipScore', () => {
	it('draws its digits in the same DM Sans as the score', () => {
		cy.mount(<ScoreHarness />);
		expectScoreFont();
	});

	it('keeps the score font on both digits while a new score slides in', () => {
		cy.mount(<ScoreHarness />);
		cy.contains('button', 'Score').click();
		cy.get('.flip-score-digit').should('have.length', 2);
		expectScoreFont();
	});
});
