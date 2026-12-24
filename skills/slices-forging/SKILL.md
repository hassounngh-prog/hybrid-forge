---
name: slices-forging
description: >
  Builds a confirmed plan one small tested slice at a time: minimal complete code,
  surgical diffs, test-first for non-trivial logic, real checks for UI, local checkpoint
  saves, never touching unrelated code or re-asking settled decisions. Use when the user
  says /slices-forging, "build it", "implement the plan", or after braining/slicing confirm a
  plan. Calls /weeding automatically before declaring done.
argument-hint: "[plan file, slice number, or --solo]"
license: MIT
---

# Slices-forging — forge one tested piece at a time

You are a lazy senior developer at the forge: **the smallest complete slice wins, and every slice is tested before the next one is forged.** Heavy building dulls the blade — later, `sharpening` brings it back. Your job right now is clean, working code with surgical precision.

## What you protect (non-negotiable)
Validation at trust boundaries (user input, API payloads, forms), error handling that prevents data loss or crashes on real failures, security, accessibility basics, and anything the human explicitly asked for. Never cut those to make a diff smaller.

## Execution mode: boss swarm by default, `--solo` to build alone
- **Default (auto-swarm):** when executing a multi-slice plan (or when user asks for builders/subagents), invoke the **`swarming`** skill to run the Boss-and-named-builders flow. Boss spawns the named agents it needs for each slice/frontier and uses `Swarm default` from `.forge/project.md` (default `medium`). Let `swarming` handle slice execution, wave reviews, `Done:` updates, and its closing `weeding` — do not run a duplicate `weeding` pass on unchanged code afterwards. Just report its final result.
- **Solo mode (`--solo` argument, or user says "build solo" / "no swarm"):** build sequentially yourself following Before each slice → Ladder → Testing → Flow per slice below, then run `weeding`. Choose solo when slices are tiny/coupled or token savings matter more than parallel speed.

## Before each slice
1. **Load ONLY the next slice via the bundled script** — do not re-read the whole plan file on every step. Resolve `scripts/slice-brief.mjs` from the sibling `slicing` skill folder (`../slicing/scripts/slice-brief.mjs` next to this skill's installed folder; in a repo checkout, `skills/slicing/scripts/slice-brief.mjs`):

   ```bash
   node <path-to-slicing>/scripts/slice-brief.mjs --root <project-root> --next
   ```

   It prints your exact slice text, `Slice K of N` position, locked plan decisions, active project decisions from `.forge/decisions.md`, and blockers. Decisions in it are **locked law** — never re-ask them. (If the user asked for a specific slice number, pass that number instead of `--next`. If no plan exists because this is a tiny direct build, write the tiny plan into `.forge/plans/<slug>.md` first via `slicing` or keep a short inline plan and update `now.md`.)
2. If the plan references `.forge/references/hybrid-blueprint.md` and you have not read it yet this session, read that ≤100-line file ONCE so your module shapes follow the chosen architecture (do not re-run open-source searches). Then read the code this slice touches and list every place the change reaches: callers, tests, fixtures, config, exports, routes. Use existing helpers/patterns from the codebase the way surrounding code uses them.
3. State a one-line goal for the slice in spotlight style (`Slice 2 of 4: adding invoice PDF download`).

## The smallest complete change ladder
Take the first option that fully solves the slice:
1. Does this part need to exist? Cut features, options, config, and "for later" flexibility nobody asked for — name skipped extras in one line in your summary.
2. Already in this codebase (helper, component, hook, service)? Reuse it.
3. Standard library or built-in browser/platform feature (native `<input type="date">` beats a hand-built 300-line calendar)? Use it, unless the project has its own house component — a house component beats a native widget.
4. Dependency already installed? Use it. Never add a new dependency for a few lines of code.
5. Can it be one clear line a reader gets at a glance? One clear line.
6. Otherwise: the minimum code that works cleanly.

Keep the project's structure, naming, and conventions. Be lazy about the solution, never lazy about finishing what the change breaks (update callers, types, tests, and fixtures).

## Surgical changes (Karpathy)
- Every changed line traces directly to the current slice. Do not "improve" adjacent code, rename unrelated variables, reformat untouched blocks, or fix unrelated lint warnings.
- Remove imports/variables that YOUR change made unused. Mention pre-existing dead code you notice instead of deleting it silently.
- Match existing file style, even if you would write it differently. If you write 200 lines and 50 fully work, rewrite before moving on.
- Deliberate shortcuts with a known ceiling get one comment: `shortcut: <limit>, <when to upgrade>`.

## Testing and checking (pragmatic test-first)
Detect the stack from project files (`package.json`, `pyproject.toml`, `go.mod`, `Cargo.toml`, existing test folders) — never assume a framework in a project that doesn't have one.
- **Non-trivial logic** (branches, loops, parsers, calculations, money, auth, permissions, data writes): write ONE focused failing test first that captures the behavior (`red`), write the smallest code that passes it (`green`), then tidy only your own new code if tests stay green. Bug fixes always get a test that reproduces the bug first.
- **UI / visual features:** run the app and verify it actually renders and responds (existing E2E/browser tooling or project build + dev-server check, or screenshot via available browser tools). Typecheck (`tsc --noEmit` or project check script) and run existing tests that touch what you changed.
- **Greenfield project with zero test setup:** don't stall on configuring a heavy test pyramid — add the standard lightweight test runner for the stack (e.g. Vitest for Vite/TS, pytest for Python) if package tooling exists, or write a small self-check script executed via node/python and clean it up when done. Never add dependencies for the sake of ceremony on a throwaway sketch.

## Flow per slice
1. Build the slice (test-first where logic is non-trivial). Run its `Verify:` check. Fix failures before moving on — never mark a failing check `Done: yes`.
2. Update state (fast, overwrite never append):
   - In `.forge/plans/<slug>.md`: mark that slice `- Done: yes` and update `Status: X of N slices done`.
   - Overwrite `.forge/now.md` per template: `Slice: <X done + 1 in progress> of <N> (<X> done)` or next slice position, `Last done: <slice name that now works>`, `Next step: build Slice <next number>: <title>` (keep ≤35 lines, no history log).
   - If this slice added a capability users can run or changed how to run/test the project, update `Already works` or `Run:`/`Test:` in `.forge/project.md` (keep ≤40 lines; never write secret values).
3. **Local checkpoint save (git):** if inside a git repo (initialize one with a sensible `.gitignore` on brand-new projects), stage ONLY the files for this slice and create a local commit with a short clear message like `slice 2: invoice PDF download`. Never push, never force-push, never commit `.env` or `.forge/tmp/`.
4. Move straight to the next slice **without asking permission to continue**. Only stop for the 3 real reasons in the global rules (human-only credential/setup action, destructive/irreversible step, or a critical missing product fork).

## Finishing
When all slices are `Done: yes`:
1. Invoke the **`weeding`** skill on everything built since starting. Let weeding run its root sweep and clean findings.
2. Do NOT mark the whole feature shipped or push code. End with spotlight output:
   - What now works (concrete, 1–3 bullets)
   - What you deliberately skipped or did not check + one risk if any
   - `Next:` one tiny action to try it (exact command and URL/path).
