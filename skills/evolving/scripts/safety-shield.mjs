#!/usr/bin/env node
/**
 * safety-shield.mjs — zero-token PreToolUse safety guard for hybrid-forge.
 * Pure deterministic checks in Node (cross-platform, no bash/jq needed).
 *
 * Blocks (exit code 2, message on stderr -> shown to model; exit 0 silent on pass):
 *  1. Reading or printing real secret files (.env, private keys) into chat context.
 *  2. Destructive git commands that wipe work or rewrite history (reset --hard, clean -fd, push --force...).
 *  3. Destructive database resets / SQL drops and catastrophic rm -rf.
 *  4. Agent Edit/Write calls touching safety hook scripts, guard rules, or settings.json hooks.
 *
 * Human-approved override: prefix the Bash command with ALLOW_DESTRUCTIVE=1 after the
 * human explicitly approved that exact destructive action in chat.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ENV_EXAMPLE_RE = /\.(example|sample|template)$/i;
const PRIVATE_KEY_BASENAME_RE = /^(id_rsa|id_ed25519|id_ecdsa)(\.pub)?$/;
const PRIVATE_KEY_EXT_RE = /\.(pem|p12|pfx)$/i;

const REDACT_PATTERNS = [
  [/\b(postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|redis):\/\/([^:/@\s]+):([^@\s]+)@/gi, '$1://$2:<REDACTED>@'],
  [/\b(Bearer|token)\s+[A-Za-z0-9._~+/=-]{12,}/gi, '$1 <REDACTED>'],
  [/\b(sk-[A-Za-z0-9_-]{12,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|gho_[A-Za-z0-9]{20,}|glpat-[A-Za-z0-9_-]{15,}|xox[baprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16})\b/g, '<REDACTED>'],
  [/\b(api[_-]?key|access[_-]?token|auth[_-]?token|password|secret|private[_-]?key)\b(["'\s:=]+)([^\s"';]{6,})/gi, '$1$2<REDACTED>'],
];

export function redactSecrets(text) {
  let out = String(text ?? '');
  for (const [re, repl] of REDACT_PATTERNS) out = out.replace(re, repl);
  return out;
}

export function isSecretEnvFile(filePath) {
  const base = path.basename(String(filePath || '').replace(/["']/g, ''));
  if (!/^\.env(\..+)?$/i.test(base)) return false;
  return !ENV_EXAMPLE_RE.test(base);
}

function isProtectedKeyFile(filePath) {
  const clean = String(filePath || '').replace(/["']/g, '');
  const base = path.basename(clean);
  if (PRIVATE_KEY_BASENAME_RE.test(base) && !base.endsWith('.pub')) return true;
  return PRIVATE_KEY_EXT_RE.test(base) && !/\.pub\./i.test(base);
}

function protectedEditTarget(filePath) {
  const norm = String(filePath || '').replace(/\\/g, '/');
  if (/safety-shield\.mjs$|evolve-hook\.mjs$|evolve-ledger\.mjs$/.test(norm)) return 'safety hook script';
  if (/evolution-guards\.json$/.test(norm)) return 'promoted safety guard rules';
  if (/\/\.claude\/settings(\.local)?\.json$/.test(norm) || /^\.claude\/settings(\.local)?\.json$/.test(norm)) return '.claude/settings.json (hook configuration)';
  return null;
}

const GIT_DESTRUCTIVE = [
  [/\bgit\s+(?:-C\s+\S+\s+)?reset\s+--hard\b/i, 'git reset --hard wipes uncommitted work'],
  [/\bgit\s+(?:-C\s+\S+\s+)?clean\s+-[a-zA-Z]*[fd]/i, 'git clean -f/-d permanently deletes untracked files'],
  [/\bgit\s+(?:-C\s+\S+\s+)?(?:checkout|restore)\s+(?:--\s+)?\.(?:\s|$)/i, 'git checkout/restore . discards all uncommitted changes'],
  [/\bgit\s+(?:-C\s+\S+\s+)?branch\s+-D\b/i, 'git branch -D force-deletes a branch even if unmerged'],
  [/\bgit\s+push\b[^;&|\n]*(?:--force\b|-f\b|--delete\b|\s:\S+)/i, 'force-push or remote branch deletion rewrites remote history'],
  [/\bgh\s+(?:repo|release)\s+delete\b/i, 'gh repo/release delete is irreversible'],
];

const DB_DESTRUCTIVE = [
  [/\bprisma\s+migrate\s+reset\b/i, 'prisma migrate reset DROPS and recreates the database (total data loss)'],
  [/\bprisma\s+db\s+push\b[^;&|\n]*(?:--force-reset|--accept-data-loss)/i, 'prisma db push with force-reset / accept-data-loss can drop data'],
  [/\b(DROP\s+(?:DATABASE|SCHEMA)|TRUNCATE\s+TABLE)\b/i, 'destructive SQL (DROP DATABASE/SCHEMA or TRUNCATE TABLE)'],
  [/\bsupabase\s+db\s+reset\b/i, 'supabase db reset wipes database data'],
];

function isCatastrophicRm(cmd) {
  const m = cmd.match(/\brm\s+(?:-[^\s]*\s+)*([^\s;&|]+)/g);
  if (!m) return false;
  for (const seg of m) {
    if (!/\s-[a-zA-Z]*r[a-zA-Z]*f|\s-[a-zA-Z]*f[a-zA-Z]*r|--recursive/i.test(seg)) continue;
    const target = seg.trim().split(/\s+/).pop().replace(/['"]/g, '');
    if (['/', '~', '$HOME', '.', '*', '/*', '~/'].includes(target)) return true;
  }
  return false;
}

export function evaluateToolCall(payload = {}) {
  const tool = String(payload.tool_name || '');
  const ti = payload.tool_input || {};
  const filePath = ti.file_path || ti.path || '';

  if (tool === 'Read') {
    if (isSecretEnvFile(filePath)) {
      return { block: true, reason: `Reading ${path.basename(filePath)} would put real secret keys into chat context. Read .env.example for variable names, or run a script that uses process.env without printing values.` };
    }
    if (isProtectedKeyFile(filePath)) {
      return { block: true, reason: `Private key file (${path.basename(filePath)}) must never be read into chat context.` };
    }
    return { block: false };
  }

  if (tool === 'Edit' || tool === 'Write' || tool === 'MultiEdit' || tool === 'NotebookEdit') {
    const target = protectedEditTarget(filePath);
    if (target) {
      return { block: true, reason: `Editing ${target} via ${tool} is blocked to stop self-modified guardrails. Only explicit user-approved maintenance scripts (via evolve-ledger.mjs) may update guard rules.` };
    }
    return { block: false };
  }

  if (tool === 'Bash') {
    const cmd = String(ti.command || '');
    const allowDestructive = /(^|\s)ALLOW_DESTRUCTIVE=1(\s|$)/.test(cmd);

    // 1. Secret exfiltration into transcript
    const catTargets = [...cmd.matchAll(/\b(?:cat|less|more|head|tail|bat|type)\s+([^\s;&|]+)/g)].map((m) => m[1]);
    for (const t of catTargets) {
      if (isSecretEnvFile(t)) {
        return { block: true, reason: `Printing ${t} into terminal output exposes secret keys in chat context. Never print .env files; inspect .env.example instead.` };
      }
    }
    if (/^\s*(?:sudo\s+)?(?:printenv|env)\s*(?:$|\||;)/.test(cmd)) {
      return { block: true, reason: 'Printing the full process environment can leak API keys into chat context. Read one specific non-secret variable name or reference it in code without printing.' };
    }

    // 2. Protected settings bypass via shell writes
    if (/\.claude\/settings(\.local)?\.json/.test(cmd) && /(>>?|sed\s+-i|tee\s)/.test(cmd)) {
      return { block: true, reason: 'Direct shell modification of .claude/settings.json is blocked during agent sessions to protect hook configuration.' };
    }

    // 3. Git destructive
    for (const [re, why] of GIT_DESTRUCTIVE) {
      if (re.test(cmd) && !allowDestructive) {
        return { block: true, reason: `${why} — command "${cmd.slice(0, 80)}" blocked. Never run destructive git commands without explicit human approval (after approval, prefix ALLOW_DESTRUCTIVE=1).` };
      }
    }

    // 4. DB destructive
    for (const [re, why] of DB_DESTRUCTIVE) {
      if (re.test(cmd) && !allowDestructive) {
        return { block: true, reason: `${why} — blocked by safety shield. Confirm with human that this is a local/dev DB with safe backups; only after explicit approval prefix ALLOW_DESTRUCTIVE=1.` };
      }
    }

    // 5. Catastrophic filesystem
    if (!allowDestructive && (isCatastrophicRm(cmd) || /\bmkfs\b/.test(cmd) || /\bdd\s+[^;]*of=\/dev\//.test(cmd))) {
      return { block: true, reason: 'Catastrophic filesystem wipe command blocked.' };
    }

    return { block: false };
  }

  return { block: false };
}

function main() {
  let raw = '';
  try {
    raw = fs.readFileSync(0, 'utf8');
  } catch {
    process.exit(0);
  }
  let payload = {};
  try {
    payload = JSON.parse(raw || '{}');
  } catch {
    process.exit(0);
  }
  let res;
  try {
    res = evaluateToolCall(payload);
  } catch {
    // Never break normal tool calls if the guard script itself has an issue
    process.exit(0);
  }
  if (res.block) {
    console.error(`[hybrid-forge safety-shield] BLOCKED: ${res.reason}`);
    process.exit(2);
  }
  process.exit(0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
