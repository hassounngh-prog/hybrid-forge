import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { evaluateToolCall, redactSecrets } from '../skills/evolving/scripts/safety-shield.mjs';
import { recordSignal, loadLedger } from '../skills/evolving/scripts/evolve-ledger.mjs';
import { parseEnvFile, formatEnvFile, checkSpecVars, upsertExample, ensureGitignoreEnv } from '../skills/braining/scripts/setup-wizard.mjs';
import { pickChecks } from '../skills/weeding/scripts/verify-boot.mjs';
import { buildBrief } from '../skills/slicing/scripts/slice-brief.mjs';
import { PACKAGE_ROOT } from '../cli/installer.mjs';

const SAFETY_SCRIPT = path.join(PACKAGE_ROOT, 'skills/evolving/scripts/safety-shield.mjs');
const WIZARD_SCRIPT = path.join(PACKAGE_ROOT, 'skills/braining/scripts/setup-wizard.mjs');
const VERIFY_SCRIPT = path.join(PACKAGE_ROOT, 'skills/weeding/scripts/verify-boot.mjs');
const SLICE_SCRIPT = path.join(PACKAGE_ROOT, 'skills/slicing/scripts/slice-brief.mjs');

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'hf-safety-'));
}

test('safety-shield blocks destructive git/db/rm and secret reads, allows safe commands', () => {
  const bashBlocked = [
    'git push --force origin main',
    'git push -f',
    'git push origin :feature',
    'git reset --hard HEAD~1',
    'git clean -fd',
    'git checkout .',
    'prisma migrate reset --force',
    'prisma db push --accept-data-loss',
    'supabase db reset',
    'psql "$DATABASE_URL" -c "DROP DATABASE prod"',
    'mysql -e "TRUNCATE TABLE users"',
    'rm -rf /',
    'cat .env',
    'cat .env.local',
    'printenv',
  ];
  for (const cmd of bashBlocked) {
    const r = evaluateToolCall({ tool_name: 'Bash', tool_input: { command: cmd } });
    assert.equal(r.block, true, `expected BLOCK for: ${cmd}`);
  }

  const bashAllowed = [
    'npm test',
    'git status',
    'git commit -m "slice 1"',
    'git push origin feature-branch',
    'cat .env.example',
    'cat .forge/now.md',
    'npx prisma migrate dev --name add_users',
    'node -e "console.log(process.env.PORT)"',
  ];
  for (const cmd of bashAllowed) {
    assert.equal(evaluateToolCall({ tool_name: 'Bash', tool_input: { command: cmd } }).block, false, `expected ALLOW for: ${cmd}`);
  }

  // Human-approved override unblocks destructive git/db but NEVER secret printing
  assert.equal(evaluateToolCall({ tool_name: 'Bash', tool_input: { command: 'ALLOW_DESTRUCTIVE=1 prisma migrate reset --force' } }).block, false);
  assert.equal(evaluateToolCall({ tool_name: 'Bash', tool_input: { command: 'ALLOW_DESTRUCTIVE=1 cat .env' } }).block, true);

  // Read guard
  assert.equal(evaluateToolCall({ tool_name: 'Read', tool_input: { file_path: '/app/.env' } }).block, true);
  assert.equal(evaluateToolCall({ tool_name: 'Read', tool_input: { file_path: '/app/.env.production' } }).block, true);
  assert.equal(evaluateToolCall({ tool_name: 'Read', tool_input: { file_path: '/app/id_rsa' } }).block, true);
  assert.equal(evaluateToolCall({ tool_name: 'Read', tool_input: { file_path: '/app/cert.pem' } }).block, true);
  assert.equal(evaluateToolCall({ tool_name: 'Read', tool_input: { file_path: '/app/.env.example' } }).block, false);

  // Guard-file self-edit protection
  assert.equal(evaluateToolCall({ tool_name: 'Edit', tool_input: { file_path: '/x/skills/evolving/scripts/safety-shield.mjs' } }).block, true);
  assert.equal(evaluateToolCall({ tool_name: 'Write', tool_input: { file_path: '/proj/.claude/settings.json' } }).block, true);
  assert.equal(evaluateToolCall({ tool_name: 'Write', tool_input: { file_path: '/proj/.forge/evolution-guards.json' } }).block, true);
  assert.equal(evaluateToolCall({ tool_name: 'Edit', tool_input: { file_path: '/proj/src/app.ts' } }).block, false);

  // Real subprocess protocol check (exit 2 + stderr on block; exit 0 + empty on pass)
  const p1 = spawnSync('node', [SAFETY_SCRIPT], { input: JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'git reset --hard' } }), encoding: 'utf8' });
  assert.equal(p1.status, 2);
  assert.ok(p1.stderr.includes('BLOCKED'));
  const p2 = spawnSync('node', [SAFETY_SCRIPT], { input: JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'npm test' } }), encoding: 'utf8' });
  assert.equal(p2.status, 0);
  assert.equal(p2.stdout, '');
});

test('redactSecrets and evolve ledger never persist API keys or DB passwords', () => {
  const dir = tmp();
  try {
    const secretSample = 'Error connecting postgres://admin:myPassw0rd99@db.example.com:5432/app Authorization: Bearer tokensecret1234567890 sk-abcdefghij1234567890';
    const ledger = loadLedger(dir);
    const { entry } = recordSignal(ledger, { type: 'bash-fail', signature: 'cmd with key sk-abcdefghij1234567890', sample: secretSample, cwd: dir });
    const onDisk = JSON.stringify(ledger.entries) + entry.signature + entry.sample;
    for (const leaked of ['myPassw0rd99', 'tokensecret1234567890', 'sk-abcdefghij1234567890']) {
      assert.ok(!onDisk.includes(leaked), `leaked secret: ${leaked}`);
    }
    assert.ok(entry.signature.includes('<REDACTED>'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('setup-wizard merges .env safely, validates --check without ever printing secret values', () => {
  const dir = tmp();
  try {
    const spec = {
      vars: [
        { name: 'STRIPE_SECRET_KEY', label: 'Stripe key', secret: true, pattern: '^sk_', example: 'sk_test_example' },
        { name: 'PUBLIC_URL', label: 'Site URL', secret: false, example: 'http://localhost:3000' },
      ],
    };
    const specPath = path.join(dir, 'wizard.json');
    fs.writeFileSync(specPath, JSON.stringify(spec));

    // Pattern mismatch reported as invalid, not missing
    fs.writeFileSync(path.join(dir, '.env'), 'STRIPE_SECRET_KEY=wrong_prefix\nPUBLIC_URL=http://x\n');
    const bad = checkSpecVars(spec, parseEnvFile(fs.readFileSync(path.join(dir, '.env'), 'utf8')));
    assert.deepEqual(bad.invalid, ['STRIPE_SECRET_KEY']);
    assert.deepEqual(bad.missing, []);

    // Real CLI --check with valid secret -> ok, never prints the secret value
    const realKey = 'sk_live_THIS_IS_SECRET_9876543210';
    fs.writeFileSync(path.join(dir, '.env'), formatEnvFile({ STRIPE_SECRET_KEY: realKey, PUBLIC_URL: 'http://localhost:3000' }));
    const p = spawnSync('node', [WIZARD_SCRIPT, '--check', '--spec', specPath, '--root', dir], { encoding: 'utf8' });
    assert.equal(p.status, 0);
    assert.ok(p.stdout.includes('SETUP OK'));
    assert.ok(!p.stdout.includes(realKey) && !p.stderr.includes(realKey));

    // Example file has NO secret values, gitignore protected
    upsertExample(path.join(dir, '.env.example'), spec);
    const ex = fs.readFileSync(path.join(dir, '.env.example'), 'utf8');
    assert.ok(ex.includes('STRIPE_SECRET_KEY=\n') && !ex.includes('sk_test_example'));
    assert.ok(ex.includes('PUBLIC_URL=http://localhost:3000'));
    ensureGitignoreEnv(dir);
    const gi = fs.readFileSync(path.join(dir, '.gitignore'), 'utf8');
    assert.ok(gi.includes('.env') && gi.includes('!.env.example'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('verify-boot runs checks and live-boots an HTTP server cleanly', async () => {
  assert.deepEqual(pickChecks({ scripts: { typecheck: 'tsc', test: 'vitest', build: 'next build' } }).map((c) => c.label), ['typecheck', 'test', 'build']);

  // Failing test script -> exit 1
  const badDir = tmp();
  fs.writeFileSync(path.join(badDir, 'package.json'), JSON.stringify({ scripts: { test: 'node -e "process.exit(3)"' } }));
  const badRun = spawnSync('node', [VERIFY_SCRIPT, '--root', badDir], { encoding: 'utf8' });
  assert.equal(badRun.status, 1);
  assert.ok(badRun.stdout.includes('VERIFY FAILED'));
  fs.rmSync(badDir, { recursive: true, force: true });

  // Real tiny HTTP server boot check (no --test needed)
  const okDir = tmp();
  fs.mkdirSync(path.join(okDir, 'server'), { recursive: true });
  fs.writeFileSync(path.join(okDir, 'server/app.mjs'), `import http from 'node:http'; http.createServer((q,s)=>{s.writeHead(200);s.end('ok')}).listen(process.env.PORT||0, '127.0.0.1');`);
  fs.writeFileSync(path.join(okDir, 'package.json'), JSON.stringify({ type: 'module', scripts: { test: 'node -e "process.exit(0)"', start: 'node server/app.mjs' } }));
  const okRun = spawnSync('node', [VERIFY_SCRIPT, '--root', okDir, '--boot', '--port', '43871', '--timeout', '10000'], { encoding: 'utf8', timeout: 30000 });
  assert.equal(okRun.status, 0, `stdout: ${okRun.stdout} stderr: ${okRun.stderr}`);
  assert.ok(okRun.stdout.includes('PASS boot HTTP probe'));
  fs.rmSync(okDir, { recursive: true, force: true });
});

test('slice-brief --frontier CLI returns frontier, brief includes user stories and WIP warning', () => {
  const dir = tmp();
  try {
    fs.mkdirSync(path.join(dir, '.forge/plans'), { recursive: true });
    fs.writeFileSync(path.join(dir, '.forge/plans/app.md'), [
      '# App', '',
      '## Acceptance (user stories)',
      '- As a user, I can export PDF so that I can send invoices — check: file downloads', '',
      '## Build plan',
      '### Slice 1: Core',
      '- Goal: core',
      '- Depends on: none',
      '- Done: yes',
      '### Slice 2: Export',
      '- Goal: pdf export',
      '- Depends on: 1',
      '- Done: no',
      '### Slice 3: Share',
      '- Goal: share link',
      '- Depends on: 2',
      '- Done: no',
    ].join('\n'));
    fs.writeFileSync(path.join(dir, '.forge/now.md'), [
      'Plan: .forge/plans/app.md', 'Slice: 2 of 3', 'Status: building', 'In progress: Slice 2 — Export', 'Next step: build Slice 2',
    ].join('\n'));

    const frontier = spawnSync('node', [SLICE_SCRIPT, '--root', dir, '--frontier'], { encoding: 'utf8' });
    assert.equal(frontier.status, 0);
    assert.ok(frontier.stdout.startsWith('Frontier (1/3 done, ready slice numbers: 2 (Export))'), frontier.stdout);

    const brief = buildBrief(dir, { sliceNumber: 2 });
    assert.ok(brief.includes('As a user, I can export PDF'));
    assert.ok(brief.includes('WIP DETECTED'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('root-sweep flags plans/memory privacy when only .forge/tmp/ is ignored', async () => {
  const { scanRoot } = await import('../skills/tidying/scripts/root-sweep.mjs');
  const dir = tmp();
  try {
    fs.writeFileSync(path.join(dir, '.gitignore'), 'node_modules/\n.env\n.env.*\n!.env.example\n.forge/tmp/\n');
    const r = scanRoot(dir);
    assert.ok(r.issues.some((i) => i.code === 'gitignore-missing-forge'), 'expected gitignore-missing-forge warning');
    fs.writeFileSync(path.join(dir, '.gitignore'), 'node_modules/\n.env\n.env.*\n!.env.example\n.forge/\n');
    const r2 = scanRoot(dir);
    assert.ok(!r2.issues.some((i) => i.code === 'gitignore-missing-forge'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('gap-fix skill rules are present and free of legacy root-file patterns', () => {
  const read = (s) => fs.readFileSync(path.join(PACKAGE_ROOT, 'skills', s, 'SKILL.md'), 'utf8');
  const weeding = read('weeding');
  assert.ok(/max 2 passes|at most \*\*2 fix/i.test(weeding));
  assert.ok(weeding.includes('RLS') && weeding.includes('service_role') && weeding.includes('verify-boot.mjs'));
  assert.ok(weeding.includes('fresh-context reviewer'));

  const hunting = read('hunting');
  assert.ok(hunting.includes('<REDACTED>') && hunting.includes('3–5') && hunting.includes('[DEBUG-') && hunting.toLowerCase().includes('minimize'));

  const forging = read('slices-forging');
  assert.ok(forging.includes('tautological') && forging.includes('In progress: Slice'));

  const braining = read('braining');
  assert.ok(braining.includes('Mid-build change flow') && braining.includes('setup-wizard.mjs') && braining.includes('## Acceptance (user stories)'));

  for (const s of fs.readdirSync(path.join(PACKAGE_ROOT, 'skills'))) {
    const f = path.join(PACKAGE_ROOT, 'skills', s, 'SKILL.md');
    if (!fs.existsSync(f)) continue;
    const body = fs.readFileSync(f, 'utf8').split('---').slice(2).join('---');
    for (const bad of ['GLOSSARY.md', 'Matt Pocock', 'ponytail-audit']) {
      assert.ok(!body.includes(bad), `${s} still references ${bad}`);
    }
  }

  const rulesSize = Buffer.byteLength(fs.readFileSync(path.join(PACKAGE_ROOT, 'rules/spotlight.md'), 'utf8'));
  assert.ok(rulesSize < 3600, `spotlight rules still too large: ${rulesSize} bytes`);
});
