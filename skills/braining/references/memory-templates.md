# Memory file templates (`.forge/` — hard size caps, overwrite don't append)

These three files live inside `.forge/` so the repo root stays clean. Every line costs tokens on future sessions — keep them tight. Never store secret values here (names of env vars only, never keys/passwords).

## 1. `.forge/now.md` — live position (~250–350 tokens, HARD MAX 35 lines)

Overwritten at each step change by `braining`, `slicing`, `slices-forging`, `hunting`, `weeding`, `githubbing`, `swarming`. Never append history here — history lives in git commits and ticket/plan checkboxes.

```markdown
# Now
Plan: .forge/plans/<slug>.md
Slice: <K> of <N> (<X> done)
Status: <braining|slicing|building|swarming|debugging|weeding|shipping|idle>
In progress: none   # or "Slice <X> — <title>" BEFORE editing; clear after green commit
Last done: <one short phrase — what now works>
Next step: <one exact action the agent can do without asking the human>

## Blockers
<only active blockers, max 3 bullets — write "None" or omit section when unblocked>
```

Keep `Blockers` out when empty (saves tokens). When nothing is active, set `Plan: none`, `Slice: -`, `Status: idle`, and `Next step: wait for user request`.

## 2. `.forge/project.md` — project facts (~250–350 tokens, HARD MAX 40 lines)

Created on first real build or first `braining` inside a repo, updated only when facts change (new run command, new stack tool, completed capability).

```markdown
# Project
Stack: <e.g. Next.js + TypeScript + Tailwind + SQLite>
Run: <exact command to start app, e.g. npm run dev>
Test: <exact test command> | Check: <typecheck/build command>
Env vars: <comma-separated variable NAMES needed, or "none">

## Already works
- <capability 1 that is built and verified>
- <capability 2>

## Terms
<optional — max 6 bullets, ONLY if domain words were ambiguous: "Account = billing customer, not login user". Omit whole section if unneeded.>
```

## 3. `.forge/decisions.md` — locked decisions + rejected ideas (HARD MAX 20 active bullets + 10 rejected bullets)

One compact file instead of many ADR files (avoids opening many files and reading repeated headers). Only project-wide or hard-to-reverse choices go here — small cosmetic choices stay out.

```markdown
# Decisions (locked — never re-ask)
- D-01: <decision in ≤15 words> — <1 short reason>
- D-02: ...

## Rejected / Out of scope (do NOT suggest again)
- <rejected feature or alternative in ≤12 words> — <why>
```

When a decision changes: mark the old one `(superseded by D-07)` and remove it on the next update so dead decisions don't eat tokens — keep only active truth. Never exceed 20 active bullets: merge related bullets rather than letting the file grow forever.
