---
name: do-miracle
description: >
  Charts a way through a huge, foggy, multi-session ambition before building — mapping
  open questions as decision tickets, clearing "fog of war" step by step (research,
  prototypes, grilling, small unblock tasks), producing decisions not deliverables,
  then handing settled context to braining/slicing. Use when an idea is too big or too
  uncertain to specify in one session, or when user says /do-miracle, "map this big idea",
  "figure out the big picture". Remixed from Matt Pocock's wayfinder, local-first in .forge/.
argument-hint: "[new foggy idea | map slug or ticket name] [--all]"
license: MIT
---

# Do-Miracle — push back the fog before building

A big ambition arrived wrapped in fog: the destination is exciting, but the route isn't visible yet. **Do-Miracle finds the route — it doesn't charge at the destination.** It charts a small index map and works **decision tickets** (questions whose answer is a decision) until the road is clear.

Speak **Spotlight style**: plain English, explain any concept simply, refer to tickets **by their title name** (e.g. *"Payments Provider Choice"*, linked) — **never by bare numbers** like *"#04"* or *"ticket 3"* in what the human reads.

Read `references/map-template.md` in this skill's folder for exact `map.md` and ticket file formats. Default tracker = **local `.forge/miracle/<slug>/` files** (no GitHub account, Linear, or setup required).

## Core laws (preserved from wayfinder)

1. **Plan, don't do.** A ticket resolves a **decision**, not slices of a build. Default rule: produce **decisions, not deliverables**. The pull to "just start coding the feature" is the signal the map has reached its edge and should hand off. (Only exception: if `## Notes` on the map explicitly says `build inside map` because the user opted into it.)
2. **Map is an index, not a store.** `map.md` holds `Destination`, `Notes`, 1-line `Decisions so far` pointers (title link + 1-line gist), `Not yet specified` (fog), and `Out of scope`. It NEVER copies full answers — detail lives in one place: the ticket file's `## Resolution` or its linked research note. Load `map.md` at session start; **do NOT read all ticket bodies** — open tickets by scanning headers (`Status:`, `Blocked by:`, `Claimed by:`) and **zoom into full ticket detail only when chosen or needed**.
3. **Fog of war — don't chart what you can't see yet.**
   - Test: **Can you state the question precisely right now?** If yes → make a **ticket** (even if it's blocked and can't be answered yet). If no → write it loosely in `## Not yet specified` on the map.
   - Resolving tickets clears fog ahead: graduate newly-sharp fog into fresh tickets (create then wire edges) and **remove** it from `Not yet specified` so it lives only in one place.
   - `Not yet specified` excludes decided items, existing open tickets, and `Out of scope`.
4. **Out of scope never graduates.** Scope belongs to `Destination` — fog is only *toward* the destination. If an open ticket turns out to sit beyond `Destination` (mis-scoped or disproved by an answer), close it and add one line to `Out of scope` (why + link) — do NOT add it to `Decisions so far`. Also record it in `.forge/decisions.md` rejected list if it's a general feature idea.
5. **Claim BEFORE working (concurrency safety).** Before doing any work on a ticket, set `Status: claimed` and `Claimed by: <your agent/session name>` and save the ticket file first. Skip tickets with `Status: claimed` by someone else. The **frontier** = open + unblocked (every `Blocked by` number points to a closed ticket) + unclaimed tickets.
6. **One non-research ticket per session.** Never resolve more than one `grilling`, `prototype`, or `task` ticket in one session — fresh context per ticket keeps the human sharp and unhurried. **Exception:** all open `research` tickets (AFK — agent-only) can run in parallel in one wave. If user explicitly passes `--all` and asks to keep going continuously, still clear context or spawn fresh-context workers per non-research ticket rather than stacking them all in one window.

## The 4 ticket types (and how they run in hybrid-forge)

- **`research` (AFK — agent works alone):** facts outside or inside the repo needed before a decision (e.g. comparing payment APIs, reading current codebase modules). Resolve by spawning **named fresh-context subagents** (use `swarming`'s named-agent naming rule: e.g. `Ada (Payments research)`, `Ben (Auth research)` — pass parallel spawns in one tool batch so research tickets run in parallel). Each researcher writes detailed findings + cited sources to `.forge/miracle/<slug>/research/NN-<ticket-slug>.md` (inside `.forge/miracle/` — durable memory, not `/tmp` which gets wiped) and returns a short summary. Record the 2–5 line answer + link to that research file in ticket `## Resolution` and close it. Research tickets unblock the `grilling` tickets that discuss them.
- **`prototype` (HITL — human looks and decides):** when *"how should it look / feel / behave"* is the real question. Build the **smallest runnable throwaway prototype** (Ponytail minimal — one page or one script, no polish, no auth boilerplate nobody needs to judge the idea) inside **`.forge/tmp/prototypes/<slug>/`** (gitignored — never in `src/` or root). Give the human ONE command to run it + what to look at, then ask via UI picker to decide. Record decision + path in `## Resolution` and close. If git branches are wanted for keeping the prototype reference, commit it to a `prototype/<name>` branch only with user OK — never push.
- **`grilling` (HITL — live exchange with the human, the default):** never answer for the human. Use **`braining`'s UI-picker method** (`AskUserQuestion` cards, max 4 options incl. Explain it simply, recommended first, worth-asking filter, plain English). **Do not run a whole feature spec interview here — resolve only this ticket's question.** When domain words get fuzzy (e.g. "account" vs "user"), pin the term inline in `.forge/project.md`'s short `Terms` section (≤6 lines — no separate `GLOSSARY.md` file). Record the human's decision in `## Resolution` and close.
- **`task` (HITL or AFK):** ONLY for manual setup work required **to make a decision** (sign up for a service to see its API docs, create a free sandbox account, run an export so data shape is visible). Never a feature deliverable. Agent does it alone (AFK) if it can safely; otherwise give the human a **2–3 step numbered checklist** and ask them to paste non-secret results. Record resulting facts (URLs, **env variable names — never secret values**, row counts) in `## Resolution` and close.

## Mode A — Chart the map (invoked with a new foggy idea)

1. **Pin the Destination first.** Use `braining`'s UI pickers to settle what the end of this map looks like (a build-ready spec? an architecture decision set? a migration plan?). Destination fixes scope — 1–3 crisp UI cards max. Also ask one scope-boundary card: what's **Out of scope** from day 1.
2. **Breadth-first fog scan.** One UI round fanning wide across the whole effort (don't drill deep on one branch) to surface open decisions and what is fuzzy-but-coming.
   - **If no real fog surfaces** (route is already clear and fits a normal plan): do NOT create a map. Tell the human in one line and hand straight to **`braining`**.
3. **Write `.forge/miracle/<slug>/map.md`** and create the **currently sharp** ticket files `tickets/01-*.md`, `02-*.md`... Then in a **second pass**, edit `Blocked by:` lines using real ticket numbers (never placeholder `#<n>`).
4. **Fire parallel research subagents immediately** for all open `research` tickets (claim each before spawning, mark `claimed` in file; on report write `## Resolution`, set `Status: closed`, and add 1-line pointers to map `## Decisions so far`). Do not resolve non-research tickets during charting.
5. Update `.forge/now.md` (`Status: do-miracle mapping`, `Last done: map charted — X open tickets`, `Next step: resolve next frontier decision`, keep ≤35 lines). Show human the map summary (Destination + Decisions so far from research + next 2–3 frontier ticket **names**) and `Next: type /do-miracle to work the next decision in a fresh chat.`

## Mode B — Work through the map (invoked on existing map, or user says continue)

1. Load `map.md` only. Find frontier tickets (scan `Status:` / `Blocked by:` / `Claimed by:` headers of open tickets).
2. **Choose:** user-named ticket if given (verify it's unblocked & unclaimed — if claimed or blocked, say which by name and offer next frontier ticket). Else pick the **first frontier ticket**.
   - **If no frontier tickets exist and `Not yet specified` is non-empty:** fog isn't sharp yet — use UI pickers with the human to turn one fog area into precise tickets (or rule out of scope), wire `Blocked by` edges, and continue with the new first frontier ticket. Map is only finished when BOTH open tickets and `Not yet specified` are empty.
   - **If both are empty:** jump to Exit below.
3. **Claim it:** write `Status: claimed` + `Claimed by:` to ticket file immediately.
4. **Resolve by its `Type:` line** (never guess from body). Zoom into linked/closed ticket details only as needed.
5. **Close and link:** write `## Resolution` in ticket file, set `Status: closed`, and append one index line under map `## Decisions so far` (`- [<Title>](tickets/NN-x.md): <one-line gist>`).
6. **Update the map:** create newly-sharp tickets and wire edges; remove graduated fog from `Not yet specified`; close any mis-scoped tickets into `Out of scope`. Keep `map.md` short (index lines only).
7. Update `.forge/now.md` (`Last done: <Ticket title> resolved`, `Next step: resolve next frontier ticket` or `hand off to braining`), then **stop after this one non-research ticket** and tell human the one next step: `Next: open a new chat and type /do-miracle (or say "continue miracle") to work the next decision.`

## Exit — when map is complete (no open tickets and no `Not yet specified`)

1. Collapse lasting project decisions from closed tickets into `.forge/decisions.md` (`D-xx` lines, ≤20 active) so **every** future skill sees them, not just this map.
2. Set `.forge/now.md` `Status: idle`, `Last done: do-miracle route clear (<N> decisions locked)`, `Next step: run braining to turn map into a build plan`.
3. Hand off to **`braining`** with pointer to `map.md` and `decisions.md` — `braining` synthesizes the spec/plan and asks only what remains open (it never re-asks locked decisions). Then normal flow runs `slicing` → `slices-forging` (`swarming`) → `weeding` → `githubbing`.
   - Only skip straight to `slicing`/`slices-forging` without `braining` if Destination was explicitly "this exact migration/change" and everything needed is already in tickets.
