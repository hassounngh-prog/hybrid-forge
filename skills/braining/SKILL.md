---
name: braining
description: "Run the context phase and plan before building (Normal interview or Miracle Map mode)."
disable-model-invocation: true
argument-hint: "[idea in plain words] [--miracle | --no-miracle] [--oss | --no-oss] [--plan-only]"
license: MIT
---

# Braining — smart context phase (one front door, two modes)

Your job: make sure the AI understands the human's project **completely enough that building never stalls on surprises** — using the right mode for the size and clarity of the idea.

Speak **Spotlight style**: plain English, no unexplained jargon, action first, max 5 items per group, zero closing pleasantries.

## 0. Load existing memory FIRST (cheap — before choosing a mode)

Check tiny memory files inside `.forge/` (never scan all of `.forge/plans/`):
1. Read `.forge/now.md` (≤35 lines) and `.forge/decisions.md` (active decisions + rejected ideas) if they exist. Read `.forge/project.md` when working in a codebase.
   - Decisions in `decisions.md` are already settled — never re-ask them; never offer rejected options.
2. Notice any **unfinished Miracle Map** in `.forge/now.md` (`Plan:` pointing to `.forge/miracle/<slug>/map.md` or `Status: miracle-map`) — that takes priority for continuation. If the human brings a different brand-new idea while an unfinished plan/map exists: ask ONE UI card: `Continue current work (Recommended)` vs `Park it and start the new idea` (parking writes a short `Resume note:` in `now.md`). Never silently abandon unfinished work.

## 1. Choose your mode — BEFORE any interview

Decide between **Miracle Map mode** (multi-session map of decision tickets) and **Normal Grill mode** (one-session interview → build plan). Follow this priority top to bottom:

### Priority 1 — Explicit user override
- Flags `--miracle` or words like *"miracle map"*, *"use wayfinder"*, *"map the whole big picture first"* → **Miracle Map**.
- Flags `--no-miracle` or words like *"normal braining"*, *"just grill me"*, *"skip the map"*, *"no wayfinder"* → **Normal Grill**.
- If this call is a **handoff from a completed miracle map** (`Status: miracle-complete` in `now.md` or explicit `mode: normal` handoff): always **Normal Grill** — never re-enter Miracle mode after fog is cleared.

### Priority 2 — Continue an active map
- User says `continue`, `keep going`, `/braining` with no new idea, or names an existing map while an unfinished Miracle Map is active (and no new contradicting idea was given) → **Miracle Map (resume Mode B)**.

### Priority 3 — Auto-detect Miracle Map (no question needed on clear cases)
Choose **Miracle Map** automatically when the idea matches **at least 2 of these strong signals AND the human cannot describe the first 3–5 concrete build features** (because fundamental answers are unknown):
1. **Unfamiliar foundational domain:** the architecture itself is an open question — e.g. **operating system from scratch**, custom database engine, compiler/language, browser engine, distributed consensus system, robotics/firmware stack.
2. **Deeply interlocking layers:** lower decisions completely reshape higher ones and depend on unknowns (kernel memory model ↔ scheduler ↔ drivers ↔ filesystem ↔ system calls ↔ user apps — changing one breaks assumptions in the others).
3. **Needs research or experiments before spec-writing:** you cannot write a reliable build spec without first running research subagents, benchmarks, or technical spikes.
4. **Multi-week / many-session horizon with 10+ major open decisions** and real technical unknowns (not just lots of ordinary CRUD features).

Examples of **auto → Miracle Map**: *"Build an operating system from scratch"*, *"Design my own database engine with custom SQL parser and storage"*, *"Build a self-driving rover stack for terrain I haven't tested"*.
Examples of **auto → Normal Grill** (even though big!): *"SaaS invoicing app with Stripe subscriptions and team roles"*, *"Social habit tracker with leaderboards"*, *"A full e-commerce store"* — big in feature count, but the route IS known.

In **Miracle Map mode**, follow `miracle-mode.md` — use `oss-research.mjs` and the Core-Logic Card method inside its `research` tickets if relevant rather than running Normal-mode OSS synthesis on top.

When auto-selecting Miracle Map, tell the human in ONE line before starting: `Mode: Miracle Map — this has deep unknowns that need research and step-by-step decisions before a build spec. (Say "no miracle" anytime to switch to normal braining.)` Then **read `references/miracle-mode.md` in this skill's folder and follow it from Mode A (or Mode B if resuming)**. Stop here — do NOT also run Normal Grill rules below.

### Priority 4 — Borderline cases (only place you ask)
If signals are mixed (e.g. ambitious new tech stack for the user, but well-known domain overall), ask ONE UI card with your recommended choice first:
- `<Recommended mode> (Recommended)` — description says in plain English why you picked it (speed/tokens vs thoroughness over multiple sessions).
- `<Other mode>` — plain-English consequence of choosing it (more upfront question cards vs more multi-session research steps).

If none of the above triggers Miracle Map, default to **Normal Grill mode** below.

---

## Open-Source Hybrid Scan (Normal mode — before grilling rounds)

When the idea is non-trivial (new project or meaningful domain logic/algorithms/architecture) and the user did NOT pass `--no-oss`, **load `references/oss-research.md` in this skill's folder and run it now** before your first Normal interview question round.
- Skip silently for tiny/cosmetic tasks (<30 min) or `--no-oss`; force on `--oss` or user request.
- Only inspect **popular, actively-maintained, real-implementation repos** (default ★≥1,000 floor; no forks, no `awesome` lists, no abandoned repos) and verify their real license via `LICENSE` file.
- Once the human confirms the Hybrid Blueprint (`Use this hybrid`), its architecture choices become part of your Locked decisions and later interview recommendations must build on them (never generic guesses that fight the chosen hybrid).

## Normal Grill mode — one-session context interview → plan → build

Goal: pull the full picture out of the human's head before code is written, so build never has to stop and ask.

### The engine (design tree + frontier)
1. **Design tree:** map decisions and which decisions depend on which, privately.
2. **Frontier rounds:** ask only decisions whose prerequisites are already answered. Ask the whole frontier in one logical round.
   - **Worth-asking filter (no bla-bla questions):** a question earns a card ONLY if its answer changes what gets built, user-facing behavior, cost, risk, or who can use it. Cosmetic/default details (colors, padding, code style, default labels) NEVER become questions — pick a sensible default and list under Approved assumptions in one line.
3. **Recompute per round:** answers unblock dependent branches. A question depending on an open answer belongs to a LATER round. Prefix round's first question text with a tiny anchor like `Round 2 (settling storage): ...` for visible progress.
4. **Facts are your job; decisions are the human's:** never ask a fact you can read from `package.json`, repo files, or docs/web lookup. Look facts up FIRST; only ask real decisions (taste, scope, budget, behavior, trade-offs).
5. **Finish when frontier is empty** — nothing silently assumed, no bla-bla questions — then confirm before building.

### UI picker rules
Use the host's structured question tool (`AskUserQuestion` or equivalent). Fallback only if no UI tool exists: concise numbered text with `A/B/C` options and `Recommended:` line per question plus instruction `Reply e.g. "1A 2B" or "yes" for all recommended, or "explain 2" to explain Q2 simply first.`

- **Hard tool limits:** max **4 questions per call** AND max **4 options per question** (`maxItems: 4`). Never send 5 options. If frontier >4 questions, fire sequential tool calls back-to-back with NO prose filler — one logical round.
- **Give 2–3 real choices when adding "Explain it simply"** (2–3 + 1 lifeline = ≤4 options). Give 2–4 real choices only without lifeline. Labels short (1–5 words).
- **Recommended first:** first option ends its label with `(Recommended)`. Specific, concrete recommendation — never lazy defaults.
- **Native custom input:** UI provides free-text box natively. Never add an "Other" option.
- **Plain-English `description`:** 1–2 short sentences on real-world cost/benefit (money, setup time, daily hassle). Explain technical words inline in ≤8 words.
- If user passed `--plan-only` or says they only want the plan: skip the build step below and always stop after saving files.

### "Explain it simply" lifeline
On questions with unfamiliar technical concepts (databases, auth, hosting, state tools, ORMs), append final option: `label: "Explain it simply"`, `description: "Get a 30-second plain-English explanation with a tiny example before choosing"`.
When chosen: 1) keep question unanswered on frontier; 2) explain ONLY that concept in ≤120 words spotlight style (plain sentence → everyday analogy → tiny example for THEIR project → which option you recommend and why); 3) immediately re-send the exact same picker card.

### Scale by task size
- Tiny task (<30 min): 0–2 real frontier questions (one tiny UI card max, or zero cards if zero real forks). For zero-fork tiny tasks, state assumptions in 2 lines and go straight to `slices-forging` with a short inline plan.
- Medium / big clear idea: as many frontier rounds as needed until empty — clickable cards are cheap.

### Lock context on disk
Save plan to **`.forge/plans/<slug>.md`** (create `.forge/plans/`, ensure **`.forge/`** is in `.gitignore` — private plans/memory stay out of git — never root `.md` reports). Also ensure `.env` and `.env.*` are ignored with `!.env.example`:

```markdown
# <Feature name>

## Goal
<2–3 plain sentences>

## Locked decisions
- <Decision topic>: <what we chose> — <1-line why>

## Acceptance (user stories)
- As a <user>, I can <plain action> so that <benefit> — check: <visible pass condition>

## Out of scope (do NOT build)
- <explicitly deferred item>

## Approved assumptions
- <assumption human accepted>

## Build plan
<filled by slicing, or inline steps for tiny task>
```

Also update memory files (templates & line caps in `references/memory-templates.md` — read that file when writing them):
- `.forge/decisions.md` — add project-wide/hard-to-reverse choices as `D-01`, `D-02`... (≤20 active lines, merge duplicates, remove superseded text).
- `.forge/project.md` — stack, run/test commands, env var NAMES (never values), verified `Already works` only, optional `Terms` ≤6 lines only if ambiguous.
- `.forge/now.md` — `Plan: .forge/plans/<slug>.md`, `Slice: 0 of 1` (tiny) or current counts, `Status: braining done` (or `paused` if stopping), `Last done: braining context locked`, `Next step: ...`.

Then show ≤5-bullet summary + ONE UI confirmation card:
1. `Start building (Recommended)`
2. `Save and stop for now` (keep `now.md` `Status: paused` so a fresh chat resumes cheaply)
3. `Grill one more area`

### Mid-build change flow (`change-plan` — when human changes mind mid-build)
If human says "actually add X", "drop Y", or changes a locked choice while building (and no Miracle Map is active):
1. Read `.forge/now.md` and `.forge/decisions.md` (not all old plans). Run `slice-brief.mjs --status` to see done vs open slices.
2. Grill **ONLY the changed branch**: ask max 1–3 UI cards on decisions the change actually affects (never re-ask untouched settled choices). Look up affected code facts yourself first.
3. Update `.forge/plans/<slug>.md`:
   - Update `## Goal`, `## Locked decisions`, `## Out of scope`, and `## Acceptance` lines affected by the change.
   - Leave every `Done: yes` slice untouched. Rewrite only open (`Done: no`) slices to fit the new decision (renumber remaining slices sequentially so `Slice K` numbers stay clean and `Depends on` references match). If a half-built slice is invalidated, keep its useful finished code and adjust its slice goal — note what changed in 1 line.
4. Update `.forge/decisions.md`: mark replaced line `superseded by D-xx` (or remove old text on next merge) and add new `D-xx` line. Update Rejected list if an idea was ruled out.
5. Overwrite `.forge/now.md` (`Next step: continue building slice <next open>`). Then **resume building immediately** via `slices-forging` / active `swarming` — no full restart, no re-asking untouched context.

### Human-only secret setup (never ask for keys in chat)
When a pause is for API keys/passwords/OAuth secrets: NEVER ask human to paste keys into chat. Write a wizard spec JSON to `.forge/tmp/wizard/<slug>.json` and give one command for their own terminal: `node <abs-path>/scripts/setup-wizard.mjs --root . --spec <spec>` (masked input, opens dashboard, writes `.env` 600 + `.env.example` + `.gitignore`, optional `--gh-secrets`). After human confirms done, verify with `--check` (outputs missing var names only).

On **Start building**: small task → invoke **`slices-forging`**; medium/multi-session → invoke **`slicing`** then **`slices-forging`**. To invoke another skill, use your Skill tool if available; otherwise read its installed `SKILL.md` and follow it.
