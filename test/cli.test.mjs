import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { install,
  uninstall,
  getStatus,
  listSkillNames,
  START_MARKER,
  PACKAGE_ROOT } from '../cli/installer.mjs';
import { parseAgentSelection } from '../cli/bin.mjs';

function makeTmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'hybrid-forge-test-'));
}

function rmTmp(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
}

test('listSkillNames finds all expected skills', () => {
  const names = listSkillNames();
  assert.ok(names.length >= 12);
  for (const expected of ['braining', 'slicing', 'slices-forging', 'hunting', 'weeding', 'sharpening', 'githubbing', 'tidying', 'spotlight', 'swarming', 'evolving', 'extending']) {
    assert.ok(names.includes(expected), `missing ${expected}`);
  }
});

test('parseAgentSelection handles numbers, names, all, and rejects bad input', () => {
  assert.deepEqual(parseAgentSelection('1 2'), ['claude-code', 'codex']);
  assert.deepEqual(parseAgentSelection('claude-code,cursor'), ['claude-code', 'cursor']);
  assert.equal(parseAgentSelection('all').length, 7);
  assert.equal(parseAgentSelection('999'), null);
  assert.equal(parseAgentSelection('not-an-agent'), null);
});

test('global install copies all skills, writes spotlight, and is idempotent', () => {
  const home = makeTmp();
  try {
    const r1 = install({ agentIds: ['claude-code', 'codex'], scope: 'global', homeDir: home });
    assert.equal(r1.skillsDirs.length, 2);
    assert.ok(fs.existsSync(path.join(home, '.claude/skills/braining/SKILL.md')));
    assert.ok(fs.existsSync(path.join(home, '.codex/skills/tidying/scripts/root-sweep.mjs')));

    const claudeMd = path.join(home, '.claude/CLAUDE.md');
    fs.writeFileSync(claudeMd, fs.readFileSync(claudeMd, 'utf8') + '\nMY OWN CUSTOM RULE\n', 'utf8');

    install({ agentIds: ['claude-code'], scope: 'global', homeDir: home });
    const after = fs.readFileSync(claudeMd, 'utf8');
    assert.equal(after.split(START_MARKER).length - 1, 1, 'spotlight block duplicated');
    assert.ok(after.includes('MY OWN CUSTOM RULE'), 'user rule lost on reinstall');

    const status = getStatus({ scope: 'global', homeDir: home });
    assert.equal(status.find((s) => s.id === 'claude-code').status, 'installed');
  } finally {
    rmTmp(home);
  }
});

test('existing non-hybrid skill folder is backed up, not merged or lost', () => {
  const home = makeTmp();
  try {
    const foreignDir = path.join(home, '.claude/skills/braining');
    fs.mkdirSync(foreignDir, { recursive: true });
    fs.writeFileSync(path.join(foreignDir, 'SKILL.md'), 'ORIGINAL THIRD PARTY');
    fs.writeFileSync(path.join(foreignDir, 'EXTRA.md'), 'stale extra file');

    const mattGrilling = path.join(home, '.claude/skills/grilling');
    fs.mkdirSync(mattGrilling, { recursive: true });
    fs.writeFileSync(path.join(mattGrilling, 'SKILL.md'), 'MATTS ORIGINAL GRILLING');
    const result = install({ agentIds: ['claude-code'], scope: 'global', homeDir: home });
    assert.equal(result.backups.length, 1);
    assert.equal(fs.readFileSync(path.join(mattGrilling, 'SKILL.md'), 'utf8'), 'MATTS ORIGINAL GRILLING');
    assert.ok(fs.existsSync(path.join(home, '.claude/skills/.hybrid-forge-backup/braining/EXTRA.md')));
    const newText = fs.readFileSync(path.join(foreignDir, 'SKILL.md'), 'utf8');
    assert.notEqual(newText, 'ORIGINAL THIRD PARTY');
    assert.ok(!fs.existsSync(path.join(foreignDir, 'EXTRA.md')), 'stale foreign files leaked into hybrid skill');
  } finally {
    rmTmp(home);
  }
});

test('project install for multiple agents sharing AGENTS.md writes spotlight once and uninstalls cleanly', () => {
  const project = makeTmp();
  try {
    install({
      agentIds: ['codex', 'opencode'],
      scope: 'project',
      projectDir: project,
    });
    const agentsFile = path.join(project, 'AGENTS.md');
    const text = fs.readFileSync(agentsFile, 'utf8');
    assert.equal(text.split(START_MARKER).length - 1, 1, 'shared AGENTS.md has duplicate spotlight block');
    assert.ok(fs.existsSync(path.join(project, '.agents/skills/weeding/SKILL.md')));
    assert.ok(fs.existsSync(path.join(project, '.opencode/skills/weeding/SKILL.md')));

    // Add a user rule before uninstall and ensure uninstall keeps it and removes our block
    fs.writeFileSync(agentsFile, '# My project notes\n' + text, 'utf8');
    uninstall({ agentIds: ['codex', 'opencode'], scope: 'project', projectDir: project });
    const cleaned = fs.readFileSync(agentsFile, 'utf8');
    assert.ok(!cleaned.includes(START_MARKER));
    assert.ok(cleaned.includes('My project notes'));
    assert.ok(!fs.existsSync(path.join(project, '.agents/skills/braining')));
  } finally {
    rmTmp(project);
  }
});

test('uninstall never removes unrelated user skills', () => {
  const home = makeTmp();
  try {
    install({ agentIds: ['claude-code'], scope: 'global', homeDir: home });
    const userSkill = path.join(home, '.claude/skills/my-personal-skill');
    fs.mkdirSync(userSkill, { recursive: true });
    fs.writeFileSync(path.join(userSkill, 'SKILL.md'), 'mine');

    uninstall({ agentIds: ['claude-code'], scope: 'global', homeDir: home });
    assert.ok(fs.existsSync(path.join(userSkill, 'SKILL.md')));
    assert.ok(!fs.existsSync(path.join(home, '.claude/CLAUDE.md')), 'rules file containing only our block should be removed');
  } finally {
    rmTmp(home);
  }
});

test('install removes stale owned skills from older versions but leaves user folders', () => {
  const home = makeTmp();
  try {
    install({ agentIds: ['claude-code'], scope: 'global', homeDir: home });
    const staleDir = path.join(home, '.claude/skills/old-renamed-skill');
    fs.mkdirSync(staleDir, { recursive: true });
    fs.writeFileSync(path.join(staleDir, 'SKILL.md'), 'old');
    fs.writeFileSync(path.join(staleDir, '.hybrid-forge-owned.json'), '{"package":"hybrid-forge"}');
    const userDir = path.join(home, '.claude/skills/unrelated-thing');
    fs.mkdirSync(userDir, { recursive: true });
    fs.writeFileSync(path.join(userDir, 'SKILL.md'), 'user');

    const result = install({ agentIds: ['claude-code'], scope: 'global', homeDir: home });
    assert.deepEqual(result.removedStale, [staleDir]);
    assert.ok(!fs.existsSync(staleDir));
    assert.ok(fs.existsSync(path.join(userDir, 'SKILL.md')));
  } finally {
    rmTmp(home);
  }
});

test('cursor .mdc rule gets alwaysApply frontmatter', () => {
  const home = makeTmp();
  try {
    install({ agentIds: ['cursor'], scope: 'global', homeDir: home });
    const mdc = fs.readFileSync(path.join(home, '.cursor/rules/hybrid-forge-spotlight.mdc'), 'utf8');
    assert.ok(mdc.startsWith('---\n'));
    assert.ok(mdc.includes('alwaysApply: true'));
  } finally {
    rmTmp(home);
  }
});

test('executing installed package via node_modules/.bin symlink actually runs CLI and installs skills', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-bin-sym-home-'));
  const proj = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-bin-sym-proj-'));
  try {
    const fakeNpmBin = path.join(proj, 'node_modules', '.bin', 'hybrid-forge');
    fs.mkdirSync(path.dirname(fakeNpmBin), { recursive: true });
    fs.symlinkSync(path.join(PACKAGE_ROOT, 'cli', 'bin.mjs'), fakeNpmBin);
    fs.chmodSync(path.join(PACKAGE_ROOT, 'cli', 'bin.mjs'), 0o755);

    const r = spawnSync(fakeNpmBin, ['--project', '--agents', 'claude-code', '--yes'], {
      cwd: proj,
      env: { ...process.env, HOME: home },
      encoding: 'utf8',
    });
    assert.equal(r.status, 0, `stdout=${r.stdout} stderr=${r.stderr}`);
    assert.ok(r.stdout.includes('Installed hybrid-forge'), `CLI did not run via symlink: ${r.stdout}`);
    const installed = fs.readdirSync(path.join(proj, '.claude', 'skills')).filter((d) =>
      fs.existsSync(path.join(proj, '.claude', 'skills', d, 'SKILL.md'))
    );
    assert.equal(installed.length, 12);
    assert.ok(fs.existsSync(path.join(proj, 'CLAUDE.md')), 'project CLAUDE.md got spotlight block');
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
    fs.rmSync(proj, { recursive: true, force: true });
  }
});
