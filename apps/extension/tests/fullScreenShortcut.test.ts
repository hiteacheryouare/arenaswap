import fullScreenShortcut, { fullScreenKeys } from '../utils/fullScreenShortcut';

describe('fullScreenShortcut', () => {
	test('reads Control-Command-F on a Mac and F11 elsewhere', () => {
		expect(fullScreenKeys('MacIntel')).toEqual(['⌃', '⌘', 'F']);
		expect(fullScreenShortcut('MacIntel')).toBe('⌃⌘F');
		expect(fullScreenShortcut('Win32')).toBe('F11');
		expect(fullScreenShortcut('Linux x86_64')).toBe('F11');
		expect(fullScreenShortcut('')).toBe('F11');
	});
});
