#!/usr/bin/env node
/**
 * slice-brief.mjs — extracts ONE slice from a plan file plus compact project context,
 * so the builder never has to re-read the whole plan or chat history.
 *
 * Usage:
 *   node slice-brief.mjs [--root <project-root>] [--plan <path>] [sliceNumber | --next] [--status]
 *
 * Default: picks active plan from .forge/now.md ("Plan:" line) or newest plan in .forge/plans/,
 * and selects the first slice whose "- Done:" line is not "yes".
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

function readIfExists(p) {
  return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
}

function findPlanFile(root, explicitPlan) {
  if (explicitPlan) {
    const abs = path.isAbsolute(explicitPlan) ? explicitPlan : path.join(root, explicitPlan);
    if (!fs.existsSync(abs)) throw new Error(`Plan file not found: ${abs}`);
    return abs;
  }
  const nowText = readIfExists(path.join(root, '.forge', 'now.md'));
  const m = nowText.match(/^Plan:\s*(.+)$/m);
  if (m && m[1].trim() !== 'none') {
    const candidate = path.join(root, m[1].trim().replace(/^['"]|['"]$/g, ''));
    if (fs.existsSync(candidate)) return candidate;
  }
  const plansDir = path.join(root, '.forge', 'plans');
  if (!fs.existsSync(plansDir)) throw new Error('No .forge/plans/ folder found. Run braining or slicing first.');
  const files = fs
    .readdirSync(plansDir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => ({ f, mtime: fs.statSync(path.join(plansDir, f)).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime);
  if (!files.length) throw new Error('No plan files in .forge/plans/. Run braining or slicing first.');
  return path.join(plansDir, files[0].f);
}

export function parseSlices(planText) {
  // Match headings like "### Slice 2: Title" (tolerates "Slice 2." or "## Slice 2:")
  const re = /^#{2,3}\s*Slice\s+(\d+)\s*[:.)-]?\s*(.*)$/gim;
  const matches = [...planText.matchAll(re)];
  return matches.map((m, i) => {
    const start = m.index;
    const end = i + 1 < matches.length ? matches[i + 1].index : planText.length;
    const raw = planText.slice(start, end).trim();
    // Cut off a trailing next top-level section (## Summary etc.) inside last slice
    const nextSection = raw.indexOf('\n## ');
    const body = nextSection !== -1 ? raw.slice(0, nextSection).trim() : raw;
    const doneMatch = body.match(/^[-*]\s*Done:\s*(yes|no|true|false)/im);
    return {
      number: Number(m[1]),
      title: m[2].trim() || `Slice ${m[1]}`,
      done: doneMatch ? /yes|true/i.test(doneMatch[1]) : false,
      depsText: (body.match(/^[-*]\s*Depends on:\s*(.+)$/im)?.[1] ?? 'none').trim(),
      body,
    };
  });
}

export function buildBrief(rootDir, options = {}) {
  const root = path.resolve(rootDir);
  const planPath = findPlanFile(root, options.plan);
  const planText = readIfExists(planPath);
  const slices = parseSlices(planText);
  if (!slices.length) {
    throw new Error(`No "### Slice N:" blocks found in ${path.relative(root, planPath)}. Run slicing to format the plan.`);
  }
  const doneCount = slices.filter((s) => s.done).length;

  if (options.frontier) {
    const doneNums = new Set(slices.filter((s) => s.done).map((s) => s.number));
    const ready = slices
      .filter((s) => {
        if (s.done) return false;
        if (/^previous$/i.test(s.depsText)) {
          const prev = slices.filter((x) => x.number < s.number).slice(-1)[0];
          return prev ? prev.done : true;
        }
        const nums = (s.depsText.match(/\d+/g) ?? []).map(Number);
        return nums.every((n) => doneNums.has(n));
      })
      .map((s) => `${s.number} (${s.title})`);
    return `Frontier (${doneCount}/${slices.length} done, ready slice numbers: ${ready.length ? ready.join(', ') : 'none'}):`;
  }

  if (options.status) {
    const next = slices.find((s) => !s.done);
    return `Plan: ${path.relative(root, planPath)} — Slice ${next ? next.number : slices[slices.length - 1].number} of ${slices.length} (${doneCount}/${slices.length} done)\nNext: ${next ? next.title : 'all slices done'}`;
  }

  let target;
  if (options.sliceNumber !== undefined && options.sliceNumber !== null) {
    target = slices.find((s) => s.number === Number(options.sliceNumber));
    if (!target) throw new Error(`Slice ${options.sliceNumber} not found in plan.`);
  } else {
    target = slices.find((s) => !s.done) ?? slices[slices.length - 1];
  }

  const nowText = readIfExists(path.join(root, '.forge', 'now.md'));
  const blockersMatch = nowText.match(/^## Blockers\s*\n([\s\S]*?)(?=\n#|$)/m);
  const inlineBlockers = nowText.match(/^[-*]?\s*Blockers?:\s*(.+)$/im)?.[1] ?? '';
  let blockers = (blockersMatch ? blockersMatch[1].trim() : inlineBlockers).trim();
  if (/^(none|no blockers)$/i.test(blockers)) blockers = '';

  // Locked decisions from plan (keep compact, max 25 lines)
  const lockedMatch = planText.match(/## (?:Locked decisions|Locked context)\n([\s\S]*?)(?=\n## |$)/);
  const locked = lockedMatch
    ? lockedMatch[1].split('\n').filter((l) => l.trim().startsWith('-') || l.trim().startsWith('D-')).slice(0, 25).join('\n')
    : '';

  // Active decisions from decisions.md (only locked section, max 20 bullets)
  const decisionsText = readIfExists(path.join(root, '.forge', 'decisions.md'));
  const activeDecisions = decisionsText
    .split('\n')
    .filter((l) => /^\s*-\s*(?:D-\d+|superseded)/.test(l) && !l.includes('superseded by'))
    .slice(0, 20)
    .join('\n');

  // User-facing acceptance criteria (compact, max 15 lines)
  const accMatch = planText.match(/## Acceptance[^\n]*\n([\s\S]*?)(?=\n## |$)/i);
  const acceptance = accMatch
    ? accMatch[1].split('\n').filter((l) => l.trim().startsWith('-')).slice(0, 15).join('\n')
    : '';

  // WIP / dirty tracked-file detection (crash or mid-slice interruption safety)
  let wipNote = '';
  const inProg = nowText.match(/^In progress:\s*(.+)$/im)?.[1]?.trim() ?? '';
  let dirtyCount = 0;
  try {
    const gs = spawnSync('git', ['status', '--porcelain', '--untracked-files=no'], { cwd: root, encoding: 'utf8', timeout: 3000 });
    if (gs.status === 0) dirtyCount = gs.stdout.split('\n').filter((l) => l.trim()).length;
  } catch { /* not a git repo or git missing */ }
  const hasActiveWip = inProg && !/^none$/i.test(inProg);
  if (hasActiveWip || dirtyCount > 0) {
    wipNote = `WIP DETECTED (${hasActiveWip ? `In progress: ${inProg}` : 'no In-progress marker'}; ${dirtyCount} modified tracked file(s) in git). Run 'git status --short' and 'git diff' FIRST to see partial work — finish/resume it cleanly instead of duplicating or blindly committing.`;
  }

  const parts = [
    `SLICE ${target.number} of ${slices.length} (${doneCount}/${slices.length} already done) — ${target.title}`,
    `Plan file: ${path.relative(root, planPath)} (mark "- Done: yes" here after Verify passes)`,
    '--- SLICE BRIEF ---',
    target.body,
  ];
  if (acceptance) parts.push('--- ACCEPTANCE (user outcomes to satisfy) ---', acceptance);
  if (locked) parts.push('--- LOCKED PLAN DECISIONS (never re-ask) ---', locked);
  if (activeDecisions) parts.push('--- PROJECT DECISIONS ---', activeDecisions);
  if (blockers && blockers !== 'None') parts.push('--- ACTIVE BLOCKERS ---', blockers);
  if (wipNote) parts.push('--- WIP / UNCOMMITTED STATE ---', wipNote);
  parts.push('--- RULES ---', 'Smallest complete change; surgical diff; test non-trivial logic; keep root clean (scratch in .forge/tmp/); never push.');
  return parts.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const valAfter = (flag) => {
    const i = args.indexOf(flag);
    return i !== -1 ? args[i + 1] : undefined;
  };
  const root = valAfter('--root') ?? process.cwd();
  const plan = valAfter('--plan');
  const positionalNum = args.find((a) => /^\d+$/.test(a));
  try {
    console.log(buildBrief(root, {
      plan,
      status: args.includes('--status'),
      frontier: args.includes('--frontier'),
      sliceNumber: args.includes('--next') || args.includes('--frontier') ? null : (positionalNum ?? null),
    }));
  } catch (err) {
    console.error(err.message);
    process.exitCode = 2;
  }
}
