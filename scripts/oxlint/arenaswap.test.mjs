import { describe, it } from 'node:test';
import { RuleTester } from 'oxlint/plugins-dev';
import plugin from './arenaswap.mjs';

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({ languageOptions: { sourceType: 'module' } });
const ts = { filename: 'file.ts' };
const tsx = { filename: 'file.tsx' };

tester.run('no-function-keyword', plugin.rules['no-function-keyword'], {
	valid: [
		'const double = (value) => value * 2;',
		'const run = async () => { await work(); };',
		'export default () => 1;',
		'const api = { run() { return this.value; } };',
		'class Box { open() { return this.lid; } get size() { return 1; } }',
		'const numbers = function* () { yield 1; };',
		'async function* lines() { yield 1; }',
		'const legacy = function () { return this.value; };',
		'const guarded = function () { return arguments.length; };',
		'const Maker = function () { if (!new.target) { return 1; } };',
		'const spread = function () { return () => this.value; };',
		{ ...ts, code: 'const click = function (this: HTMLElement) { return 1; };' },
		{ ...ts, code: 'export function area(shape: Circle): number;\nexport function area(shape: Square): number;\nexport function area(shape: Circle | Square): number { return 1; }' },
		'const key = { arguments: 1, other: value.arguments };',
	],
	invalid: [
		{
			code: 'function double(value) { return value * 2; }',
			errors: 1,
			output: null,
		},
		{
			code: 'export default function () { return 1; }',
			errors: 1,
			output: null,
		},
		{
			code: 'export default async function load() { return 1; }',
			errors: 1,
			output: null,
		},
		{
			code: 'const run = function (value) { return value; };',
			errors: 1,
			output: 'const run = (value) => { return value; };',
		},
		{
			code: 'items.map(function (item) { return item.id; });',
			errors: 1,
			output: 'items.map((item) => { return item.id; });',
		},
		{
			code: 'items.map(function(item){ return item.id; });',
			errors: 1,
			output: 'items.map((item) => { return item.id; });',
		},
		{
			code: 'const load = async function (url) { return url; };',
			errors: 1,
			output: 'const load = async (url) => { return url; };',
		},
		{
			code: 'const named = function inner() { return inner; };',
			errors: 1,
			output: null,
		},
		{
			code: 'const outer = function () { const inner = function () { return this.value; }; return inner; };',
			errors: 1,
			output: 'const outer = () => { const inner = function () { return this.value; }; return inner; };',
		},
		{
			...ts,
			code: 'const wrap = function <T>(value: T) { return value; };',
			errors: 1,
			output: null,
		},
		{
			...ts,
			code: 'const total = function (values: number[]): number { return values.length; };',
			errors: 1,
			output: 'const total = (values: number[]): number => { return values.length; };',
		},
		{
			code: 'const run = function (value)\n{ return value; };',
			errors: 1,
			output: 'const run = (value) =>\n{ return value; };',
		},
		{
			code: 'const pick = flag ? function () { return 1; } : null;',
			errors: 1,
			output: 'const pick = flag ? () => { return 1; } : null;',
		},
		{ code: 'const pick = fallback || function () { return 1; };', errors: 1, output: null },
		{ code: 'const bound = function () { return 1; }.bind(null);', errors: 1, output: null },
		{ code: 'const made = new function () { return 1; };', errors: 1, output: null },
		{ code: '!function () { run(); }();', errors: 1, output: null },
		{ code: '(function () { run(); })();', errors: 1, output: null },
	],
});

tester.run('quotes', plugin.rules.quotes, {
	valid: [
		'const a = \'single\';',
		'const a = "it\'s";',
		'const a = `template`;',
		'\'use strict\';',
		'"use strict";',
		'import data from \'./data.json\' with { type: "json" };',
		{ ...tsx, code: 'const a = <Card title=\'single\' />;' },
		{ ...tsx, code: 'const a = <Card title="it\'s" />;' },
	],
	invalid: [
		{ code: 'const a = "double";', errors: 1, output: 'const a = \'double\';' },
		{ code: 'const a = "line\\nbreak";', errors: 1, output: 'const a = \'line\\nbreak\';' },
		{ code: 'const a = "say \\"hi\\"";', errors: 1, output: 'const a = \'say "hi"\';' },
		{ code: 'import b from "./b";', errors: 1, output: 'import b from \'./b\';' },
		{ code: 'const a = { "key": "value" };', errors: 2, output: 'const a = { \'key\': \'value\' };' },
		{ ...ts, code: 'type Mode = "dark" | "light";', errors: 2, output: 'type Mode = \'dark\' | \'light\';' },
		{ ...tsx, code: 'const a = <Card title="double" />;', errors: 1, output: 'const a = <Card title=\'double\' />;' },
	],
});

tester.run('semi', plugin.rules.semi, {
	valid: [
		'const a = 1;',
		'let a;',
		'a = 1;',
		'function f() { return 1; }',
		'for (let i = 0; i < 3; i++) { continue; }',
		'for (const key in object) { break; }',
		'for (const item of items) { throw item; }',
		'do { work(); } while (running);',
		'import a from \'a\';',
		'const a = 1; export { a };',
		'export { a } from \'a\';',
		'export * from \'a\';',
		'export const a = 1;',
		'export default () => 1;',
		'export default function f() {}',
		'export default class {}',
		'class A { value = 1; static other = 2; method() {} }',
		'if (a) { b(); }',
		'debugger;',
		{ ...ts, code: 'type A = { a: string };' },
		{ ...ts, code: 'export type A = string;' },
		{ ...ts, code: 'interface A { a: string }' },
		{ ...ts, code: 'declare function f(): void;' },
		{ ...ts, code: 'export default interface A { a: string }' },
		{ ...ts, code: 'export = thing;' },
		{ ...ts, code: 'import fs = require(\'fs\');' },
		{ ...ts, code: 'abstract class A { abstract value: number; abstract run(): void; }' },
	],
	invalid: [
		{ code: 'const a = 1', errors: 1, output: 'const a = 1;' },
		{ code: 'let a', errors: 1, output: 'let a;' },
		{ code: 'a = 1 // trailing', errors: 1, output: 'a = 1; // trailing' },
		{ code: 'function f() { return 1 }', errors: 1, output: 'function f() { return 1; }' },
		{ code: 'function f() { throw new Error(\'x\') }', errors: 1, output: 'function f() { throw new Error(\'x\'); }' },
		{ code: 'while (a) { break }', errors: 1, output: 'while (a) { break; }' },
		{ code: 'while (a) { continue }', errors: 1, output: 'while (a) { continue; }' },
		{ code: 'do { work(); } while (running)', errors: 1, output: 'do { work(); } while (running);' },
		{ code: 'import a from \'a\'', errors: 1, output: 'import a from \'a\';' },
		{ code: 'const a = 1; export { a }', errors: 1, output: 'const a = 1; export { a };' },
		{ code: 'export { a } from \'a\'', errors: 1, output: 'export { a } from \'a\';' },
		{ code: 'export * from \'a\'', errors: 1, output: 'export * from \'a\';' },
		{ code: 'export const a = 1', errors: 1, output: 'export const a = 1;' },
		{ code: 'export default () => 1', errors: 1, output: 'export default () => 1;' },
		{ code: 'export default 5', errors: 1, output: 'export default 5;' },
		{ code: 'class A { value = 1 }', errors: 1, output: 'class A { value = 1; }' },
		{ code: 'debugger', errors: 1, output: 'debugger;' },
		{ ...ts, code: 'type A = string', errors: 1, output: 'type A = string;' },
		{ ...ts, code: 'export type A = string', errors: 1, output: 'export type A = string;' },
		{ ...ts, code: 'declare function f(): void', errors: 1, output: 'declare function f(): void;' },
		{ ...ts, code: 'export = thing', errors: 1, output: 'export = thing;' },
		{ ...ts, code: 'abstract class A { abstract value: number }', errors: 1, output: 'abstract class A { abstract value: number; }' },
		{ ...ts, code: 'abstract class A { abstract run(): void }', errors: 1, output: 'abstract class A { abstract run(): void; }' },
	],
});
