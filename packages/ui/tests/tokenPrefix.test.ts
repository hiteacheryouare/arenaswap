import tokenPrefix from '../src/tokenPrefix';

const plugin = tokenPrefix({
	css: ':root { --bs-fg-body: #fff; --bs-breakpoint-md: 768px; } .form-range { background: var(--bs-range-fill); }',
	scripts: ['const PROPERTY_FILL = "--bs-range-fill";', 'getPropertyValue(`--bs-breakpoint-${value}`)'],
});

interface Visitors {
	Declaration?: (declaration: { prop: string; value: string }) => void;
	AtRule?: { property: (rule: { params: string }) => void };
}

const compile = (prop: string, value: string, from = 'popup.scss') => {
	const visitors = plugin.prepare({ opts: { from } }) as Visitors;
	const declaration = { prop, value };
	visitors.Declaration?.(declaration);
	return declaration;
};

describe('prefixing Bootstrap tokens', () => {
	test('brands what Bootstrap declares, on both sides of a declaration, and does not stack on a second pass', () => {
		const once = compile('--fg-body', 'var(--fg-body)');
		expect(once).toEqual({ prop: '--as-fg-body', value: 'var(--as-fg-body)' });
		expect(compile(once.prop, once.value)).toEqual(once);
	});

	test('leaves the names its scripts read and write on --bs-, or Range stops filling', () => {
		expect(compile('background', 'calc(var(--range-fill, 0) * 100%)').value).toBe('calc(var(--bs-range-fill, 0) * 100%)');
		expect(compile('--breakpoint-md', '768px').prop).toBe('--bs-breakpoint-md');
	});

	test('leaves our own tokens, component locals and non-Sass stylesheets alone', () => {
		expect(compile('color', 'var(--as-faint)').value).toBe('var(--as-faint)');
		expect(compile('--reveal-open-crest', '4rem').prop).toBe('--reveal-open-crest');
		expect(compile('--fg-body', 'var(--fg-body)', 'vendor.css')).toEqual({ prop: '--fg-body', value: 'var(--fg-body)' });
	});

	test('reaches Astro component styles with a query string, and registered properties', () => {
		expect(compile('--fg-body', '1', 'nav.astro?astro&type=style&index=0&lang.scss').prop).toBe('--as-fg-body');
		const visitors = plugin.prepare({ opts: { from: 'popup.scss' } }) as Visitors;
		const rule = { params: '--fg-body' };
		visitors.AtRule?.property(rule);
		expect(rule.params).toBe('--as-fg-body');
	});
});
