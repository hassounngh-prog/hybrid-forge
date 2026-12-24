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
  assert.equal(names.length, 9);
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

test('bundled resources referenced by skills exist on disk', () => {
  assert.ok(fs.existsSync(path.join(PACKAGE_ROOT, 'skills/tidying/scripts/root-sweep.mjs')));
  assert.ok(fs.existsSync(path.join(PACKAGE_ROOT, 'skills/tidying/references/layouts.md')));
  assert.ok(fs.existsSync(path.join(PACKAGE_ROOT, 'rules/spotlight.md')));
  assert.ok(fs.existsSync(path.join(PACKAGE_ROOT, 'THIRD_PARTY_NOTICES.md')));
});
