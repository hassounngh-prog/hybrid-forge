#!/usr/bin/env node
/**
 * evolve-hook.mjs — zero-LLM-token hook entrypoint for Claude Code.
 * Handles PostToolUse (Bash), PreToolUse (Bash guards), UserPromptSubmit, SessionStart.
 * Designed NEVER to break a session: any internal error results in silent exit 0.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  loadLedger,
  saveLedger,
  recordSignal,
  buildErrorSignature,
  isFailureResponse,
  isBenignExitOne,
  detectCorrection,
  getReviewCandidates,
  loadGuards,
  ledgerPaths,
  matchGuard,
} from './evolve-ledger.mjs';

function readStdin(timeoutMs = 2000) {
  return new Promise((resolve) => {
    let data = '';
    let done = false;
    const finish = (val) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { process.stdin.pause(); } catch { /* ignore */ }
      resolve(val);
    };
    const timer = setTimeout(() => finish(data), timeoutMs);
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => {
      data += chunk;
      if (data.length > 4 * 1024 * 1024) finish(data);
    });
    process.stdin.on('end', () => finish(data));
    process.stdin.on('error', () => finish(''));
    process.stdin.on('close', () => finish(data));
  });
}

function emitContext(eventName, text) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: eventName, additionalContext: text },
  }));
}

function emitDeny(reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: `Blocked by hybrid-forge guard: ${reason}`,
    },
  }));
}

function loadGlobalGuards() {
  try {
    const p = path.join(os.homedir(), '.claude', 'hybrid-forge-guards.json');
    if (!fs.existsSync(p)) return [];
    return (JSON.parse(fs.readFileSync(p, 'utf8')).guards ?? []).filter((g) => g.enabled !== false);
  } catch {
    return [];
  }
}

export async function runHook(input, modeOverride) {
  const event = modeOverride || input.hook_event_name;
  const cwd = input.cwd || process.cwd();

  if (event === 'PreToolUse') {
    if (input.tool_name !== 'Bash') return;
    const command = input.tool_input?.command ?? '';
    if (!command) return;
    const guards = [...loadGuards(ledgerPaths(cwd)), ...loadGlobalGuards()];
    if (!guards.length) return;
    const reason = matchGuard(command, guards);
    if (reason) emitDeny(reason);
    return;
  }

  if (event === 'PostToolUse') {
    if (input.tool_name !== 'Bash') return;
    const command = input.tool_input?.command ?? '';
    if (!command) return;
    const resp = input.tool_response;
    const exitCode = typeof resp === 'object' && resp ? (resp.exit_code ?? resp.exitCode ?? resp.code) : null;
    const benign = exitCode === 1 && isBenignExitOne(command);
    if (benign) return;
    const failed = (typeof exitCode === 'number' && exitCode !== 0) || isFailureResponse(resp);
    if (!failed) return;

    const ledger = loadLedger(cwd);
    const signature = buildErrorSignature(command, resp);
    const { entry } = recordSignal(ledger, { type: 'command-error', signature, sample: signature, cwd });
    if (entry.count === 2 && !entry.alerted) {
      entry.alerted = true;
      saveLedger(cwd, ledger);
      emitContext('PostToolUse', `Auto-evolve: same command failure seen 2x ("${signature.slice(0, 90)}"). Stop varying flags — reproduce root cause once (/hunting). /evolving can add a permanent guard.`);
    } else {
      saveLedger(cwd, ledger);
    }
    return;
  }

  if (event === 'UserPromptSubmit') {
    const snippet = detectCorrection(input.prompt ?? '');
    if (!snippet) return;
    const sig = snippet.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);
    const ledger = loadLedger(cwd);
    const { entry } = recordSignal(ledger, { type: 'user-correction', signature: sig, sample: snippet, cwd });
    if (entry.count === 2 && !entry.alerted) {
      entry.alerted = true;
      saveLedger(cwd, ledger);
      emitContext('UserPromptSubmit', `Recurring user preference (2x): "${snippet.slice(0, 110)}" — apply this for the rest of the session.`);
    } else {
      saveLedger(cwd, ledger);
    }
    return;
  }

  if (event === 'SessionStart') {
    const ledger = loadLedger(cwd);
    const top = getReviewCandidates(ledger, { projectCwd: cwd, limit: 4 }).filter((e) => e.count >= 2 || e.projects.length >= 2);
    if (!top.length) return; // zero tokens injected when clean
    const lines = top.map((e, i) => `${i + 1}. [${e.type}] ${e.signature.slice(0, 90)} (${e.projects.length > 1 ? `seen in ${e.projects.length} repos` : `${e.count}x`})`);
    emitContext('SessionStart', `Auto-evolve known repeat issues in this project (apply silently, do not narrate):\n${lines.join('\n')}`);
  }
}

// Run hook when executed directly
if (process.argv[1] && /evolve-hook\.mjs$/.test(process.argv[1])) {
  (async () => {
    try {
      const raw = await readStdin();
      const input = raw.trim() ? JSON.parse(raw) : {};
      await runHook(input, process.argv[2]);
    } catch {
      // Never break the user's agent session on a hook error
    }
    process.exit(0);
  })();
}
