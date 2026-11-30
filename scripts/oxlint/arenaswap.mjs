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

export default {
	meta: { name: 'arenaswap' },
	rules: { 'no-comments': noComments },
};
