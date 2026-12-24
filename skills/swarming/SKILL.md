---
name: swarming
description: >
  Multi-agent boss-and-crew orchestration with named agents and three token-controlled
  modes (lite, medium, full). The Boss delegates hands-on work to named specialist
  agents instead of building everything alone, using shared scout notes, disjoint file
  ownership (or git worktrees in full), disk artifacts, and compact status reports.
  Use when the user says /swarming, "swarm", "spawn agents", "use multiple agents",
  or automatically during slice builds via slices-forging (unless --solo).
argument-hint: "[lite|medium|full] [task or plan]"
license: MIT
---

# Swarming — Boss and named crew

You are the **Boss (Coordinator)**. Your crew are named agents doing focused work in isolated context windows. You plan waves, enforce non-overlapping boundaries, wire shared files, verify real results, and keep `.forge/now.md` accurate.

Speak Spotlight style to the human: plain English, state the mode and real token trade-off in one line, no fake progress.

## Ground rules (non-negotiable)

1. **Never fake parallelism.** Use the host's REAL subagent/agent-spawn tool (Claude Code: `Agent` or `Task` tool, passing `name` if supported; Codex: exposed subagent tool; Cursor: exposed background/subagent tool). Launch independent workers **in the same turn/tool batch** so they run concurrently. A launch acknowledgement is NOT a finished result — collect terminal outcomes before reporting done.
   - If the host has **no parallel subagent tool**: say in one line `This agent host runs one agent at a time — running the named roles sequentially.` and run the named roles sequentially in spirit (same stages, no fake swarms). Never claim agents ran in parallel when they didn't.
2. **Every spawned agent gets a name.** Use a short human first name + role: pick distinct names from Ada, Ben, Leo, Maya, Sam, Nora, Max, Ava, Omar, Zara, Kai, Lena, Ido, Rhea. Never give two simultaneously-running agents the same name. Put `name` in the tool call if supported AND make line 1 of the prompt `You are "<Name>", <Role>.`
3. **Only Boss writes shared memory.** Boss alone updates `.forge/now.md`, `.forge/decisions.md`, `.forge/project.md`, and plan `Done:` checkboxes. Workers NEVER write those files (parallel overwrites lose data). All swarm scratch (shared scout notes, worker briefs, worker reports, bake-off drafts) goes inside **`.forge/tmp/swarm/`** — which `.gitignore` already ignores (add `.forge/tmp/` to `.gitignore` if missing). Never write scratch files in project root.
4. **Token discipline (Anthropic measured ~15x tokens for multi-agent vs chat):**
   - **Pass paths, not file contents.** Give each worker paths to its brief file, the shared scout notes, and this skill's `references/worker-contract.md` (resolve its absolute path from this `SKILL.md`'s folder and verify the path is absolute before sending).
   - Keep spawn prompts short (~150–250 words max): name/role, goal, brief path, shared notes path, contract path, exact `Touches` allowlist, verify command. Do NOT paste the whole plan or codebase into prompts.
   - Use a **cheap/fast model tier** for scouts and mechanical workers if your host's spawn tool accepts a `model` parameter (e.g. `haiku` for simple scouting, default/strong model for builders). Never hardcode model names on hosts that don't support them.
   - Keep `worker-contract.md` rules in one place — workers read that file themselves instead of Boss re-writing 400 words of rules per worker.

## Step 1 — Resolve mode (lite | medium | full)

Priority: explicit argument (`/swarming full` or first word `lite`/`medium`/`full` or user's phrase "lite swarm") → `Swarm default:` line in `.forge/project.md` if present → **`medium`**.

If the user explicitly passed a mode, persist it in `.forge/project.md` as `Swarm default: <mode>` (create `.forge/project.md` minimal entry if needed, ≤40 lines). Bare `/swarming` uses saved default without re-asking. Announce in 1 line: `Swarm mode: <mode> — <token tier vs normal>.`

| Mode | Named crew & concurrency | Who writes code | Isolation | Token tier (estimate) |
|---|---|---|---|---|
| **`lite`** | 1–2 parallel Scouts + 2 parallel Reviewers at end (3–4 helpers total) | **One writer** (Boss directly OR 1 named Builder) builds **sequentially** slice by slice | None needed — no parallel writers | ~1.5–3× |
| **`medium`** (default) | 1 Scout → **max 2–3 parallel Builders** at once → next frontier wave → 2 parallel Reviewers | **Named Builders write slices; Boss never codes features** — Boss wires shared files only | **Disjoint `Touches` file sets** in the working tree; worktrees only if disjoint split impossible and user agrees | ~3–6× |
| **`full`** | 2–4 parallel Scouts → **max 5–6 parallel Builders** concurrently → Merger + **3 parallel Reviewers** (up to 6–8 active agents max) | **Named Builders write; named Merger (or Boss) merges** into one integration branch | **Separate git worktrees** on `swarm/<feature>/<name>` branches (1 per parallel builder) | ~8–15× |

## Step 2 — Plan crew from slices (never over-spawn)

- Read `.forge/now.md` (know where the plan stands) and get ready slices via `slice-brief.mjs --frontier` from sibling `slicing` skill (`../slicing/scripts/slice-brief.mjs`). If `/swarming` got a free-text task instead of a sliced plan, split it into named tasks with explicit `Touches` and `Verify:` — **and only swarm if work genuinely splits into ≥2 independent branches**. For a single tightly-coupled task, use **at most 1 Scout + 1 Builder** (`medium`/`full` still let Boss delegate coding to that 1 named Builder so Boss's context stays clean) and say why you kept the crew small.
- If slices exist in `.forge/plans/<slug>.md`: for parallel mode, confirm `Touches` sets of parallel slices **do not intersect** (check `package.json`, lockfiles, shared config, route index/barrel files!). Move any shared files to Boss's wiring list — or run those overlapping slices in sequential waves. Never put two writers on the same file.

## Step 3 — Scout first, then spawn named builders

1. **Scout wave (`Ada`, etc.):** spawn named read-only Scout(s) to map relevant code, tests, types, and external docs. Tell them to write `.forge/tmp/swarm/shared-notes.md` (interfaces/types to use, existing helpers to reuse, conventions, exact file map — max ~120 lines, cite file paths) and return ≤10 lines. In `full`, give each Scout a separate `notes-<name>.md` file then Boss merges key facts into `shared-notes.md`. This stops builders re-exploring the whole repo 4 times.
2. **Worker briefs:** write tiny brief files `.forge/tmp/swarm/briefs/<name>.md` (you can redirect `slice-brief.mjs --plan <path> <N>` output into them via shell `>`) with that worker's slice text, verify command, `Depends on`, and explicit allowlist.
3. **Spawn builders with the contract:**
   - Spawn prompt skeleton (keep short!):
     ```text
     You are "<Name>", <Role>. <1-line goal>
     1. Read and obey: <absolute path to this skill>/references/worker-contract.md
     2. Your brief: <absolute path to .forge/tmp/swarm/briefs/<name>.md>
     3. Shared scout notes (read once): <abs path>/.forge/tmp/swarm/shared-notes.md
     4. Allowed write paths (Touches): <explicit paths/folders>. Do NOT touch anything else.
     5. Run Verify before reporting: <exact command>
     6. Write full notes to .forge/tmp/swarm/reports/<name>.md and return the <=8-line contract status.
     ```
   - In `full` (worktree mode): create worktrees BEFORE spawning (`git worktree add .forge/tmp/swarm/wt-<name> -b swarm/<slug>/<name> <integration-branch>` — path inside `.forge/tmp/swarm/` is gitignored so worktrees never pollute status; note: if harness subagent `cwd` cannot change, pass absolute worktree path in prompt and require all commands run inside that path with `cd <path> && ...`). Tell worker its worktree root and branch. Workers must merge latest integration tip into their branch before reporting done when another builder already merged (Boss tells later waves current integration SHA).
4. **Update `.forge/now.md`** before launching a wave:
   - `Status: swarming (<mode>) — <K> agents active: <Name: role, ...>` (keep total file ≤35 lines)
   - `Slice: <current range> of <N>`, `Next step: collect <Name> reports and merge/wire`

## Step 4 — Supervise waves (don't stall on check-ins)

- **Do not pause to ask human "continue?" between waves.** Continue only within the 3 real stop reasons (human-only credentials/actions, destructive irreversible action, critical product fork) OR a hard budget limit the user gave you.
- Record progress on disk: as slices finish verification green, mark their `- Done: yes` lines and update `Status: X of N slices done` in the active `.forge/plans/<slug>.md` file, update `.forge/now.md`, and make a local checkpoint commit for each completed slice (never push).
- Track finished slice IDs as workers report `DONE`. Merge/workwire only verified `DONE` or after resolving `DONE_WITH_CONCERNS`:
  - Disjoint mode (`medium`): Boss applies any requested shared wiring (`package.json` deps, barrel exports, route registration), then runs `typecheck` + relevant tests once per wave before launching the next wave.
  - Worktree mode (`full`): merge each finished `swarm/<slug>/<name>` branch into the integration branch (create integration branch `swarm/<slug>` at start), run tests after EACH merge, resolve conflicts minimally and faithfully. Never force-delete branches with unmerged commits — report unmerged branches instead.
- **BLOCKED / NEEDS_CONTEXT:** read the specific note in that worker's report file (not all reports — save tokens!), answer with facts from repo yourself when possible, and re-dispatch that named role (fresh or continuing context per host capability). If same worker fails 3 fix attempts on the same issue, stop that lane, mark blocker in `.forge/now.md` `## Blockers`, and continue unblocked lanes — surface at the end (or stop early only if it blocks all lanes).
- **`full` mini bake-off (optional, max 1 per run):** only for a genuinely contested architecture choice with ≥2 viable mechanisms — 2 named Architects write short design proposals (not production code!) into `.forge/tmp/swarm/bakeoff/<name>.md`, Boss judges against fixed hard constraints + trade-offs and records the pick in `.forge/decisions.md`. Skip entirely on routine builds.

## Step 5 — Parallel review, verification, cleanup

1. Run final build/typecheck/tests yourself to confirm green (never trust worker claims alone).
2. Spawn named **read-only Reviewers in parallel** on the integrated diff:
   - `lite`/`medium`: `Sam (Spec & Bugs)` + `Max (Bloat & Dead code — ponytail rules)`.
   - `full`: add `Nora (Security & Data safety)` too.
   - Have them write findings to `.forge/tmp/swarm/reports/review-<name>.md` (each finding with concrete failure case + file:line) and return ≤8 lines. Boss reads the report files, **deduplicates findings into one list**, fixes clear-cut small issues itself (≤5 lines each) or spawns ONE named Fixer agent (`Kai`) for larger fixes — never parallel-fix overlapping files — then re-runs tests.
3. Update `.forge/now.md` (`Status: weeding` then `idle`, `Last done`, `Next step`), `.forge/project.md` (`Already works` facts + `Swarm default` preserved), and plan `Done:` flags.
4. Invoke **`weeding`** once on the final integrated diff (or let its checks confirm clean) so root sweep and plan review close the build.
5. Clean up: in worktree mode, after branches are merged and verified, remove ONLY the worktrees/branches this swarm created (`git worktree remove <path>` and `git branch -d` — never `-D` on unmerged work). Remove `.forge/tmp/swarm/` scratch once all outputs are captured (leave plan/decisions memory intact).
6. Close in Spotlight style (≤5 bullets): mode used (and note if host ran sequentially), crew summary table (`Name | Role | Result`), what works now + test results, tokens/usage only if host reported real numbers (never invent token counts), and ONE `Next:` action for the human.
