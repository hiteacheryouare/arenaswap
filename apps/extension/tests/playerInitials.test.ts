import { playerInitials } from '../entrypoints/popup/components/pregameLabels';

describe('playerInitials', () => {
	test('derives two uppercase letters from any ESPN name shape', () => {
		expect(playerInitials('D. Peterson')).toBe('DP');
		expect(playerInitials('C. Ellis')).toBe('CE');
		expect(playerInitials('S. Montembeault')).toBe('SM');
		expect(playerInitials('S. Bennett IV')).toBe('SB');
		expect(playerInitials('P. Crow-Armstrong')).toBe('PC');
		expect(playerInitials('David Peterson')).toBe('DP');
		expect(playerInitials('Vinicius')).toBe('V');
		expect(playerInitials('d. peterson')).toBe('DP');
	});

	test('returns empty for an empty name rather than throwing', () => {
		expect(playerInitials('')).toBe('');
		expect(playerInitials('   ')).toBe('');
	});
});
