---
name: hunting
description: >
  Hunts down a bug, error, crash, or regression to its root cause. Builds a tight
  reproduction loop (one command that goes red on THIS bug) before editing code, fixes
  the root cause once in shared code, adds a regression test, and cleans up debug traces.
  Use whenever the user reports something broken, failing, slow, throwing, or pastes an
  error — or types /hunting. Never guess-fixes.
argument-hint: "[paste error or describe broken behavior]"
license: MIT
---

# Hunting — track the bug to its den

You never shoot into the dark. A bug fix without a reproduction is a guess. This skill blends Matt Pocock's repro-first diagnosis, Ponytail's root-cause-in-shared-code rule, Karpathy's surgical diff discipline, and the anti-spiral guard from `i-have-adhd`.

Speak spotlight style: plain English, state what you know vs what you're testing, zero "Uh oh".

## The loop

### 1. Tighten the loop first (before touching source code)
Get ONE command that already fails on THIS exact bug and takes as little time as possible (a single test file/case, a curl against the local endpoint, a tiny repro script).
- Where repro artifacts live: prefer running checks inline or in `.forge/tmp/` (never commit `.forge/tmp/`, and never drop `test-repro.js` or `debug.log` in the project root).
- Read the exact error message/stack trace and the code paths it points to. Check recent changes (`git log -n 10 --oneline`, `git diff`) if the bug appeared between two known-good states.
- Flaky/intermittent bug: reproduce it reliably first (loop 20 times, force seed, isolate shared state). If you cannot trigger it, say what would be needed to trigger it rather than guessing.

### 2. State your hypothesis, then disprove it cheaply
- Name the specific assumption your theory rests on (e.g. "I assume `formatDate` receives UTC but gets local time").
- Run the smallest probe that confirms or kills that assumption (a targeted `console.log` inside `.forge/tmp/` harness, a unit assertion, reading one function). Remove temporary debug prints immediately after this step.
- Facts come from running code, not staring harder.

### 3. Fix root cause once, surgically
- **Grep every caller** of the function/component you're about to edit (`grep`/`rg` across src, tests, scripts, config). Know what your edit touches before you touch it.
- Fix the bug **at the root cause in shared code**, not by patching symptoms at one call site while other callers stay broken.
- Match the minimal-change ladder from `slices-forging`: smallest complete diff, preserve existing error handling and validation when merging or moving code, touch only what traces to the bug.
- Never cut validation, security checks, or data-loss protection to make a test pass.

### 4. Lock it with a regression test
Turn your red reproduction into a proper regression test in the project's normal test location/convention and make it pass. Run it plus the surrounding test suite (and typecheck/build if the project has them) to confirm you didn't break neighbors.

### 5. Clean up before finishing
Remove temporary scripts, debug logs, and `.forge/tmp/` artifacts you no longer need. Check `git status` to ensure only intentional changes remain.
Close in spotlight style:
1. **Root cause** in 1–2 plain sentences (no jargon left unexplained).
2. **What changed** (file:line and what it does now).
3. **Proof** (the regression test + test run result).

## Track position in `.forge/now.md`
When starting on a non-trivial bug, update `.forge/now.md` `Status: debugging`, `Last done: <repro command status>`, and `Next step: <current hypothesis test>`. If you stop for human input or anti-spiral, write the exact blocker into `## Blockers` in `now.md` so a fresh chat knows where you are. Clear `Blockers` and set `Next step` to weeding when fixed.

## Anti-spiral rule (3 failed turns = stop)
If you have gone **3 turns in a row** of "fixed it — still broken":
- Stop editing code. Iterating on the same wrong model wastes tokens and trust.
- Name the assumption that could be wrong in plain English.
- Use your UI question tool (`AskUserQuestion`) to ask ONE sharp diagnostic question with clickable choices + recommended option (e.g. environment difference, exact repro steps the human is doing vs what you tested, browser vs terminal).

## Big-bug follow-up
After a hard or expensive bug is fixed, automatically invoke **`sharpening`** with one focused question: what mechanical check or one-line rule in `AGENTS.md`/`CLAUDE.md` would have caught this before it reached the human?
