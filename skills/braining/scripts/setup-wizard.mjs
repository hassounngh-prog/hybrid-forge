#!/usr/bin/env node
/**
 * setup-wizard.mjs — safe local secret/env setup so API keys NEVER get pasted into chat.
 *
 * Human runs in their own terminal:
 *   node setup-wizard.mjs --spec <spec.json> [--env <path/to/.env>] [--gh-secrets]
 *
 * Agent verifies WITHOUT seeing secrets:
 *   node setup-wizard.mjs --check --spec <spec.json> [--env <path/to/.env>]
 *
 * Spec JSON format:
 * {
 *   "vars": [
 *     { "name": "STRIPE_SECRET_KEY", "label": "Stripe secret key", "url": "https://dashboard.stripe.com/apikeys",
 *       "secret": true, "pattern": "^sk_", "example": "sk_test_..." }
 *   ],
 *   "ghSecrets": false
 * }
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export function parseEnvFile(text) {
  const out = {};
  for (const line of String(text || '').split('\n')) {
    const m = line.match(/^\s*(?:export\s+)?([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/i);
    if (m) {
      let v = m[2];
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      out[m[1]] = v;
    }
  }
  return out;
}

export function formatEnvFile(values) {
  return Object.entries(values)
    .map(([k, v]) => `${k}=${String(v).includes(' ') || String(v).includes('"') ? JSON.stringify(v) : v}`)
    .join('\n') + '\n';
}

export function checkSpecVars(spec, envMap) {
  const missing = [];
  const invalid = [];
  for (const v of spec.vars ?? []) {
    const val = envMap[v.name];
    if (!val || !val.trim()) missing.push(v.name);
    else if (v.pattern && !(new RegExp(v.pattern).test(val))) invalid.push(v.name);
  }
  return { ok: missing.length === 0 && invalid.length === 0, missing, invalid };
}

export function upsertExample(examplePath, spec) {
  let text = fs.existsSync(examplePath) ? fs.readFileSync(examplePath, 'utf8') : '';
  const existing = new Set(Object.keys(parseEnvFile(text)));
  const lines = [];
  for (const v of spec.vars ?? []) {
    if (!existing.has(v.name)) lines.push(`${v.name}=${v.example && !v.secret ? v.example : ''}`);
  }
  if (lines.length) {
    if (text && !text.endsWith('\n')) text += '\n';
    text += lines.join('\n') + '\n';
    fs.writeFileSync(examplePath, text, 'utf8');
  }
}

export function ensureGitignoreEnv(rootDir) {
  const giPath = path.join(rootDir, '.gitignore');
  let gi = fs.existsSync(giPath) ? fs.readFileSync(giPath, 'utf8') : '';
  const lines = gi.split('\n');
  if (!lines.includes('.env')) gi += (gi.endsWith('\n') || !gi ? '' : '\n') + '.env\n';
  if (!gi.split('\n').includes('.env.*')) gi += '.env.*\n';
  if (!gi.split('\n').includes('!.env.example')) gi += '!.env.example\n';
  fs.writeFileSync(giPath, gi, 'utf8');
}

function promptMasked(rl, question, secret) {
  return new Promise((resolve) => {
    if (!secret) {
      rl.question(question, (ans) => resolve(ans.trim()));
      return;
    }
    const input = process.stdin;
    const output = process.stdout;
    output.write(question);
    const wasRaw = input.isRaw;
    if (input.isTTY) input.setRawMode(true);
    input.resume();
    let value = '';
    const onData = (ch) => {
      const s = ch.toString('utf8');
      if (s === '\r' || s === '\n') {
        input.removeListener('data', onData);
        if (input.isTTY) input.setRawMode(Boolean(wasRaw));
        output.write('\n');
        resolve(value.trim());
      } else if (s === '\u0003') {
        process.exit(130);
      } else if (s === '\u007f' || s === '\b') {
        if (value.length) { value = value.slice(0, -1); output.write('\b \b'); }
      } else if (s >= ' ') {
        value += s;
        output.write('*');
      }
    };
    input.on('data', onData);
  });
}

function openBrowser(url) {
  if (!url) return;
  const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'start ""' : 'xdg-open';
  try { spawnSync(`${cmd} "${url}"`, { shell: true, stdio: 'ignore' }); } catch { /* non-fatal */ }
}

async function main() {
  const args = process.argv.slice(2);
  const val = (f) => { const i = args.indexOf(f); return i !== -1 ? args[i + 1] : undefined; };
  const specPath = val('--spec');
  if (!specPath || !fs.existsSync(specPath)) {
    console.error('Provide --spec <spec.json>');
    process.exit(2);
  }
  const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
  const rootDir = val('--root') ? path.resolve(val('--root')) : process.cwd();
  const envFile = val('--env') ? path.resolve(val('--env')) : path.join(rootDir, '.env');

  const current = parseEnvFile(fs.existsSync(envFile) ? fs.readFileSync(envFile, 'utf8') : '');

  if (args.includes('--check')) {
    const res = checkSpecVars(spec, current);
    // Print ONLY variable names — never values
    if (res.ok) { console.log(`SETUP OK: all ${spec.vars.length} variable(s) present.`); process.exit(0); }
    if (res.missing.length) console.log(`MISSING vars: ${res.missing.join(', ')}`);
    if (res.invalid.length) console.log(`INVALID format (pattern mismatch): ${res.invalid.join(', ')}`);
    process.exit(1);
  }

  if (!process.stdin.isTTY) {
    console.error('setup-wizard must run interactively in YOUR terminal so secrets never pass through chat. Run the printed command in a terminal, then tell the agent "done".');
    process.exit(2);
  }

  ensureGitignoreEnv(rootDir);
  upsertExample(path.join(rootDir, '.env.example'), spec);

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  for (const v of spec.vars ?? []) {
    if (current[v.name] && !args.includes('--reset')) {
      console.log(`Already set: ${v.name} (keeping; pass --reset to re-enter)`);
      continue;
    }
    if (v.url) {
      console.log(`\n1. Open dashboard for ${v.label}: ${v.url}`);
      openBrowser(v.url);
    }
    const ans = await promptMasked(rl, `Paste ${v.label} (input hidden): `, Boolean(v.secret));
    if (ans) current[v.name] = ans;
  }
  rl.close();

  fs.writeFileSync(envFile, formatEnvFile(current), { mode: 0o600 });
  try { fs.chmodSync(envFile, 0o600); } catch { /* best effort */ }
  console.log(`Saved ${Object.keys(current).length} variable(s) to ${envFile} (permissions 600, gitignored). Values were NOT printed.`);

  if (args.includes('--gh-secrets') || spec.ghSecrets) {
    for (const v of spec.vars ?? []) {
      if (!current[v.name]) continue;
      const r = spawnSync('gh', ['secret', 'set', v.name, '--body', current[v.name]], { stdio: 'pipe' });
      console.log(r.status === 0 ? `GitHub secret updated: ${v.name}` : `GitHub secret skipped/failed for ${v.name} (gh CLI ready & logged in?)`);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
