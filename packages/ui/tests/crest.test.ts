import { crestFill, resolveCrestState } from '../src/components/crest';

describe('resolveCrestState', () => {
	test('settles through missing, pending, loaded and failed', () => {
		expect(resolveCrestState(undefined, null)).toBe('missing');
		expect(resolveCrestState('', null)).toBe('missing');
		expect(resolveCrestState(undefined, { src: 'a.png', status: 'loaded' })).toBe('missing');
		expect(resolveCrestState('a.png', null)).toBe('pending');
		expect(resolveCrestState('a.png', { src: 'a.png', status: 'loaded' })).toBe('loaded');
		expect(resolveCrestState('a.png', { src: 'a.png', status: 'failed' })).toBe('failed');
	});

	test('retries a new URL rather than carrying the old outcome over, and waits out a pending judgement', () => {
		expect(resolveCrestState('b.png', { src: 'a.png', status: 'failed' })).toBe('pending');
		expect(resolveCrestState('b.png', { src: 'a.png', status: 'loaded' })).toBe('pending');
		expect(resolveCrestState('a.png', { src: 'a.png', status: 'loaded' }, 'pending')).toBe('pending');
		expect(resolveCrestState('a.png', { src: 'a.png', status: 'loaded' }, 'settled')).toBe('loaded');
		expect(resolveCrestState('a.png', { src: 'a.png', status: 'failed' }, 'pending')).toBe('failed');
	});
});

describe('crestFill', () => {
	test('fills the placeholder with a team colour, in the ink that reads on it', () => {
		expect(crestFill('#0C2340')).toEqual({ '--as-avatar-bg': '#0C2340', '--as-avatar-color': '#ffffff' });
		expect(crestFill('#FFB81C')).toEqual({ '--as-avatar-bg': '#FFB81C', '--as-avatar-color': '#111827' });
	});

	// Quirk: The feed sends a colour as something unparseable often enough that the neutral disc has to be
	// what an unusable one falls back to, rather than an empty fill.
	test('leaves the neutral disc alone without a usable colour, and paints no disc when the crest has no placeholder', () => {
		expect(crestFill(undefined)).toBeUndefined();
		expect(crestFill('')).toBeUndefined();
		expect(crestFill('navy')).toBeUndefined();
		expect(crestFill('#0C2340', 'none')).toEqual({ '--as-avatar-bg': 'transparent' });
		expect(crestFill(undefined, 'none')).toEqual({ '--as-avatar-bg': 'transparent' });
	});
});
