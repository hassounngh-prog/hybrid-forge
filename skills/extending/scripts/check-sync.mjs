#!/usr/bin/env node
/**
 * check-sync.mjs — deterministic consistency checker for a hybrid-forge repo.
 * Used by /extending after adding or modifying skills, and by the repo test suite.
 * Pure read-only checks; exit code 1 on any mismatch.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { scanRoot } from '../../tidying/scripts/root-sweep.mjs';

export function checkSync(rootDir) {
  const root = path.resolve(rootDir);
  const errors = [];
  const skillsRoot = path.join(root, 'skills');
  const names = fs.existsSync(skillsRoot)
    ? fs.readdirSync(skillsRoot, { withFileTypes: true })
      .filter((e) => e.isDirectory() && fs.existsSync(path.join(skillsRoot, e.name, 'SKILL.md')))
      .map((e) => e.name)
      .sort()
    : [];

  let totalDescChars = 0;
  // 1. Frontmatter & line caps & referenced bundled files
  for (const name of names) {
    const file = path.join(skillsRoot, name, 'SKILL.md');
    const text = fs.readFileSync(file, 'utf8');
    const fmMatch = text.match(/^---\n([\s\S]*?)\n---\n/);
    if (!fmMatch) {
      errors.push(`${name}: missing YAML frontmatter`);
      continue;
    }
    const fm = fmMatch[1];
    if (!new RegExp(`^name:\\s*${name}\\s*$`, 'm').test(fm)) errors.push(`${name}: frontmatter name does not match folder name`);
    if (!/^description:/m.test(fm)) errors.push(`${name}: missing description in frontmatter`);
    if (!/^license:\s*MIT\s*$/m.test(fm)) errors.push(`${name}: missing license: MIT in frontmatter`);
    const descMatch = fm.match(/description:\s*"([^"]*)"/) || fm.match(/description:\s*([^\n]+)/);
    totalDescChars += descMatch ? descMatch[1].length : 0;
    if (descMatch && descMatch[1].length > 200) errors.push(`${name}: description ${descMatch[1].length} chars exceeds 200-char budget`);
    const dmiMatch = fm.match(/disable-model-invocation:\s*(true|false)/);
    const isUserInvoked = dmiMatch ? dmiMatch[1] === 'true' : false;
    const openaiYamlPath = path.join(skillsRoot, name, 'agents/openai.yaml');
    if (isUserInvoked) {
      if (!fs.existsSync(openaiYamlPath)) errors.push(`${name}: disable-model-invocation true but missing agents/openai.yaml`);
      else if (!fs.readFileSync(openaiYamlPath, 'utf8').includes('allow_implicit_invocation: false')) errors.push(`${name}: agents/openai.yaml missing allow_implicit_invocation: false`);
    }
    const lineCount = text.split('\n').length;
    if (lineCount > 220) errors.push(`${name}: SKILL.md too long (${lineCount} lines > 220)`);

    // Bundled relative references like references/foo.md or scripts/bar.mjs
    const relRefs = new Set([
      ...[...text.matchAll(/(?<![\w/.])references\/[\w.-]+\.(?:md|json|ts|mjs)/g)].map((m) => m[0]),
      ...[...text.matchAll(/(?<![\w/.])scripts\/[\w.-]+\.mjs/g)].map((m) => m[0]),
    ]);
    for (const ref of relRefs) {
      const target = path.join(skillsRoot, name, ref);
      if (!fs.existsSync(target)) {
        errors.push(`${name}: references missing file ${ref}`);
      } else if (ref.startsWith('scripts/') && !(fs.statSync(target).mode & 0o111)) {
        errors.push(`${name}: script ${ref} is not executable (chmod +x)`);
      }
    }
  }

  // 2. README skill table sync (rows formatted as: | **`/name`** | ... |)
  const readmePath = path.join(root, 'README.md');
  if (!fs.existsSync(readmePath)) {
    errors.push('README.md missing');
  } else {
    const readme = fs.readFileSync(readmePath, 'utf8');
    const rows = [...readme.matchAll(/\|\s*\*\*`\/([a-z0-9-]+)`\*\*\s*\|/g)].map((m) => m[1]);
    const rowSet = new Set(rows);
    for (const n of names) if (!rowSet.has(n)) errors.push(`README.md skill table missing /${n}`);
    for (const r of rowSet) if (!names.includes(r)) errors.push(`README.md skill table lists stale /${r} (no skills/${r}/SKILL.md)`);
    if (rowSet.size !== rows.length) errors.push('README.md skill table has duplicate rows');
  }

  // 3. Spotlight routing mentions each skill by name
  const spotlightPath = path.join(root, 'rules', 'spotlight.md');
  const spotlight = fs.existsSync(spotlightPath) ? fs.readFileSync(spotlightPath, 'utf8') : '';
  for (const n of names) {
    if (!new RegExp(`(?<![\\w-])${n}(?![\\w-])`).test(spotlight)) {
      errors.push(`rules/spotlight.md does not mention or route skill "${n}"`);
    }
  }

  // 4. Repo root hygiene (our own repo must pass our own scanner)
  const sweep = scanRoot(root);
  for (const issue of sweep.issues.filter((i) => i.severity === 'high' || i.severity === 'medium')) {
    errors.push(`root-sweep [${issue.severity}] ${issue.item}: ${issue.code}`);
  }

  if (spotlight.length > 4500) {
    errors.push(`rules/spotlight.md exceeds 4500-char per-turn token budget`);
  }
  if (totalDescChars > 2600) {
    errors.push(`Total skill description chars ${totalDescChars} exceeds 2600 budget`);
  }
  return { ok: errors.length === 0, skillCount: names.length, skills: names, errors };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const rIdx = args.indexOf('--root');
  const root = rIdx !== -1 ? args[rIdx + 1] : process.cwd();
  const result = checkSync(root);
  if (result.ok) {
    console.log(`Sync OK — ${result.skillCount} skills consistent (frontmatter, README table, spotlight routing, bundled files, clean root).`);
  } else {
    console.log(`Sync FAIL — ${result.errors.length} issue(s):`);
    for (const e of result.errors) console.log(`  - ${e}`);
    process.exitCode = 1;
  }
}
