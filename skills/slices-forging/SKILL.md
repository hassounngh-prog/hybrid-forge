---
name: slices-forging
description: "Build a confirmed plan slice by slice with minimal tested code. Use on /slices-forging, "build it", "implement the plan", or after braining/slicing."
disable-model-invocation: false
argument-hint: "[plan file, slice number, or --solo]"
license: MIT
---

# Slices-forging — forge one tested slice at a time

Smallest complete slice wins, and every slice passes its verification check before the next starts.

## Never cut corners on (non-negotiable)
Validation at trust boundaries (forms, API payloads), error handling on real failures, security checks, accessibility basics, and anything the human asked for. Never cut those to shrink a diff.

## Execution mode: boss swarm default, `--solo` to build alone
- **Default:** on a multi-slice plan, invoke **`swarming`** (Skill tool; it uses `.forge/project.md` `Swarm default:` = `medium` unless changed). `swarming` handles slice building, wave verification, `Done:` updates, local checkpoint commits, and closing `weeding` — do not run a duplicate `weeding` after it finishes. Report its result.
- **`--solo` (or "build solo" / "no swarm"):** build sequentially yourself with the steps below, then run `weeding`. Also use solo for tiny 1-slice tasks, tightly coupled slices, or when user prefers token savings over parallel speed.

## Before each slice (solo)
1. Run `node ../slicing/scripts/slice-brief.mjs --root <project-root> --next` (extracts ONLY the next slice brief, locked decisions, project decisions, acceptance lines, and WIP status — never re-read the whole plan each step). Pass a slice number instead of `--next` if user named one.
2. **Mark WIP in `.forge/now.md` BEFORE editing:** set `Status: building`, `Slice: X of N`, `In progress: Slice X — <title>`, and `Next step: <what you are doing now>`. Overwrite this line to `In progress: none` after the slice's green checkpoint commit. (Protects against mid-slice crashes: a fresh session sees `In progress` + dirty `git status` and inspects the partial diff before committing or overwriting.)
3. If `.forge/references/hybrid-blueprint.md` exists and you haven't read it this session, read it ONCE (≤100 lines) for module shape. Read only the code this slice touches (plus callers, tests, exports). `Touches:` in the plan is an **ownership boundary**, not a jail — create/edit helper files the slice genuinely needs, avoid touching other parallel builders' `Touches` files without boss coordination.

## Smallest complete change ladder
1. Cut unrequested features, flags, and "for later" flexibility (mention skipped extras in 1 line).
2. Reuse an existing helper/component/service in this codebase.
3. Use standard library / native browser feature (e.g. `<input type="date">`) — unless project has its own house component.
4. Use a dependency already installed. Never add a new dependency for a few lines of code.
5. Write the minimum clear code that works cleanly and follows project naming/structure. Update all callers, types, tests, and fixtures your change affects.
- Surgical diff: touch only lines tracing to this slice; never reformat/rename unrelated code; remove imports your change orphaned (mention pre-existing dead code, don't silently delete it). Comment known-limit shortcuts as `shortcut: <limit>, <upgrade>`.

## Test-first with 4 anti-patterns banned (non-trivial logic)
Detect stack from `package.json`/`pyproject.toml`/existing tests — never assume a framework. **Non-trivial logic** (branches, parsers, money, auth, data writes) and **every bug fix**: red → green → refactor **one behavior at a time**:
1. **Red:** write ONE focused failing test that fails for the RIGHT reason (run it, confirm failure message is the missing behavior, not a typo/import error). Expected values come from independent literals/spec (`expect(total).toBe(1250)`), NEVER computed by the same formula being tested (`expect(total).toBe(price * qty)` is tautological and proves nothing).
2. **Public behavior, not internals:** test through exported functions/endpoints/components, not private helper internals or heavy mocks of your own modules — harmless refactors must not break tests.
3. **No mock drift:** mocks of external services (Stripe, Supabase, APIs) must match real response shapes from docs or a real captured payload. A mock you invent passing while real API differs is a fake pass. Run mechanical checks (typecheck/lint) too — they catch real integration errors mocks hide.
4. **Green, minimal:** write smallest code to pass, then tidy only your own new code while green. Never write 10 tests upfront then 10 implementations (horizontal slicing).

**UI / visual work:** run the app and verify render/interaction via existing browser/E2E tools (or dev-server + HTTP probe via `../weeding/scripts/verify-boot.mjs --boot`). **Greenfield zero-test setup:** add lightweight runner only if package tooling already exists (e.g. Vitest); for throwaway sketches use a quick script check in `.forge/tmp/` and clean it up.

## Flow per slice & closing
1. Run slice `Verify:` command. Never mark a failing slice `Done: yes`. Stuck on same failure after 3 fix attempts → invoke `hunting` (or stop with 1 plain report).
2. On green: mark slice `- Done: yes` and `Status: X of N slices done` in `.forge/plans/<slug>.md`; overwrite `now.md` (`Slice` progress, `In progress: none`, `Last done`, `Next step: build Slice <next>`, ≤35 lines); update `project.md` `Already works` / `Run:` / `Test:` if facts changed (never secret values).
3. **Local checkpoint git commit:** `git add <slice files only>` (never `git add .` — `.forge/` is gitignored for privacy and `.env` must never be staged) and commit `slice <N>: <short name>`. Never push or force-push.
4. Continue immediately to next slice — pause only for the 3 real reasons (human-only setup: use `setup-wizard.mjs` below; destructive action; real product fork).
5. When all slices `Done: yes`, invoke **`weeding`** once. Close with what works (1–3 bullets), skipped/unchecked items, and one `Next:` action (exact command + URL/path to try).

## Human-only secret/API-key setup (never paste keys in chat)
When build needs an API key, OAuth secret, or dashboard setup: write a small spec JSON to `.forge/tmp/wizard/<slug>.json` (`{"vars":[{"name":"STRIPE_SECRET_KEY","label":"Stripe secret key","url":"https://dashboard.stripe.com/apikeys","secret":true,"pattern":"^sk_"}]}`) and give the human ONE command to run in **their own terminal**:
`node <abs-path-to-braining>/scripts/setup-wizard.mjs --root . --spec .forge/tmp/wizard/<slug>.json` (add `--gh-secrets` if they also want CI secrets in GitHub).
Script opens the dashboard, masks typed keys, writes `.env` with 600 permissions + `.env.example` + `.gitignore` — **keys never enter chat**. When human says "done", verify with `--check` flag (prints only missing var names, never values).
