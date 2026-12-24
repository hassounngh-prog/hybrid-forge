#!/usr/bin/env node
/**
 * evolve-ledger.mjs — deterministic ledger, guard rules, and promotion primitives
 * for hybrid-forge's evolving skill. Pure file operations, zero dependencies, zero LLM calls.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { redactSecrets } from './safety-shield.mjs';

export const LEDGER_MAX = 60;
export const START_MARK = '<!-- hybrid-forge:sharpening:start -->';
export const END_MARK = '<!-- hybrid-forge:sharpening:end -->';

const ANSI_RE = /\x1b\[[0-9;]*m/g;
const HARD_FAIL_RE = /(npm ERR!|ERR_PNPM|ERR_MODULE_NOT_FOUND|SyntaxError:|TypeError:|ReferenceError:|AssertionError|Traceback \(most recent call last\)|^FAIL\s|FAILED\b|error TS\d{3,4}|ModuleNotFoundError:|ImportError:|panic:|segfault|Segmentation fault|command not found|ENOENT|EACCES)/i;
const SOFT_FAIL_RE = /(\btests?\s+failed\b|\bfailed\s+\d+\b|\bbuild failed\b|\bcompilation failed\b)/i;

export function ledgerPaths(rootDir) {
  return {
    dir: path.join(rootDir, '.forge', 'tmp', 'evolution'),
    ledger: path.join(rootDir, '.forge', 'tmp', 'evolution', 'ledger.json'),
    guards: path.join(rootDir, '.forge', 'evolution-guards.json'),
    snapshots: path.join(rootDir, '.forge', 'tmp', 'evolution', 'snapshots'),
  };
}

function readJson(p, fallback) {
  try {
    if (!fs.existsSync(p)) return fallback;
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return fallback;
  }
}

export function writeJsonAtomic(p, data) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const tmp = `${p}.tmp.${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, p);
}

export function loadLedger(rootDir) {
  return readJson(ledgerPaths(rootDir).ledger, { version: 1, entries: {} });
}

export function saveLedger(rootDir, ledger) {
  writeJsonAtomic(ledgerPaths(rootDir).ledger, ledger);
}

export function shortHash(s) {
  return crypto.createHash('sha1').update(s).digest('hex').slice(0, 10);
}

export function cleanErrorText(text) {
  return String(text || '')
    .replace(ANSI_RE, '')
    .replace(/:\d+:\d+/g, ':L')
    .replace(/:[0-9]{3,}/g, ':L')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isFailureResponse(resp) {
  if (resp == null) return false;
  if (typeof resp === 'object' && (resp.is_error === true || resp.error === true)) return true;
  const code = typeof resp === 'object' ? (resp.exit_code ?? resp.exitCode ?? resp.code) : null;
  if (typeof code === 'number' && code !== 0) return true;
  const stderr = typeof resp === 'object' ? (resp.stderr ?? '') : '';
  const stdout = typeof resp === 'object' ? (resp.stdout ?? '') : '';
  const raw = typeof resp === 'string' ? resp : `${stderr}\n${stdout}\n${JSON.stringify(resp)}`;
  return HARD_FAIL_RE.test(raw) || SOFT_FAIL_RE.test(raw);
}

export function isBenignExitOne(command) {
  const head = command.trim().split(/\s+/)[0]?.replace(/.*\//, '') ?? '';
  return ['grep', 'rg', 'ag', 'diff', 'test', '['].includes(head);
}

export function buildErrorSignature(command, resp) {
  const cmdTokens = String(command || '').trim().replace(/\s+/g, ' ').split(' ').filter(Boolean);
  const cmdHead = `${cmdTokens[0] ?? ''} ${cmdTokens.slice(1, 3).filter((t) => !t.startsWith('-')).join(' ')}`.trim().slice(0, 45);
  const stderr = typeof resp === 'object' ? (resp.stderr ?? '') : '';
  const stdout = typeof resp === 'object' ? (resp.stdout ?? '') : '';
  const rawText = typeof resp === 'string' ? resp : `${stderr}\n${stdout}`;
  const lines = rawText.split('\n').map((l) => cleanErrorText(l)).filter(Boolean);
  const errLine = lines.find((l) => HARD_FAIL_RE.test(l) || SOFT_FAIL_RE.test(l)) || lines[lines.length - 1] || 'unknown failure';
  return `${cmdHead} :: ${errLine.slice(0, 140)}`;
}

export function detectCorrection(prompt) {
  const text = String(prompt || '').trim();
  if (text.length < 10 || text.length > 4000) return null;
  if (text.startsWith('<system-reminder') || text.startsWith('<task-notification')) return null;
  const patterns = [
    /\bno,?\s+don'?t\b/i,
    /\bdon'?t\s+(?:do|use|touch|change|add|create)\b.+\b(use|instead)\b/i,
    /\bnever\s+(?:use|do|touch|add)\b/i,
    /\bstop\s+(?:doing|using|editing|touching)\b/i,
    /\bnot\s+like\s+that\b/i,
    /\binstead\s+of\b.+\buse\b/i,
    /\bactually,?\s+(?:use|run|do)\b/i,
  ];
  return patterns.some((re) => re.test(text)) ? cleanErrorText(text).slice(0, 160) : null;
}

export function recordSignal(ledger, { type, signature: rawSig, sample: rawSample, cwd, now = Date.now() }) {
  const signature = redactSecrets(rawSig);
  const sample = redactSecrets(rawSample);
  const id = shortHash(`${type}:${signature}`);
  const existing = ledger.entries[id];
  if (existing) {
    existing.count += 1;
    existing.lastSeen = now;
    if (cwd && !existing.projects.includes(cwd)) existing.projects = [...existing.projects.slice(-9), cwd];
    if (existing.status === 'dismissed') existing.status = 'open';
  } else {
    ledger.entries[id] = {
      id,
      type,
      signature: signature.slice(0, 180),
      sample: String(sample || '').slice(0, 200),
      count: 1,
      projects: cwd ? [cwd] : [],
      firstSeen: now,
      lastSeen: now,
      status: 'open',
      alerted: false,
      promotedTo: null,
    };
  }
  pruneLedger(ledger);
  return { entry: ledger.entries[id], isNew: !existing };
}

export function pruneLedger(ledger) {
  const ids = Object.keys(ledger.entries);
  if (ids.length <= LEDGER_MAX) return;
  const ranked = ids.sort((a, b) => {
    const ea = ledger.entries[a];
    const eb = ledger.entries[b];
    const weightA = (ea.status === 'promoted' ? -1000 : 0) + ea.count;
    const weightB = (eb.status === 'promoted' ? -1000 : 0) + eb.count;
    if (weightA !== weightB) return weightB - weightA;
    return eb.lastSeen - ea.lastSeen;
  });
  for (const id of ranked.slice(LEDGER_MAX)) delete ledger.entries[id];
}

export function getReviewCandidates(ledger, { projectCwd, limit = 8 } = {}) {
  return Object.values(ledger.entries)
    .filter((e) => e.status === 'open' && (e.count >= 2 || e.projects.length >= 2))
    .filter((e) => !projectCwd || e.projects.includes(projectCwd) || e.projects.length >= 2)
    .sort((a, b) => b.projects.length - a.projects.length || b.count - a.count || b.lastSeen - a.lastSeen)
    .slice(0, limit);
}

export function markStatus(rootDir, id, status, promotedTo = null) {
  const ledger = loadLedger(rootDir);
  if (!ledger.entries[id]) throw new Error(`No ledger entry with id ${id}`);
  ledger.entries[id].status = status;
  ledger.entries[id].promotedTo = promotedTo;
  saveLedger(rootDir, ledger);
}

export function upsertRuleBlock(filePath, bullets) {
  let existing = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
  const startIdx = existing.indexOf(START_MARK);
  const endIdx = existing.indexOf(END_MARK);

  let currentBullets = [];
  let before = existing;
  let after = '';
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    const inner = existing.slice(startIdx + START_MARK.length, endIdx);
    currentBullets = inner.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('- ')).map((l) => l.slice(2));
    before = existing.slice(0, startIdx).replace(/\s+$/, '');
    after = existing.slice(endIdx + END_MARK.length).replace(/^\s+/, '');
  }

  for (const b of bullets) {
    const clean = String(b).replace(/\s+/g, ' ').replace(/^[-*]\s*/, '').trim();
    if (!clean) continue;
    const already = currentBullets.some((c) => c.replace(/^\[pinned\]\s*/i, '').toLowerCase() === clean.replace(/^\[pinned\]\s*/i, '').toLowerCase());
    if (!already) currentBullets.push(clean);
  }

  // Pinned rules never get dropped; cap total at 15 (keep pinned first, then newest tail)
  const pinned = currentBullets.filter((c) => /^\[pinned\]/i.test(c));
  const unpinned = currentBullets.filter((c) => !/^\[pinned\]/i.test(c));
  const finalBullets = [...pinned, ...unpinned].slice(0, 15);
  const block = `${START_MARK}\n## Sharpened rules (learned from real sessions)\n\n${finalBullets.map((b) => `- ${b}`).join('\n')}\n${END_MARK}`;
  const parts = [before, block, after].filter((s) => s && s.trim().length > 0);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, parts.join('\n\n') + '\n', 'utf8');
}

export function isSafeRegex(pattern) {
  if (typeof pattern !== 'string' || pattern.length < 5 || pattern.length > 160) return false;
  if (/^\.\*|\^\$|^.\*$/.test(pattern)) return false;
  let re;
  try { re = new RegExp(pattern, 'i'); } catch { return false; }
  const start = Date.now();
  re.test('x'.repeat(2000));
  re.test('npm run test --watch '.repeat(150));
  return Date.now() - start < 25;
}

export function loadGuards(paths) {
  return readJson(paths.guards, { guards: [] }).guards.filter((g) => g.enabled !== false);
}

export function addGuard(rootDir, { pattern, reason, pinned = false }) {
  if (!isSafeRegex(pattern)) {
    throw new Error('Unsafe or too-broad guard regex (must be 5–160 chars, specific, compile cleanly, and match fast).');
  }
  const paths = ledgerPaths(rootDir);
  const data = readJson(paths.guards, { guards: [] });
  const existing = data.guards.find((g) => g.pattern === pattern);
  if (existing) {
    existing.reason = reason;
    existing.enabled = true;
    writeJsonAtomic(paths.guards, data);
    return existing;
  }
  const guard = { id: shortHash(pattern), pattern, reason: String(reason).slice(0, 200), enabled: true, pinned };
  data.guards.push(guard);
  writeJsonAtomic(paths.guards, data);
  return guard;
}

export function matchGuard(command, guardLists) {
  const cmd = String(command || '').slice(0, 2000);
  if (cmd.includes('evolve-hook.mjs') || cmd.includes('evolve-ledger.mjs')) return null;
  for (const g of guardLists) {
    try {
      if (new RegExp(g.pattern, 'i').test(cmd)) return g.reason;
    } catch { /* ignore broken pattern defensively */ }
  }
  return null;
}

export function upsertLearnedSkill(skillsDir, { slug, description, body }) {
  const cleanSlug = slug.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  if (!cleanSlug) throw new Error('Invalid learned skill slug');
  const dir = path.join(skillsDir, `learned-${cleanSlug}`);
  const file = path.join(dir, 'SKILL.md');
  let pinned = false;
  if (fs.existsSync(file)) {
    const prev = fs.readFileSync(file, 'utf8');
    pinned = /pinned:\s*true/i.test(prev);
    if (pinned) throw new Error(`Refusing to overwrite pinned skill learned-${cleanSlug}`);
  }
  const shortDesc = String(description || 'Learned project workflow').replace(/\s+/g, ' ').replace(/"/g, "'").slice(0, 110);
  const content = [
    '---',
    `name: learned-${cleanSlug}`,
    `description: "${shortDesc} Use when this exact project workflow recurs."`,
    'metadata:',
    '  managed-by: "hybrid-forge"',
    `  pinned: ${pinned}`,
    '---',
    '',
    `# ${cleanSlug.replace(/-/g, ' ')} (learned & verified)`,
    '',
    body.trim(),
    '',
  ].join('\n');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
  return file;
}

export function archiveLearnedSkill(skillsDir, slug, { force = false } = {}) {
  const cleanSlug = slug.replace(/^learned-/, '');
  const dir = path.join(skillsDir, `learned-${cleanSlug}`);
  if (!fs.existsSync(dir)) throw new Error(`Skill not found: ${dir}`);
  const content = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8');
  if (!force && /pinned:\s*true/i.test(content)) throw new Error(`Cannot archive pinned skill ${cleanSlug}`);
  const archiveDir = path.join(path.dirname(skillsDir), '.hybrid-forge-archive', `${Date.now()}-${cleanSlug}`);
  fs.mkdirSync(path.dirname(archiveDir), { recursive: true });
  fs.renameSync(dir, archiveDir);
  return archiveDir;
}

// Lab snapshot helpers — never use git reset --hard on a user's repo
export function labSnapshot(rootDir, targetFile, tag) {
  const paths = ledgerPaths(rootDir);
  fs.mkdirSync(paths.snapshots, { recursive: true });
  const snapFile = path.join(paths.snapshots, `${tag}-${shortHash(targetFile)}.snap`);
  fs.copyFileSync(targetFile, snapFile);
  return snapFile;
}

export function labRestore(targetFile, snapFile) {
  if (!fs.existsSync(snapFile)) throw new Error(`Snapshot not found: ${snapFile}`);
  const tmp = `${targetFile}.restore.tmp`;
  fs.copyFileSync(snapFile, tmp);
  fs.renameSync(tmp, targetFile);
}

export function appendLabLog(rootDir, skillName, row) {
  const p = path.join(ledgerPaths(rootDir).dir, `results-${skillName}.tsv`);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  if (!fs.existsSync(p)) fs.writeFileSync(p, 'timestamp\tmetric\tlines\tstatus\thypothesis\n', 'utf8');
  fs.appendFileSync(p, `${new Date().toISOString()}\t${String(row.metric).replace(/\s+/g, '_')}\t${row.lines}\t${row.status}\t${String(row.hypothesis).replace(/\t|\n/g, ' ')}\n`, 'utf8');
}

// CLI entry for skill-driven triage
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const cmd = args[0];
  const val = (flag) => {
    const i = args.indexOf(flag);
    return i !== -1 ? args[i + 1] : undefined;
  };
  try {
    const root = path.resolve(val('--root') ?? process.cwd());
    if (cmd === 'review') {
      const ledger = loadLedger(root);
      const candidates = getReviewCandidates(ledger, { projectCwd: root, limit: 8 });
      if (val('--format') === 'json') {
        console.log(JSON.stringify(candidates, null, 2));
      } else if (!candidates.length) {
        console.log('No recurring lessons to promote yet.');
      } else {
        for (const c of candidates) {
          const globalTag = c.projects.length >= 2 ? `MULTI-REPO(${c.projects.length})` : `local(${c.count}x)`;
          console.log(`${c.id} | ${globalTag} | ${c.type} | ${c.signature}`);
        }
      }
    } else if (cmd === 'promote-note') {
      const id = val('--id');
      const text = val('--text');
      if (!id || !text) throw new Error('promote-note needs --id and --text');
      const target = val('--file') || path.join(root, 'AGENTS.md');
      upsertRuleBlock(target, [text]);
      markStatus(root, id, 'promoted', target);
      console.log(`Promoted rule into ${target}`);
    } else if (cmd === 'add-guard') {
      const id = val('--id');
      const pattern = val('--pattern');
      const reason = val('--reason') || 'Blocked by learned project guard';
      addGuard(root, { pattern, reason });
      if (id) markStatus(root, id, 'promoted', `guard:${pattern}`);
      console.log(`Guard active immediately: /${pattern}/i -> ${reason}`);
    } else if (cmd === 'mark') {
      const status = val('--status') || 'promoted';
      markStatus(root, val('--id'), status, val('--target') ?? null);
      console.log(`Marked ${val('--id')} as ${status}.`);
    } else if (cmd === 'dismiss') {
      markStatus(root, val('--id'), 'dismissed');
      console.log('Dismissed.');
    } else if (cmd === 'learn-skill') {
      const bodyFile = val('--body-file');
      if (!bodyFile || !fs.existsSync(bodyFile)) throw new Error('learn-skill needs --body-file <path>');
      const skillsDir = val('--skills-dir') || path.join(root, '.claude', 'skills');
      const out = upsertLearnedSkill(skillsDir, {
        slug: val('--slug'),
        description: val('--description') || 'Learned project workflow',
        body: fs.readFileSync(bodyFile, 'utf8'),
      });
      console.log(`Learned skill saved: ${out}`);
    } else if (cmd === 'archive-skill') {
      const out = archiveLearnedSkill(val('--skills-dir') || path.join(root, '.claude', 'skills'), val('--slug'), { force: args.includes('--force') });
      console.log(`Archived (recoverable) to: ${out}`);
    } else if (cmd === 'lab-snap') {
      const snap = labSnapshot(root, path.resolve(val('--file')), val('--tag') || 'base');
      console.log(snap);
    } else if (cmd === 'lab-restore') {
      labRestore(path.resolve(val('--file')), path.resolve(val('--snap')));
      console.log('Restored snapshot.');
    } else if (cmd === 'lab-log') {
      appendLabLog(root, val('--skill') || 'skill', {
        metric: val('--metric') || '0',
        lines: Number(val('--lines') || 0),
        status: val('--status') || 'discard',
        hypothesis: val('--hypothesis') || '',
      });
      console.log('Logged.');
    } else {
      throw new Error('Unknown command. Use review, promote-note, add-guard, mark, dismiss, learn-skill, archive-skill, lab-snap, lab-restore, or lab-log.');
    }
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
