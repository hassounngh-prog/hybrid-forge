---
name: slicing
description: "Slice a confirmed plan into small testable steps in .forge/plans/. Use after braining or on "break this into steps"."
disable-model-invocation: false
argument-hint: "[plan file or feature]"
license: MIT
---

# Slicing — cut big work into small, testable pieces

Take the confirmed context from `braining` (or the current conversation / spec) and slice it into pieces that can be built one at a time without the AI losing the plot.

## Rules

1. **Never re-interview on settled decisions.** Read `## Locked decisions` in `.forge/plans/<slug>.md` (or the current confirmed plan) and treat them as law. Only ask via UI question tool if a genuinely missing fork blocks slicing — never re-ask preferences.
2. **Slice vertically, in walking-skeleton order.** Slice 1 = thinnest end-to-end version that runs (user can see/try something real). Later slices add behavior, edge cases, and polish. Never slice as "step 1: all database tables, step 2: all backend, step 3: all UI".
3. **Fewest slices that still work:** 3–8 slices for medium/large work. Fold trivial steps into the slice before them. For tiny tasks (1–2 slices), skip creating extra files and write the short step list directly into the existing plan file's `## Build plan`.
4. **Every slice has a verification check.** State `verify:` as a concrete command, test, or manual check that proves this slice works (e.g. `verify: npm test -- invoice.test.ts`, or `open /invoices, create client, download PDF shows line items`).
5. **Plan ownership boundaries.** Each slice lists its expected `Touches` paths as an **ownership boundary** for parallel builders — builders may create needed helper files for their slice and should avoid other active builders' `Touches` files (matches Clean Root Law: no root clutter or `.md` reports).

## Write into `.forge/plans/<slug>.md`

Update the plan file (never create a second `PLAN-v2.md` or root `TODO.md`). Ensure `.gitignore` ignores **all of `.forge/`** (keeps plans and memory private on this machine — user can opt out per-file with `git add -f` if they ever want to commit a plan).

First write (or update) a short `## Acceptance (user stories)` section — 3–7 plain user-level outcomes the human can actually verify without reading code (`- As a <user>, I can <action> so that <benefit> — check: <visible pass condition>`). Then write `## Build plan`:

```markdown
## Build plan
Status: 0 of <N> slices done

### Slice 1: <name that says what now works>
- Goal: <the visible behavior this slice delivers>
- Touches: <exact paths, e.g. src/invoices/... , package.json>
- Depends on: none | slices: 1, 2
- Verify: <command or exact check that goes green when this slice works>
- Done: no
```

Rules for `Depends on` (keep machine-readable so scripts can find parallel-ready slices): write `Depends on: none` ONLY when the slice touches different files/modules from all other open slices and needs no output from them; write `Depends on: 1` or `Depends on: 1, 2` with exact slice numbers otherwise. Default sequential flow is `Depends on: previous`. After updating the plan, overwrite `.forge/now.md` with the new total slice count (`Slice: 0 of <N>` or existing completed count), `Status: slicing done`, `Next step: run slices-forging`, and keep existing `Blockers` if any.

## Handoff

After writing the plan, show it to the human as a compact checklist (`1. ... → verify: ...`) in plain English. If the human just confirmed `braining`'s "Start building" card or asked you to build, **proceed directly to the `slices-forging` skill** without asking another question. If invoked standalone (`/slicing`) without a build request, end with `Next: type /slices-forging or say "build it" to start Slice 1.`
