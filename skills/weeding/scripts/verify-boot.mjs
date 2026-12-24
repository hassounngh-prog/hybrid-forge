#!/usr/bin/env node
/**
 * verify-boot.mjs — deterministic project verification for hybrid-forge.
 * Runs existing project scripts (typecheck/test/build) and optionally boots the real
 * server and checks it answers HTTP before killing it cleanly.
 *
 * Usage:
 *   node verify-boot.mjs [--root <dir>] [--boot] [--port 4319] [--timeout 20000]
 * Exit 0 = all ran checks passed; exit 1 = a check or boot failed (never report green).
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export function pickChecks(pkg, { hasTsconfig = false } = {}) {
  const scripts = pkg?.scripts ?? {};
  const checks = [];
  if (scripts.typecheck) checks.push({ label: 'typecheck', cmd: 'npm run typecheck --if-present' });
  else if (hasTsconfig && scripts.check) checks.push({ label: 'typecheck', cmd: 'npm run check' });
  if (scripts.test) checks.push({ label: 'test', cmd: 'npm test' });
  if (scripts.build) checks.push({ label: 'build', cmd: 'npm run build' });
  return checks;
}

function runCmd(cmd, cwd) {
  const start = Date.now();
  const res = spawnSync(cmd, { cwd, shell: true, encoding: 'utf8', timeout: 180000 });
  const out = `${res.stdout || ''}\n${res.stderr || ''}`.trim().split('\n').slice(-25).join('\n');
  return { ok: res.status === 0, code: res.status, ms: Date.now() - start, tail: out };
}

function httpProbe(url, timeoutMs = 2500) {
  return new Promise((resolve) => {
    const req = http.get(url, { timeout: timeoutMs }, (res) => {
      res.resume();
      resolve(res.statusCode >= 200 && res.statusCode < 400);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
  });
}

export async function bootAndProbe(cwd, { port = 4319, timeoutMs = 20000, cmd = null } = {}) {
  const env = { ...process.env, PORT: String(port), BROWSER: 'none' };
  const runCmdStr = cmd || (fs.existsSync(path.join(cwd, 'package.json')) && JSON.parse(fs.readFileSync(path.join(cwd, 'package.json'), 'utf8')).scripts?.start ? 'npm run start' : 'npm run dev');
  const child = spawn(runCmdStr, { cwd, shell: true, env, stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32' });
  let serverLog = '';
  let exitedEarly = false;
  child.on('exit', (code) => { if (code !== 0) exitedEarly = true; });
  child.stdout.on('data', (d) => { serverLog += d.toString().slice(-2000); });
  child.stderr.on('data', (d) => { serverLog += d.toString().slice(-2000); });

  const url = `http://127.0.0.1:${port}/`;
  const deadline = Date.now() + timeoutMs;
  let ok = false;
  while (Date.now() < deadline && !exitedEarly) {
    if (await httpProbe(url)) { ok = true; break; }
    await new Promise((r) => setTimeout(r, 500));
  }

  try {
    if (process.platform === 'win32') spawnSync(`taskkill /PID ${child.pid} /T /F`, { shell: true });
    else process.kill(-child.pid, 'SIGTERM');
  } catch { /* already dead */ }

  return { ok, url, exitedEarly, tail: serverLog.trim().split('\n').slice(-15).join('\n') };
}

async function main() {
  const args = process.argv.slice(2);
  const val = (f) => { const i = args.indexOf(f); return i !== -1 ? args[i + 1] : undefined; };
  const root = path.resolve(val('--root') || process.cwd());
  const port = Number(val('--port') || 4319);
  const timeoutMs = Number(val('--timeout') || 20000);
  const boot = args.includes('--boot');

  const pkgPath = path.join(root, 'package.json');
  if (!fs.existsSync(pkgPath)) {
    console.log('No package.json — skipping node checks (run project-native checks manually).');
    process.exit(0);
  }
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const checks = pickChecks(pkg, { hasTsconfig: fs.existsSync(path.join(root, 'tsconfig.json')) });
  let failed = false;
  for (const c of checks) {
    const r = runCmd(c.cmd, root);
    console.log(`${r.ok ? 'PASS' : 'FAIL'} ${c.label} (${r.ms}ms) — ${c.cmd}`);
    if (!r.ok) {
      console.log(r.tail);
      failed = true;
    }
  }
  if (boot) {
    const customCmd = val('--cmd') || null;
    if (customCmd || pkg.scripts?.start || pkg.scripts?.dev) {
      const r = await bootAndProbe(root, { port, timeoutMs, cmd: customCmd });
      console.log(`${r.ok ? 'PASS' : 'FAIL'} boot HTTP probe (${r.url})`);
      if (!r.ok) { console.log(r.tail); failed = true; }
    } else {
      console.log('SKIP boot probe (no start/dev script and no --cmd given)');
    }
  }
  if (failed) {
    console.log('VERIFY FAILED — do NOT report green.');
    process.exit(1);
  }
  console.log('VERIFY PASSED');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
