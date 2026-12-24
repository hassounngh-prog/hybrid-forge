---
name: slicing
description: >
  Slices a confirmed plan, spec, or conversation into 3-8 small vertical slices
  (steps), each producing a working, testable piece and declaring its own verification
  check, saved into .forge/plans/. Use after braining confirms context, when a task is
  too big for one context window, or when the user says /slicing or "break this into
  steps". Skips ceremony for tiny tasks.
argument-hint: "[plan file or feature]"
license: MIT
---

# Slicing — cut big work into small, testable pieces

Take the confirmed context from `braining` (or the current conversation / spec) and slice it into pieces that can be built one at a time without the AI losing the plot.

**Quality engines inside:** Matt Pocock's spec synthesis and tracer-bullet slicing (each slice cuts through the stack to deliver a visible piece of value, not a horizontal layer of "all models" then "all APIs"), with Ponytail's minimalism and Karpathy's verifiable goals. Heavy ceremony (issue trackers, GitHub labels, ticket graphs) is removed.

## Rules

1. **Never re-interview on settled decisions.** Read `## Locked decisions` in `.forge/plans/<slug>.md` (or the current confirmed plan) and treat them as law. Only ask via UI question tool if a genuinely missing fork blocks slicing — never re-ask preferences.
2. **Slice vertically, in walking-skeleton order.** Slice 1 = thinnest end-to-end version that runs (user can see/try something real). Later slices add behavior, edge cases, and polish. Never slice as "step 1: all database tables, step 2: all backend, step 3: all UI".
3. **Fewest slices that still work:** 3–8 slices for medium/large work. Fold trivial steps into the slice before them. For tiny tasks (1–2 slices), skip creating extra files and write the short step list directly into the existing plan file's `## Build plan`.
4. **Every slice has a verification check.** State `verify:` as a concrete command, test, or manual check that proves this slice works (e.g. `verify: npm test -- invoice.test.ts`, or `open /invoices, create client, download PDF shows line items`).
5. **Plan clean file locations upfront.** Each slice names the exact folders/files it will create or touch, matching the project's existing structure and the Clean Root Law (no root clutter, no `utils` duplicates, no `.md` report files).

## Write into `.forge/plans/<slug>.md`

Update the `## Build plan` section of the plan file (never create a second `PLAN-v2.md` or root `TODO.md`):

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
