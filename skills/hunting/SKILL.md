---
name: hunting
description: "Find root cause of bugs, errors, or slow behavior via reproduction loop first. Use when user reports broken behavior or pastes an error."
disable-model-invocation: false
argument-hint: "[paste error or describe broken behavior]"
license: MIT
---

# Hunting — reproduce first, fix root cause once

No fix without reproduction. A guess that happens to turn a test green is still a bug hiding somewhere else.

## 0. Redact secrets first (every log, paste, and command output)
Before quoting stack traces, env dumps, HTTP headers, or DB URLs into chat or files, replace secret material with `<REDACTED>`: API keys (`sk-...`, `ghp_...`), `Bearer`/`Authorization` values, passwords, and `user:pass@` in database URLs. Never read `.env` files to debug (safety shield blocks it anyway) — reference variable names only.

## 1. Build one tight feedback loop (red on THIS bug)
Get ONE fast command that already fails on the exact reported bug: single test case, `curl` against local endpoint, or small script in `.forge/tmp/` (never in root).
- Read the exact error and trace frames. Check recent changes (`git log -n 10 --oneline`, `git diff`) if regression.
- **Minimize the repro:** cut inputs, setup steps, and dependencies one by one — keep cutting until removing any remaining piece makes the bug disappear. Smallest repro points straight at the root cause.
- **Intermittent/flaky:** loop 20+ runs or force seed/ordering until it fails reliably. If you truly cannot trigger it after honest effort, state what trigger condition is missing — do not blind-edit.

## 2. Hypotheses: 3–5 ranked, falsifiable (not 1 guess)
List **3–5 ranked hypotheses** in 1 line each with its **disproof test**: `"H1: <cause> — if true, <probe> shows <expected>; if false, probe disproves it"`.
- Pick probes that distinguish hypotheses cheaply (one targeted assertion, trace of input/output, bisecting data).
- **Tagged debug logs only:** any temporary `console.log` goes in `.forge/tmp` scripts or carries a unique prefix `[DEBUG-<4chars>]` so cleanup is one grep. Remove every tagged log before finishing.
- Facts come from running code, never staring harder.

### Performance regression branch (slow, not crashing)
1. Measure a **reproducible baseline timing number first** (same command, warm runs, median of 5) — no perf claim without numbers before AND after.
2. Narrow culprit by bisecting commits (`git bisect run <test-cmd>` when tree is clean or work stashed safely with user OK) or profiling section timings.
3. Fix bottleneck minimally and prove the metric improved with before/after numbers.

## 3. Fix root cause once, surgically
- **Grep every caller** of the function/module you touch before editing.
- Fix at the **shared root cause**, not a symptom patch at one call site while other callers stay broken. Match minimal-diff rules: preserve validation, error handling, and security checks; touch only lines tracing to the bug.

## 4. Regression test + full neighbor check
Turn the minimized red repro into a real regression test in the project's normal test location (fails without fix, passes with fix — verify both). Run surrounding test suite, typecheck, and build. Confirm `grep -rn "\[DEBUG-"` finds zero leftover debug logs and `git status` shows only intentional files.

## Position tracking & 3-turn spiral cap
- Update `.forge/now.md` on start: `Status: debugging`, `In progress: debugging <short symptom>`, `Last done: <repro command status>`, `Next step: <current hypothesis probe>`. On blocker/stop write exact blocker in `## Blockers`. On fix set `In progress: none`, `Next step: weeding` and run **`weeding`** (changed-only review of your fix).
- **Anti-spiral (3 failed red→green attempts on wrong model):** STOP editing. State the assumption that could be wrong in plain English and ask ONE sharp UI question card with clickable choices + Recommended option (e.g. env mismatch, real repro steps vs tested, browser vs terminal).

## After a hard bug
Invoke **`sharpening`** once (only if a reusable lesson emerged) to turn the lesson into a lint/test check or one short rule.
