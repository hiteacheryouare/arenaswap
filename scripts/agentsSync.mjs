import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { parse } from 'yaml';

const root = join(import.meta.dirname, '..');
const sourceDir = join(root, '.agents', 'agents');
const claudeDir = join(root, '.claude', 'agents');
const codexDir = join(root, '.codex', 'agents');
const marker = 'Generated from .agents/agents/';
const reasoningEffortByModel = { opus: 'high', sonnet: 'medium', haiku: 'low' };
const checkOnly = process.argv.includes('--check');

const normalize = (text) => text.replaceAll('\r\n', '\n');

const listFiles = async (dir) => {
	const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
	return entries.filter((entry) => entry.isFile()).map((entry) => entry.name);
};

const readAgent = async (file) => {
	const text = normalize(await readFile(join(sourceDir, file), 'utf8'));
	const match = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
	if (!match) {
		throw new Error(`.agents/agents/${file} has no frontmatter.`);
	}
	const [, frontmatter, body] = match;
	const meta = parse(frontmatter);
	if (!meta?.name || !meta?.description) {
		throw new Error(`.agents/agents/${file} needs a name and a description.`);
	}
	if (`${meta.name}.md` !== file) {
		throw new Error(`.agents/agents/${file} is named "${meta.name}". Rename the file or the agent so they match.`);
	}
	if (body.includes('\'\'\'')) {
		throw new Error(`.agents/agents/${file} contains ''' , which can't be written into a TOML literal string.`);
	}
	return { meta, frontmatter, body: body.trim() };
};

const banner = (name) => `${marker}${name}.md by \`npm run agents:sync\`. Edit that file, not this one.`;

const toClaude = ({ meta, frontmatter, body }) => ['---', `# ${banner(meta.name)}`, frontmatter, '---', '', body, ''].join('\n').replaceAll('\n', '\r\n');

const toCodex = ({ meta, body }) => {
	const effort = reasoningEffortByModel[meta.model];
	return [
		`# ${banner(meta.name)}`,
		`name = ${JSON.stringify(meta.name)}`,
		`description = ${JSON.stringify(meta.description)}`,
		...(effort ? [`model_reasoning_effort = ${JSON.stringify(effort)}`] : []),
		'developer_instructions = \'\'\'',
		body,
		'\'\'\'',
		'',
	].join('\n');
};

const expected = new Map();
for (const file of (await listFiles(sourceDir)).filter((name) => name.endsWith('.md'))) {
	const agent = await readAgent(file);
	expected.set(join(claudeDir, `${agent.meta.name}.md`), toClaude(agent));
	expected.set(join(codexDir, `${agent.meta.name}.toml`), toCodex(agent));
}

const stale = [];
for (const dir of [claudeDir, codexDir]) {
	for (const name of await listFiles(dir)) {
		const path = join(dir, name);
		if (!expected.has(path) && (await readFile(path, 'utf8')).includes(marker)) {
			stale.push(path);
		}
	}
}

const drifted = [];
for (const [path, content] of expected) {
	const current = await readFile(path, 'utf8').catch(() => null);
	if (current === null || normalize(current) !== normalize(content)) {
		drifted.push(path);
	}
}

const show = (paths) => paths.map((path) => `  ${relative(root, path)}`).join('\n');

if (checkOnly) {
	if (drifted.length || stale.length) {
		console.error(`Generated agent files are out of date. Run \`npm run agents:sync\`.\n${show([...drifted, ...stale])}`);
		process.exitCode = 1;
	}
} else {
	await mkdir(claudeDir, { recursive: true });
	await mkdir(codexDir, { recursive: true });
	await Promise.all(drifted.map((path) => writeFile(path, expected.get(path))));
	await Promise.all(stale.map((path) => rm(path)));
	console.log(`Synced ${expected.size / 2} agents: ${drifted.length} files written, ${stale.length} removed.`);
}
