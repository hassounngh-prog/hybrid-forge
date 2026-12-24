import { PACKAGE_ROOT } from '../cli/installer.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildBrief } from '../skills/slicing/scripts/slice-brief.mjs';

function makeProject() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hybrid-forge-mem-'));
  fs.mkdirSync(path.join(root, '.forge', 'plans'), { recursive: true });
  fs.writeFileSync(path.join(root, '.forge/plans/old-feature.md'), '### Slice 1: unrelated\n- Done: no\n');
  fs.writeFileSync(
    path.join(root, '.forge/plans/invoice.md'),
    [
      '# Invoice feature',
      '',
      '## Locked decisions',
      '- Currency: EUR — user in Berlin',
      '',
      '## Build plan',
      'Status: 1 of 4 slices done',
      '',
      '### Slice 1: Client model',
      '- Goal: create clients table',
      '- Depends on: none',
      '- Verify: npm test -- client',
      '- Done: yes',
      '',
      '### Slice 2: Invoice create API',
      '- Goal: POST /invoices with validation',
      '- Depends on: 1',
      '- Verify: npm test -- invoice',
      '- Done: no',
      '',
      '### Slice 3: Invoice PDF preview page',
      '- Goal: render printable invoice preview',
      '- Depends on: none',
      '- Verify: build passes',
      '- Done: no',
      '',
      '### Slice 4: Email PDF button',
      '- Goal: send PDF via email',
      '- Depends on: 2, 3',
      '- Verify: e2e email test',
      '- Done: no',
      '',
    ].join('\n'),
  );
  fs.writeFileSync(
    path.join(root, '.forge/now.md'),
    '# Now\nPlan: .forge/plans/invoice.md\nSlice: 2 of 4 (1 done)\nStatus: building\nBlockers:\n- SMTP key missing\n',
  );
  fs.writeFileSync(
    path.join(root, '.forge/decisions.md'),
    '# Decisions\n- D-01: SQLite file DB — zero server\n- D-02: Old choice (superseded by D-03)\n- D-03: Resend for email — cheap API\n',
  );
  return root;
}

test('slice-brief --next picks active plan from now.md and outputs ONLY target slice', () => {
  const root = makeProject();
  try {
    const out = buildBrief(root, { sliceNumber: null });
    assert.ok(out.includes('SLICE 2 of 4 (1/4 already done) — Invoice create API'));
    assert.ok(out.includes('POST /invoices with validation'));
    assert.ok(!out.includes('Client model'), 'done slice leaked into brief');
    assert.ok(!out.includes('render printable invoice preview'), 'later slice body leaked into brief');
    assert.ok(!out.includes('unrelated'), 'wrong plan file chosen despite now.md');
    assert.ok(out.includes('Currency: EUR'), 'locked plan decisions missing');
    assert.ok(out.includes('D-01: SQLite'), 'project decisions missing');
    assert.ok(!out.includes('D-02: Old choice'), 'superseded decision included');
    assert.ok(out.includes('SMTP key missing'), 'blockers missing');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('slice-brief explicit number, --status, and --frontier compute exact step state', () => {
  const root = makeProject();
  try {
    const s3 = buildBrief(root, { sliceNumber: 3 });
    assert.ok(s3.includes('SLICE 3 of 4'));
    assert.ok(s3.includes('render printable invoice preview'));

    const status = buildBrief(root, { status: true });
    assert.ok(status.includes('Slice 2 of 4 (1/4 done)'));
    assert.ok(status.includes('Next: Invoice create API'));

    // Frontier: slice 2 (dep 1 done) and slice 3 (dep none) are ready; slice 4 (deps 2,3 open) is not
    const frontier = buildBrief(root, { frontier: true, status: true });
    assert.ok(frontier.includes('ready slice numbers: 2 (Invoice create API), 3 (Invoice PDF preview page)'), frontier);
    assert.ok(!frontier.includes('4 (Email PDF button)'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('memory templates exist and respect hard line caps', () => {
  const t = fs.readFileSync(path.join(PACKAGE_ROOT, 'skills/braining/references/memory-templates.md'), 'utf8');
  assert.ok(t.includes('HARD MAX 35 lines'));
  assert.ok(t.includes('HARD MAX 40 lines'));
  assert.ok(t.includes('Never store secret values'));
});
