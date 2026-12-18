import { matchupSurface } from '../src/colorUtils';

const steelersGold = '#FFB612';
const rangersNavy = '#003278';
const lightBlue = '#8FBCE6';
const black = '#000000';
const darkInk = '#111827';

describe('the live card painted in both teams\' colours', () => {
	test('runs the left colour into the right one', () => {
		const { backgroundImage } = matchupSurface(rangersNavy, steelersGold);
		expect(backgroundImage.indexOf(rangersNavy)).toBeLessThan(backgroundImage.indexOf(steelersGold));
		expect(backgroundImage.indexOf('rgba(')).toBeGreaterThanOrEqual(0);
		expect(backgroundImage.indexOf('rgba(')).toBeLessThan(backgroundImage.indexOf(rangersNavy));
	});

	test('sets ink by the side it sits on, not the end of the card', () => {
		expect(matchupSurface(steelersGold, rangersNavy).inks).toEqual({ left: darkInk, right: '#ffffff', center: '#ffffff' });
		expect(matchupSurface(rangersNavy, lightBlue).inks.right).toBe(darkInk);
		expect(matchupSurface(steelersGold, black).inks.left).toBe(matchupSurface(black, steelersGold).inks.right);
	});

	test('switches every side to white under the delay shade, gold included', () => {
		expect(matchupSurface(steelersGold, rangersNavy, true).inks).toEqual({ left: '#ffffff', right: '#ffffff', center: '#ffffff' });
		expect(matchupSurface(steelersGold, rangersNavy, true).backgroundImage).not.toBe(matchupSurface(steelersGold, rangersNavy).backgroundImage);
	});
});
