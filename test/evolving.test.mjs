const rawCount = (s, sub) => s.split(sub).length - 1;
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  loadLedger,
  recordSignal,
  getReviewCandidates,
  buildErrorSignature,
  isFailureResponse,
  isBenignExitOne,
  detectCorrection,
  upsertRuleBlock,
  addGuard,
  isSafeRegex,
  matchGuard,
  upsertLearnedSkill,
  archiveLearnedSkill,
  labSnapshot,
  labRestore,
} from '../skills/evolving/scripts/evolve-ledger.mjs';
import { installClaudeHooks, removeClaudeHooks, HOOK_MARKER, SAFETY_MARKER } from '../cli/hooks.mjs';

const HOOK_SCRIPT = fileURLToPath(new URL('../skills/evolving/scripts/evolve-hook.mjs', import.meta.url));

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'evolve-test-'));
}

function runHook(payload, homeDir) {
  const res = spawnSync(process.execPath, [HOOK_SCRIPT], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
    timeout: 8000,
    env: { ...process.env, HOME: homeDir },
  });
  assert.equal(res.status, 0, `hook exited non-zero: ${res.stderr}`);
  return res.stdout.trim();
}

test('error detection ignores grep exit 1 and extracts stable fingerprints ignoring line numbers', () => {
  assert.equal(isBenignExitOne('grep foo src/a.ts'), true);
  assert.equal(isFailureResponse({ exit_code: 1, stdout: '', stderr: '' }) && !isBenignExitOne('npm run build'), true);
  const s1 = buildErrorSignature('npm run build', { exit_code: 1, stderr: 'src/app.ts:12:4 - error TS2304: Cannot find name foo' });
  const s2 = buildErrorSignature('npm run build', { exit_code: 1, stderr: 'src/app.ts:99:1 - error TS2304: Cannot find name foo' });
  assert.equal(s1, s2, 'same error on different lines must share fingerprint');
});

test('correction detector catches clear corrections and ignores system tags', () => {
  assert.ok(detectCorrection("No, don't use axios, use fetch instead"));
  assert.equal(detectCorrection('<system-reminder>don\'t forget</system-reminder>'), null);
});

test('ledger deduplicates by fingerprint, tracks repo count, and review threshold works', () => {
  const root = tmp();
  try {
    let ledger = { version: 1, entries: {} };
    recordSignal(ledger, { type: 'command-error', signature: 'npm test :: fail', cwd: root });
    assert.equal(getReviewCandidates(ledger).length, 0, 'count 1 should not be review-eligible');
    recordSignal(ledger, { type: 'command-error', signature: 'npm test :: fail', cwd: root });
    assert.equal(getReviewCandidates(ledger).length, 1);
    recordSignal(ledger, { type: 'command-error', signature: 'npm test :: fail', cwd: '/other/repo' });
    const top = getReviewCandidates(ledger)[0];
    assert.equal(top.count, 3);
    assert.equal(top.projects.length, 2);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('hooks work end-to-end: PostToolUse records twice -> one reminder, SessionStart injects, guard blocks next command', () => {
  const root = tmp();
  const home = tmp();
  try {
    const p = { hook_event_name: 'PostToolUse', tool_name: 'Bash', cwd: root, tool_input: { command: 'npm run build' }, tool_response: { exit_code: 1, stderr: 'src/a.ts:5:1 - error TS2304: Cannot find name foo' } };
    const out1 = runHook(p, home);
    assert.equal(out1, '', 'first failure must be silent');
    const out2 = runHook(p, home);
    assert.ok(out2.includes('Auto-evolve'), 'second repeat should emit one gentle reminder');
    const out3 = runHook(p, home);
    assert.equal(out3, '', 'must not nag on third repeat');

    const startOut = runHook({ hook_event_name: 'SessionStart', cwd: root, source: 'startup' }, home);
    assert.ok(startOut.includes('additionalContext') && startOut.includes('npm run build'), 'SessionStart should surface recurring issue');

    // Clean session start injects nothing
    const cleanRoot = tmp();
    const cleanOut = runHook({ hook_event_name: 'SessionStart', cwd: cleanRoot, source: 'startup' }, home);
    assert.equal(cleanOut, '');

    // Add a specific guard via API, then verify PreToolUse blocks matching bad command and allows normal ones
    addGuard(root, { pattern: 'npm\\s+test\\s+--\\s+--watch-all', reason: 'watch-all hangs CI; use npm test -- --run instead' });
    const denyOut = runHook({ hook_event_name: 'PreToolUse', tool_name: 'Bash', cwd: root, tool_input: { command: 'npm test -- --watch-all' } }, home);
    assert.ok(denyOut.includes('"deny"'), 'guard must deny matching command');
    const allowOut = runHook({ hook_event_name: 'PreToolUse', tool_name: 'Bash', cwd: root, tool_input: { command: 'npm test -- --run' } }, home);
    assert.equal(allowOut, '', 'normal test command must not be blocked');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('unsafe/broad guard regexes are rejected and self-tool commands never blocked', () => {
  assert.equal(isSafeRegex('.*'), false);
  assert.equal(isSafeRegex('npm'), false);
  assert.equal(isSafeRegex('npm run bulid\\b'), true);
  assert.equal(matchGuard('node evolve-ledger.mjs review', [{ pattern: 'evolve', reason: 'x' }]), null);
});

test('rule block upsert preserves user text and pinned rules; learned skills pin-protect and archive recoverably', () => {
  const root = tmp();
  try {
    const agents = path.join(root, 'AGENTS.md');
    fs.writeFileSync(agents, '# My header\nKeep me\n');
    upsertRuleBlock(agents, ['Rule one', '[pinned] Never delete prod backups']);
    upsertRuleBlock(agents, ['Rule two']);
    for (let i = 0; i < 25; i++) upsertRuleBlock(agents, [`Extra rule ${i}`]);
    const text = fs.readFileSync(agents, 'utf8');
    assert.ok(text.includes('Keep me'), 'user text outside markers overwritten');
    assert.ok(text.includes('[pinned] Never delete prod backups'), 'pinned rule lost');
    const bullets = text.split('\n').filter((l) => l.startsWith('- '));
    assert.ok(bullets.length <= 15, `cap exceeded: ${bullets.length}`);

    const skillsDir = path.join(root, '.claude/skills');
    upsertLearnedSkill(skillsDir, { slug: 'deploy-steps', description: 'Deploy steps', body: '1. Run deploy' });
    const skillFile = path.join(skillsDir, 'learned-deploy-steps/SKILL.md');
    fs.writeFileSync(skillFile, fs.readFileSync(skillFile, 'utf8').replace('pinned: false', 'pinned: true'));
    assert.throws(() => upsertLearnedSkill(skillsDir, { slug: 'deploy-steps', description: 'x', body: 'y' }));
    assert.throws(() => archiveLearnedSkill(skillsDir, 'deploy-steps'));

    upsertLearnedSkill(skillsDir, { slug: 'other-flow', description: 'Other flow', body: '1. Step' });
    const archivePath = archiveLearnedSkill(skillsDir, 'other-flow');
    assert.ok(fs.existsSync(path.join(archivePath, 'SKILL.md')), 'archive must keep SKILL.md recoverable');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('lab snapshot/restore never requires git and restores exact bytes', () => {
  const root = tmp();
  try {
    const f = path.join(root, 'SKILL.md');
    fs.writeFileSync(f, 'original content\n');
    const snap = labSnapshot(root, f, 'base');
    fs.writeFileSync(f, 'broken edit\n');
    labRestore(f, snap);
    assert.equal(fs.readFileSync(f, 'utf8'), 'original content\n');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('settings.json hook install/uninstall preserves user hooks, never duplicates, and updates paths', () => {
  const home = tmp();
  try {
    const settingsPath = path.join(home, '.claude/settings.json');
    fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
    fs.writeFileSync(settingsPath, JSON.stringify({
      model: 'sonnet',
      hooks: {
        PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'echo MY_OWN_HOOK' }] }],
      },
    }));

    const dirA = path.join(home, 'v1/skills/evolving');
    installClaudeHooks({ settingsPath, evolvingSkillDir: dirA });
    installClaudeHooks({ settingsPath, evolvingSkillDir: dirA });
    let s = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
    assert.equal(s.model, 'sonnet');
    assert.equal(s.hooks.PreToolUse.length, 3, 'user hook + safety-shield group + evolve-hook group = 3, no duplicates');
    assert.equal(rawCount(fs.readFileSync(settingsPath, 'utf8'), SAFETY_MARKER), 1, 'safety shield installed once');
    assert.ok(fs.readFileSync(settingsPath, 'utf8').includes('MY_OWN_HOOK'));

    const dirB = path.join(home, 'v2/skills/evolving');
    installClaudeHooks({ settingsPath, evolvingSkillDir: dirB });
    const raw = fs.readFileSync(settingsPath, 'utf8');
    assert.equal(raw.split(HOOK_MARKER).length - 1, 4, 'exactly 4 events carry our hook (not 8)');

    removeClaudeHooks({ settingsPath });
    s = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
    assert.ok(!fs.readFileSync(settingsPath, 'utf8').includes(HOOK_MARKER));
    assert.ok(!fs.readFileSync(settingsPath, 'utf8').includes(SAFETY_MARKER));
    assert.equal(s.hooks.PreToolUse.length, 1);
    assert.ok(JSON.stringify(s).includes('MY_OWN_HOOK'), 'user hook removed on uninstall');

    // Invalid JSON must refuse without clobbering
    fs.writeFileSync(settingsPath, '{broken');
    assert.throws(() => installClaudeHooks({ settingsPath, evolvingSkillDir: dirB }));
    assert.equal(fs.readFileSync(settingsPath, 'utf8'), '{broken');
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});
