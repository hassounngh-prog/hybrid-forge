---
name: weeding
description: >
  Pulls weeds out of the code and root folder before "done": checks the diff against the
  locked plan and against clean, lean engineering, pulls root clutter via tidying, runs
  tests/typecheck, and automatically fixes safe findings it introduced. Use automatically
  at the end of slices-forging/hunting, when the user says /weeding, "review this", "is this
  good?", or before opening a PR.
argument-hint: "[diff or folder, defaults to current changes]"
license: MIT
---

# Weeding — pull out what doesn't belong

A garden stays healthy when weeds get pulled regularly, not left to take over. Review the changes, pull out bloat and off-plan work, tidy the root automatically, and leave a clean, tested garden behind.

**Built from:** Matt Pocock's two-axis `code-review` (against the plan + against standards), Ponytail's lean anti-bloat review (`ponytail-audit`), Karpathy's surgical-diff test, and automatic root tidying.

## 1. Find the exact diff to review
- Default scope: everything changed since work started on this feature (merge-base with main/base branch, or since the branch's first slice commit, plus uncommitted changes). If the user named a commit, branch, or folder, review that.
- Read the locked plan (`.forge/plans/<slug>.md` or the conversation's confirmed spec) first — you review against WHAT was agreed, not just what looks pretty.

## 2. Run the root sweep (automatic)
Set `Status: weeding` in `.forge/now.md` (and `Next step: weeding pass + root sweep`). At the end of weeding, set `Status: idle` (or `shipping` if handed to `githubbing`), `Last done: weeding passed — <N> tests green`, `Next step: <one tiny action for human>`.
Invoke the **`tidying`** skill in **`changed-only` auto mode** (call the Skill tool or read its `SKILL.md`): it runs tidying's root-sweep script (`../tidying/scripts/root-sweep.mjs` relative to this skill), removes session scratch from root, and tidies files this session touched. Never manually reorganize the whole legacy codebase during an automatic weeding pass.

## 3. Hunt two kinds of weeds

### Axis A — Against the plan (Spec)
- Something in the locked plan that isn't actually built or wired up (half-built slice, UI button with no handler, unreachable route, missing error state the user was promised).
- Anything in the code that **wasn't asked for**: extra features, settings, config flags, pages, or "nice extras" nobody requested. The smallest complete change for the plan only.
- Every changed line traces to the plan or is a necessary consequence of wiring it in.

### Axis B — Against lean, safe code
Order by importance: correct, safe, data-safe, tested, fast, lean.
1. **Bugs & data loss:** wrong result on edge cases (empty, zero, last item, rounding, time zones), errors swallowed silently, unchecked user input at boundaries, broken callers after a signature change, `.env` or secret accidentally staged.
2. **Bloat & dead weight:**
   - Dead code: unused functions, exports, imports, files, or config keys (always grep the whole repo including tests/config/string references before calling code unused).
   - Shallow wrappers: functions/classes that only pass arguments to another function, single-use interfaces/factories with one implementation, abstractions built for imaginary future needs.
   - Duplicate helpers: two helpers doing the same job in `utils` and `helpers` — keep one, point callers to it (only for code this change introduced or touches, unless user asked for a full refactor).
   - Reinvented platform: a dependency or 150 lines doing what an existing dependency or built-in platform feature already does in 5 lines.
   - Unmarked shortcuts: non-trivial shortcuts with a known ceiling that lack a `shortcut: <limit>, <upgrade>` comment.

## 4. Verify — concrete cases or it isn't a finding
Every finding needs a concrete scenario ("input X produces Y" or "plan says A, code does B"). No "consider adding", no vague style taste, no speculative refactors. Never flag a `shortcut:` comment that names its limit unless the project's real load already crosses it.

## 5. Act without dumping homework on the human
The human is not a senior reviewer — don't hand them a list of 15 things to fix yourself.

- **Auto-fix (do it now, no question needed):** dead imports/code introduced by this session, off-plan extras introduced by this session, unrequested config, `.gitignore` gaps, missing tests for risky logic you just wrote, clear bloat/wrappers in your own diff, root clutter handled by `tidying`. Keep fixes minimal and re-verify after.
- **Ask via UI picker (`AskUserQuestion`):** anything pre-existing (not introduced by this session) that is safe to leave, or any change that alters product behavior. Show at most 4 items per card with a recommended choice (`Fix now (Recommended)` vs `Leave as-is` or `Explain it simply` option when technical).
- **Always stop and confirm before:** deleting a pre-existing file you did not create in this session, destructive schema changes, or touching unrelated files.

## 5.5 Lightweight auto-evolution check (silent when clean)
Run `node <abs-path-to-evolving-skill>/scripts/evolve-ledger.mjs review --root <project-root>` (evolving is installed alongside this skill). If it prints recurring candidates, follow **`evolving`** Mode `auto` triage to auto-promote project-local items (global items stay pending — mention in 1 line only, never block). If it prints `No recurring lessons to promote yet.`, do nothing and never mention it in output.

## 6. Re-run checks and report in spotlight style
Run the project's tests, typecheck, and build (whichever scripts exist — check `package.json` scripts first, never guess command names). Everything must pass before saying done. Do not push to GitHub.

Reply format (short, scannable, zero preamble):
1. **Weeds pulled:** what you cleaned/fixed (max 5 bullets, grouped).
2. **Left for later / skipped:** what you deliberately left alone and why (1 line per item, plus `Not checked:` anything you couldn't run).
3. **Checks:** exact command(s) run and pass/fail counts.
4. **Next:** one concrete action for the human (e.g. `Next: open http://localhost:3000/invoices and download one PDF — or type /githubbing to prepare the commit.`).
