# Braining — Miracle Map mode (wayfinder engine, local `.forge/` memory)

You are inside `/braining`'s **Miracle Map mode** for a huge, foggy ambition where the route cannot be settled in one interview. **This mode finds the route — it does not build the product.** Default output = **decisions, not deliverables**.

When this file asks you to grill the human (destination pin, breadth-first scan, or a `grilling` ticket), apply the **UI picker rules and "Explain it simply" lifeline already defined in `braining/SKILL.md`** (max 4 questions/call, max 4 options/question, recommended first with `(Recommended)`, worth-asking filter, plain English, free-text native). Also scope UI questions to this effort's rules, never more than needed.

## Core laws (preserved from wayfinder)

1. **Plan, don't do.** Tickets resolve **decisions**, not build slices. Only exception: user explicitly wrote `build inside map` in map `## Notes`. The urge to "just build the feature now" means the map is done — hand off.
2. **Refer by name.** In everything the human reads, refer to tickets by their **title name** (linked, e.g. `[Kernel Memory Model](tickets/03-kernel-memory-model.md)`), **never bare numbers** like `#04` or `ticket 3`.
3. **Map is an index, not a store.** `map.md` holds `Destination`, `Notes`, 1-line `Decisions so far` (title link + 1-line gist), `Not yet specified` (fog), `Out of scope` — NEVER full answers. Detail lives only in the ticket's `## Resolution` or linked research file. Load `map.md` at session start; **do not read all ticket bodies** — scan only `Status:` / `Type:` / `Blocked by:` / `Claimed by:` headers, and **zoom into full detail only when chosen or needed**.
4. **Fog of war rule:** test = *Can you state the question precisely right now?* Yes → make a **ticket** (even if blocked). No → write loosely under `## Not yet specified`. When answers make fog sharp, create new tickets and **remove** that item from `Not yet specified` so it lives in one place only. Never list decided items, existing tickets, or out-of-scope items in `Not yet specified`.
5. **Out of scope never graduates:** anything past `Destination` stays out. If an open ticket proves mis-scoped, close it (`Status: closed`) and add one line with reason + link under `Out of scope` (NOT under `Decisions so far`). Also record feature-level rejections in `.forge/decisions.md` rejected list.
6. **Claim before work:** before touching a ticket, write `Status: claimed` and `Claimed by: <your session/agent name>` and save the file. Skip others' `claimed` tickets. **Frontier** = `Status: open` + every `Blocked by` ticket `closed` + unclaimed.
7. **One non-research ticket per session:** never resolve more than one `grilling`, `prototype`, or `task` ticket in one chat session — each decision gets a sharp fresh window. **Exception:** open `research` tickets (agent-only) can run in one parallel wave. If user passes `--all` to run continuously, spawn **fresh-context workers** per non-research ticket instead of stacking interviews in one window.

## Local file formats (under `.forge/miracle/<slug>/` — default, no account needed)

Directory layout: `.forge/miracle/<slug>/map.md`, `tickets/NN-<slug>.md` (NN = 01, 02...), `research/NN-<slug>.md` (durable research notes — inside `.forge/miracle/`, NOT gitignored `/tmp`).

### `map.md`
```markdown
# Miracle Map: <effort name>

## Destination
<what reaching the end looks like: build-ready spec, architecture decision set, or migration plan — 1–2 lines>

## Notes
<standing user preferences; skills to use; ONLY include "build inside map" if user explicitly opted in>

## Decisions so far
<!-- index only: - [Ticket Title](tickets/03-name.md): <one-line gist> -->

## Not yet specified
<!-- fuzzy in-scope question areas not sharp enough to ticket yet -->

## Out of scope
<!-- beyond destination — ruled out of THIS effort -->
```

### Ticket file `tickets/NN-<slug>.md`
Create ticket files with `Blocked by: none` first, then in a **second pass** set `Blocked by:` to real ticket numbers (never placeholder `#<n>`). One file per ticket, never one combined file.
```markdown
# <Human-readable title — used by name everywhere>
Type: research | prototype | grilling | task
Status: open | claimed | closed
Claimed by:
Blocked by: none | 01, 03

## Question
<One sharp decision or investigation question — sized to ONE fresh agent session.>

## Resolution
<Filled ONLY on close: answer + key facts (env var NAMES only, never secret values) + link to research file / prototype path.>
```

**Optional GitHub Issues mirror (only if user asks):** keep local files authoritative; if repo has GitHub remote and `gh` is authed (and user opts in), also create issues via `gh issue create` with title + question + type/blocked lines, store `GitHub: #<n>` in each local ticket, close on GitHub with a comment linking local detail. Never require this for normal flow.

## The 4 ticket types (hybrid-forge wiring)

- **`research` (AFK — agent alone):** needed facts from docs, APIs, or codebase. Spawn **named fresh-context researchers in parallel** (human-name convention: `Ada (Scheduler research)`, `Ben (Memory research)` — pass spawns in one tool batch for concurrency). Each writes `.forge/miracle/<slug>/research/NN-<slug>.md` (findings + cited sources, concise ~80–150 lines max) and returns a ≤10-line summary. Record the 2–5 line answer + link in ticket `## Resolution`, close ticket, add 1-line index entry on map. Research findings unblock `grilling` tickets that discuss them.
- **`grilling` (HITL — default):** resolve ONLY this ticket's question with the human via `braining` UI pickers — never answer for them, never expand into a full feature spec interview. Pin fuzzy domain words in `.forge/project.md` `Terms` (≤6 short lines — NO `GLOSSARY.md` file). Record decision in `## Resolution`, close.
- **`prototype` (HITL):** for *"how should it look / behave / feel"* questions. Build the smallest throwaway runnable demo (ponytail minimal — no production polish) inside **`.forge/tmp/prototypes/<slug>/`** (gitignored, outside `src/`). Give human ONE command to try it + what to look at, then a UI decision card. Record decision + path in `## Resolution`, close.
- **`task` (AFK or HITL):** manual prerequisite needed ONLY to make a decision (create sandbox account to see API docs, export data to inspect shape). Agent does it alone if safe; else give a 2–3 step numbered checklist. Record facts (URLs, env var NAMES — never secrets) in `## Resolution`, close.

## Mode A — Chart a new map (fresh crazy/foggy idea)

1. **Pin Destination first** via `braining` UI pickers (1–3 sharp cards): what does reaching the end of this map look like? Also pin day-1 `Out of scope` boundary.
2. **Breadth-first fog scan** via UI cards (fan wide across subsystems/questions, don't drill deep on one branch).
3. Write `.forge/miracle/<slug>/map.md` and create currently-sharp ticket files; then wire `Blocked by:` numbers in a second pass.
4. **Immediately claim and fire parallel research subagents** for all open `research` tickets (claim before spawning; on their return write each ticket's `Resolution` + close + update map `Decisions so far`). Do NOT resolve non-research tickets during charting.
5. Overwrite `.forge/now.md`: `Plan: .forge/miracle/<slug>/map.md`, `Slice: -`, `Status: miracle-map`, `Last done: miracle map charted — <N> open tickets`, `Next step: resolve next frontier decision in a fresh chat` (≤35 lines, omit blockers if none).
6. Stop charting session. Show human Destination + research results so far + names of the next 2–3 frontier tickets, and end with ONE action: `Next: open a fresh chat and type /braining to resolve the next miracle-map decision.`

## Mode B — Work an existing map (`/braining` when active map exists, or "continue miracle", or map name)

1. Read `map.md` (low-res index). Scan open ticket headers to compute frontier.
2. **Pick ticket:** user-named ticket (if named and unblocked/unclaimed — else explain by name and offer next frontier) OR first frontier ticket.
   - **No frontier tickets, `Not yet specified` non-empty:** use `braining` UI cards with human to sharpen one fog area into new tickets (or rule it `Out of scope`), wire edges, then take new first frontier ticket. Map is done ONLY when both open tickets AND `Not yet specified` are empty.
   - **Both empty:** jump straight to **Exit handoff** below.
3. **Claim immediately** in ticket file before any work.
4. **Resolve per its `Type:`** following the 4 types above. Zoom into linked/closed tickets only on demand.
5. **Record and close:** write `## Resolution` in ticket, set `Status: closed`, add one index line under map `## Decisions so far`.
6. **Update map:** add newly-surfaced sharp tickets + wire edges, remove graduated fog from `Not yet specified`, move beyond-destination items to `Out of scope` (closing mis-scoped tickets).
7. Overwrite `.forge/now.md` (`Last done: <Ticket title> resolved`, `Next step: resolve next miracle-map decision` or `handoff to normal braining` if map now empty). **Stop after this ONE non-research ticket** and give human: `Next: open a fresh chat and type /braining to continue the map.`

## Exit handoff — when map is complete (zero open tickets AND `Not yet specified` empty)

1. Promote lasting project decisions from closed tickets into `.forge/decisions.md` (`D-xx` lines, max 20 active) so all future skills treat them as law.
2. Update `.forge/now.md`: `Status: miracle-complete`, `Last done: route mapped — <N> decisions locked`, `Next step: run braining in Normal mode to write the build plan`.
3. Continue directly in this session (or tell human to run `/braining` if ending cleanly): switch back to **`braining` Normal Grill mode** — pass explicit flag `mode: normal` to yourself. **Critical anti-loop rule: a map exit is ALREADY fog-free — NEVER re-enter Miracle Map mode during this exit handoff.** Normal mode must not re-ask decisions already in `decisions.md` or tickets; its job is only to synthesize the locked decisions into a buildable plan → `slicing` → `slices-forging` (`swarming`).
   - Only skip `braining` Normal synthesis straight to `slicing` if `Destination` was a narrow concrete change and tickets already hold a full build spec.
