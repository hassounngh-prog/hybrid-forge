import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PACKAGE_ROOT, listSkillNames } from '../cli/installer.mjs';

function frontmatter(text) {
  assert.ok(text.startsWith('---\n'), 'missing opening frontmatter delimiter');
  const end = text.indexOf('\n---\n', 4);
  assert.ok(end !== -1, 'missing closing frontmatter delimiter');
  return text.slice(4, end);
}

test('every skill has valid frontmatter matching its folder name and stays concise', () => {
  const names = listSkillNames();
  assert.equal(names.length, 10);
  for (const name of names) {
    const file = path.join(PACKAGE_ROOT, 'skills', name, 'SKILL.md');
    const text = fs.readFileSync(file, 'utf8');
    const fm = frontmatter(text);
    assert.ok(new RegExp(`^name:\\s*${name}\\s*$`, 'm').test(fm), `name mismatch in ${name}`);
    assert.ok(/^description:/m.test(fm), `missing description in ${name}`);
    assert.ok(/^license:\s*MIT\s*$/m.test(fm), `missing license MIT in ${name}`);
    const lines = text.split('\n').length;
    assert.ok(lines <= 220, `${name}/SKILL.md too long (${lines} lines)`);
  }
});

test('spotlight toggle is manual-only; pipeline skills are model-invocable', () => {
  const spot = fs.readFileSync(path.join(PACKAGE_ROOT, 'skills/spotlight/SKILL.md'), 'utf8');
  assert.ok(/disable-model-invocation:\s*true/.test(frontmatter(spot)));

  for (const name of listSkillNames().filter((n) => n !== 'spotlight')) {
    const text = fs.readFileSync(path.join(PACKAGE_ROOT, 'skills', name, 'SKILL.md'), 'utf8');
    assert.ok(!/disable-model-invocation:\s*true/.test(frontmatter(text)), `${name} must be model-invocable for automation`);
  }
});

test('no dangling skill references or legacy slash commands survive renames', () => {
  const valid = new Set(listSkillNames());
  const files = [
    ...listSkillNames().map((n) => path.join(PACKAGE_ROOT, 'skills', n, 'SKILL.md')),
    path.join(PACKAGE_ROOT, 'rules/spotlight.md'),
    path.join(PACKAGE_ROOT, 'README.md'),
    path.join(PACKAGE_ROOT, 'docs/guide.md'),
    path.join(PACKAGE_ROOT, 'cli/bin.mjs'),
  ];
  const legacySlash = /(?<![\w-])\/(grilling|chopping|hammering|wrapping)(?![\w-])/;
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    assert.ok(!legacySlash.test(text), `legacy slash command left in ${path.basename(file)}`);

    // Check explicit Skill tool calls like Skill tool with "x"
    for (const m of text.matchAll(/Skill tool (?:with|for)?\s*["'`]([\w-]+)["'`]/g)) {
      assert.ok(valid.has(m[1]), `unknown skill "${m[1]}" invoked in ${file}`);
    }
  }
});

test('braining never exceeds 4 options per question in its picker instructions', () => {
  const text = fs.readFileSync(path.join(PACKAGE_ROOT, 'skills/braining/SKILL.md'), 'utf8');
  assert.ok(text.includes('maxItems: 4'));
  assert.ok(!text.includes('2–4 real choices**\n'));
  assert.ok(text.includes('Worth-asking filter'));
});

test('bundled resources referenced by skills exist on disk', () => {
  assert.ok(fs.existsSync(path.join(PACKAGE_ROOT, 'skills/tidying/scripts/root-sweep.mjs')));
  assert.ok(fs.existsSync(path.join(PACKAGE_ROOT, 'skills/tidying/references/layouts.md')));
  assert.ok(fs.existsSync(path.join(PACKAGE_ROOT, 'skills/slicing/scripts/slice-brief.mjs')));
  assert.ok(fs.statSync(path.join(PACKAGE_ROOT, 'skills/slicing/scripts/slice-brief.mjs')).mode & 0o111, 'slice-brief must be executable');
  assert.ok(fs.existsSync(path.join(PACKAGE_ROOT, 'skills/braining/references/memory-templates.md')));
  assert.ok(fs.existsSync(path.join(PACKAGE_ROOT, 'skills/braining/references/oss-research.md')));
  assert.ok(fs.existsSync(path.join(PACKAGE_ROOT, 'skills/braining/scripts/oss-research.mjs')));
  assert.ok(fs.statSync(path.join(PACKAGE_ROOT, 'skills/braining/scripts/oss-research.mjs')).mode & 0o111, 'oss-research script must be executable');
  assert.ok(fs.existsSync(path.join(PACKAGE_ROOT, 'skills/swarming/references/worker-contract.md')));
  assert.ok(fs.existsSync(path.join(PACKAGE_ROOT, 'skills/braining/references/miracle-mode.md')));
  assert.ok(fs.existsSync(path.join(PACKAGE_ROOT, 'rules/spotlight.md')));
  assert.ok(fs.existsSync(path.join(PACKAGE_ROOT, 'THIRD_PARTY_NOTICES.md')));
});

test('swarming has 3 modes, named workers, disjoint writes, and boss-only memory writes', () => {
  const text = fs.readFileSync(path.join(PACKAGE_ROOT, 'skills/swarming/SKILL.md'), 'utf8');
  for (const m of ['lite', 'medium', 'full']) assert.ok(text.includes(m), `missing mode ${m}`);
  assert.ok(text.includes('worker-contract.md'));
  assert.ok(text.includes('Touches'));
  assert.ok(text.includes('Only Boss writes shared memory'));
  assert.ok(text.includes('Never fake parallelism'));
  assert.ok(text.includes('.forge/tmp/swarm/'));
});

test('braining auto-selects modes and loads miracle-mode reference on demand', () => {
  const braining = fs.readFileSync(path.join(PACKAGE_ROOT, 'skills/braining/SKILL.md'), 'utf8');
  for (const term of ['Normal Grill mode', 'Miracle Map', 'references/miracle-mode.md', 'operating system from scratch', '--miracle', '--no-miracle']) {
    assert.ok(braining.includes(term), `braining missing ${term}`);
  }
  const miracle = fs.readFileSync(path.join(PACKAGE_ROOT, 'skills/braining/references/miracle-mode.md'), 'utf8');
  for (const term of ["Plan, don't do", 'Fog of war', 'Not yet specified', 'Out of scope', 'Status: claimed', '.forge/miracle/', 'anti-loop']) {
    assert.ok(miracle.toLowerCase().includes(term.toLowerCase()), `miracle-mode missing ${term}`);
  }
});
