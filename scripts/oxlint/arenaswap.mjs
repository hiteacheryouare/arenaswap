const quirkMarker = 'Quirk:';

const directivePatterns = [
	/^(oxlint|eslint)-(disable|enable)/,
	/^@ts-(expect-error|ignore|check|nocheck)/,
	/^\/\s*<reference /,
	/^[@#]__(PURE|NO_SIDE_EFFECTS)__/,
	/^@vite-ignore/,
	/^@(vitest|jest)-environment /,
	/^prettier-ignore/,
	/^(istanbul|c8|v8) ignore/,
	/^#(end)?region/,
	/^@generated\b/,
];

const legalPatterns = [/^!/, /@license\b/, /SPDX-License-Identifier:/];

const plainJsFile = /\.[cm]?jsx?$/;

const stripBlockStars = (value) => value
	.split('\n')
	.map((line) => line.replace(/^\s*\*+\s?/, ''))
	.join('\n')
	.trim();

const isJsDoc = (comment) => comment.type === 'Block' && comment.value.startsWith('*');

const isDirective = (text) => directivePatterns.some((pattern) => pattern.test(text));

const isLegal = (comment) => comment.type === 'Block' && legalPatterns.some((pattern) => pattern.test(comment.value));

const isJsDocTypeAnnotation = (comment, filename) => isJsDoc(comment)
	&& plainJsFile.test(filename)
	&& stripBlockStars(comment.value).startsWith('@');

const continuesGroup = (previous, comment, text) => previous.type === 'Line'
	&& comment.type === 'Line'
	&& comment.loc.start.line === previous.loc.end.line + 1
	&& comment.loc.start.column === previous.loc.start.column
	&& text.slice(previous.range[1], comment.range[0]).trim() === '';

const groupComments = (comments, text) => {
	const groups = [];
	for (const comment of comments) {
		const group = groups.at(-1);
		if (group && continuesGroup(group.at(-1), comment, text)) {
			group.push(comment);
		} else {
			groups.push([comment]);
		}
	}
	return groups;
};

const noComments = {
	meta: {
		type: 'suggestion',
		docs: { description: 'Ban prose comments unless they start with `Quirk:`.' },
		schema: [{
			type: 'object',
			properties: { allowJsDoc: { type: 'boolean' } },
			additionalProperties: false,
		}],
	},
	create: (context) => {
		const { allowJsDoc = false } = context.options[0] ?? {};
		const { sourceCode, filename } = context;

		const isAllowed = (comment) => {
			const text = comment.type === 'Block' ? stripBlockStars(comment.value) : comment.value.trim();
			return text.startsWith(quirkMarker)
				|| isDirective(text)
				|| isLegal(comment)
				|| isJsDocTypeAnnotation(comment, filename)
				|| (allowJsDoc && isJsDoc(comment));
		};

		return {
			Program: () => {
				const lineDirectives = sourceCode.getAllComments().filter((comment) => {
					return comment.type === 'Line' && isDirective(comment.value.trim());
				});
				const prose = sourceCode.getAllComments().filter((comment) => !lineDirectives.includes(comment));
				for (const group of groupComments(prose, sourceCode.text)) {
					if (isAllowed(group[0])) {
						continue;
					}
					context.report({
						loc: { start: group[0].loc.start, end: group.at(-1).loc.end },
						message: `Make the code explain itself. Keep a comment only for a platform, feed or vendor quirk the code can't express, and start it with \`${quirkMarker}\`.`,
					});
				}
			},
		};
	},
};

const isThisParameter = (parameter) => parameter.type === 'TSThisParameter'
	|| (parameter.type === 'Identifier' && parameter.name === 'this');

const isMethodFunction = (node) => node.parent.type === 'MethodDefinition'
	|| node.parent.type === 'TSAbstractMethodDefinition'
	|| (node.parent.type === 'Property' && (node.parent.method || node.parent.kind !== 'init'));

const isPropertyName = (node) => (node.parent.type === 'MemberExpression' && node.parent.property === node && !node.parent.computed)
	|| (node.parent.type === 'Property' && node.parent.key === node && !node.parent.computed);

const siblingStatements = (node) => {
	const container = node.parent.type === 'ExportNamedDeclaration' || node.parent.type === 'ExportDefaultDeclaration'
		? node.parent.parent
		: node.parent;
	return (container.body?.body ?? container.body ?? []).map((statement) => statement.declaration ?? statement);
};

const hasOverloadSignatures = (node) => node.id !== null
	&& node.type === 'FunctionDeclaration'
	&& siblingStatements(node).some((statement) => statement.type === 'TSDeclareFunction' && statement.id?.name === node.id.name);

const sitsWhereArrowParses = (node) => {
	const { parent } = node;
	switch (parent.type) {
		case 'VariableDeclarator':
			return parent.init === node;
		case 'CallExpression':
		case 'NewExpression':
			return parent.arguments.includes(node);
		case 'Property':
			return parent.value === node;
		case 'AssignmentExpression':
			return parent.right === node;
		case 'ConditionalExpression':
			return parent.test !== node;
		case 'ReturnStatement':
		case 'ArrayExpression':
		case 'ArrowFunctionExpression':
			return true;
		default:
			return false;
	}
};

const canBecomeArrow = (node, needsOwnThis) => node.type === 'FunctionExpression'
	&& sitsWhereArrowParses(node)
	&& node.id === null
	&& !needsOwnThis
	&& !node.generator
	&& !node.typeParameters;

const noFunctionKeyword = {
	meta: {
		type: 'suggestion',
		fixable: 'code',
		docs: { description: 'Write functions as arrow functions. Keep `function` for generators and functions that need their own `this`.' },
		schema: [],
	},
	create: (context) => {
		const { sourceCode } = context;
		const scopes = [];

		const markOwnThis = () => {
			if (scopes.length > 0) {
				scopes.at(-1).needsOwnThis = true;
			}
		};

		const enter = (node) => {
			const hasThisParameter = Boolean(node.thisParam) || node.params.some(isThisParameter);
			scopes.push({ needsOwnThis: hasThisParameter });
		};

		const exit = (node) => {
			const { needsOwnThis } = scopes.pop();
			if (node.generator || needsOwnThis || isMethodFunction(node) || hasOverloadSignatures(node)) {
				return;
			}
			context.report({
				node,
				message: 'Write this as an arrow function. `function` is only for generators and functions that need their own `this`.',
				fix: canBecomeArrow(node, needsOwnThis)
					? (fixer) => {
						const keyword = sourceCode.getTokens(node).find((token) => token.value === 'function');
						const afterKeyword = sourceCode.getTokenAfter(keyword);
						const brace = sourceCode.getFirstToken(node.body);
						const beforeBrace = sourceCode.getTokenBefore(brace);
						const removeKeyword = fixer.removeRange([keyword.range[0], afterKeyword.range[0]]);
						if (beforeBrace.loc.end.line !== brace.loc.start.line) {
							return [removeKeyword, fixer.insertTextAfter(beforeBrace, ' =>')];
						}
						const spaced = /\s/.test(sourceCode.text[brace.range[0] - 1]);
						return [removeKeyword, fixer.insertTextBefore(brace, spaced ? '=> ' : ' => ')];
					}
					: null,
			});
		};

		return {
			FunctionDeclaration: enter,
			'FunctionDeclaration:exit': exit,
			FunctionExpression: enter,
			'FunctionExpression:exit': exit,
			ThisExpression: markOwnThis,
			MetaProperty: (node) => {
				if (node.meta.name === 'new') {
					markOwnThis();
				}
			},
			Identifier: (node) => {
				if (node.name === 'arguments' && !isPropertyName(node)) {
					markOwnThis();
				}
			},
		};
	},
};

const isDoubleQuoted = (node, raw) => raw.startsWith('"')
	&& !raw.includes('\'')
	&& node.parent.type !== 'ImportAttribute'
	&& !(node.parent.type === 'ExpressionStatement' && node.parent.directive);

const quotes = {
	meta: {
		type: 'suggestion',
		fixable: 'code',
		docs: { description: 'Use single quotes for strings, including JSX attributes.' },
		schema: [],
	},
	create: (context) => ({
		Literal: (node) => {
			if (typeof node.value !== 'string') {
				return;
			}
			const raw = context.sourceCode.getText(node);
			if (!isDoubleQuoted(node, raw)) {
				return;
			}
			context.report({
				node,
				message: 'Use single quotes.',
				fix: (fixer) => {
					const body = raw.slice(1, -1);
					const unescaped = node.parent.type === 'JSXAttribute' ? body : body.replaceAll('\\"', '"');
					return fixer.replaceText(node, `'${unescaped}'`);
				},
			});
		},
	}),
};

const alwaysTerminated = new Set([
	'ExpressionStatement',
	'ReturnStatement',
	'ThrowStatement',
	'BreakStatement',
	'ContinueStatement',
	'DebuggerStatement',
	'DoWhileStatement',
	'ImportDeclaration',
	'ExportAllDeclaration',
	'TSTypeAliasDeclaration',
	'TSImportEqualsDeclaration',
	'TSExportAssignment',
	'TSNamespaceExportDeclaration',
	'TSDeclareFunction',
	'PropertyDefinition',
	'AccessorProperty',
	'TSAbstractPropertyDefinition',
	'TSAbstractAccessorProperty',
	'TSAbstractMethodDefinition',
]);

const blockExportDefaults = new Set(['FunctionDeclaration', 'ClassDeclaration', 'TSInterfaceDeclaration']);

const isLoopHead = (node) => (node.parent.type === 'ForStatement' && node.parent.init === node)
	|| ((node.parent.type === 'ForInStatement' || node.parent.type === 'ForOfStatement') && node.parent.left === node);

const needsSemicolon = (node) => {
	switch (node.type) {
		case 'VariableDeclaration':
			return !isLoopHead(node);
		case 'ExportNamedDeclaration':
			return !node.declaration;
		case 'ExportDefaultDeclaration':
			return !blockExportDefaults.has(node.declaration.type);
		default:
			return alwaysTerminated.has(node.type);
	}
};

const semi = {
	meta: {
		type: 'suggestion',
		fixable: 'code',
		docs: { description: 'End statements with a semicolon.' },
		schema: [],
	},
	create: (context) => {
		const { sourceCode } = context;
		const check = (node) => {
			if (!needsSemicolon(node)) {
				return;
			}
			const last = sourceCode.getLastToken(node);
			if (last.value === ';') {
				return;
			}
			context.report({
				loc: last.loc,
				message: 'Missing semicolon.',
				fix: (fixer) => fixer.insertTextAfter(last, ';'),
			});
		};
		return Object.fromEntries([
			...alwaysTerminated,
			'VariableDeclaration',
			'ExportNamedDeclaration',
			'ExportDefaultDeclaration',
		].map((type) => [type, check]));
	},
};

export default {
	meta: { name: 'arenaswap' },
	rules: {
		'no-comments': noComments,
		'no-function-keyword': noFunctionKeyword,
		quotes,
		semi,
	},
};
