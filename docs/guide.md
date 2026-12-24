# The plain-English guide to hybrid-forge

A practical walkthrough for building ideas with AI without feeling like you need a senior engineer's brain just to operate the tools.

## 1. You don't need to memorize commands

After running `npx hybrid-forge`, your agent reads these commands from **your normal English**:

- *"I want to build a small app that..."* → starts **`braining`** (context phase)
- *"It crashes when I click save"* / pasting an error → starts **`hunting`** (bug phase)
- *"Review my code"* or finishing a feature → runs **`weeding`** (clean-up gate, auto)
- *"Ship it"* / *"open a PR"* → runs **`githubbing`** (commit + PR)
- *"My root folder is a mess"* → runs **`tidying`** (`full` mode — but it also runs automatically on new projects and every finish)

Slash commands still exist (`/braining`, `/evolving`, `/extending`, `/slicing`, `/slices-forging`, `/swarming`, `/hunting`, `/weeding`, `/sharpening`, `/githubbing`, `/tidying`, `/spotlight`) for moments when you want to steer directly.

## 2. How `/braining` actually feels

The goal is simple: **answer questions once, at the beginning, so the build runs uninterrupted.**

When you start an idea:
1. The agent reads your repo first (`package.json`, folders, dependencies). It **never asks you things it can look up** like "Are you using React or Vue?".
2. It builds a private map of decisions and asks only the ones you *can* answer right now (no asking about payment webhooks before you've decided if payments are even in v1).
3. You get **interactive picker cards**, not paragraphs of text:
   - **Recommended option first**, labeled `(Recommended)`.
   - Each option explains its real-world trade-off in plain words (money, setup time, daily hassle).
   - A **custom text box** is always part of the picker if you want to type your own answer.
4. Stuck on a technical word like *ORM*, *SSR*, or *OAuth*? Pick **"Explain it simply"**.
   - The agent pauses the question, explains that one idea in under 120 words with an analogy and a tiny example from YOUR project, and **re-opens the same card**. You never have to type "what does X mean?" manually.

When there are no more unsettled decisions on its map, it writes a clean summary to `.forge/plans/<idea>.md` and asks one card: **Start building (Recommended)**, **Save and stop**, or **Grill one more area**.

### Tiny ideas don't get big ceremonies

*"Make me a Pomodoro timer in this empty folder"* gets 0–2 quick questions max, then goes straight to building. Big ideas get as many rounds as needed to avoid wrong assumptions.

## 3. Three real scenarios

### Scenario A — A weekend toy idea
1. Open an empty folder and your agent, then say: *"I want a tiny web page where I paste a YouTube link and it saves a note next to the video timestamp."*
2. Answer 1–2 picker cards (or click recommended).
3. Click **Start building**. It sets up the project with a clean `.gitignore` and clean root, builds and tests it, runs weeding + tidying automatically, and gives you `npm run dev` to try it.
4. Total git pushes to GitHub without your permission: **zero**. Local saves happen automatically so you can undo anything.

### Scenario B — A bigger product idea (multi-session)
1. Say: *"I want to build a client portal where freelancers send invoices and clients approve them."*
2. Do the braining rounds (click through cards, use **Explain it simply** freely).
3. It saves everything into `.forge/plans/` and chops 4–6 slices.
4. When your chat window gets full or you want to start fresh tomorrow, open a new chat in the same repo and say: *"Continue building the plan in .forge/plans"*. Because decisions are on disk in Locked decisions, it won't re-ask you anything.

### Scenario C — An existing repo that's already messy
Say: *"Tidy this whole repo's structure"* (explicit `full` mode) or just *"Fix the login bug"* (normal flow, where tidying runs in safe `auto` mode and only cleans up what this session touches).
- In explicit tidy mode, it shows you a move plan first and asks before moving pre-existing files.
- Moves use `git mv`, update imports, and run tests/build after moving so the repo stays working.


## Swarming — boss and named agents (`/swarming`)

When you have slices to build, `slices-forging` automatically hands them to **`swarming`** — a boss coordinator that spawns **named agents** (human names + role like `Leo (API)`, `Maya (UI)`) instead of building everything itself. Type `/slices-forging --solo` (or say "build solo") anytime you want one agent to build alone and save tokens.

Three modes:
- `/swarming lite` — parallel scouts and parallel reviewers, **one writer** building sequentially. Cheapest swarm (~1.5–3x normal tokens), near-zero merge risk.
- `/swarming medium` *(default)* — named builders (**2–3 at once max**) build on **disjoint file sets** in parallel; boss wires shared files (`package.json`, routes) and runs checks between waves (~3–6x tokens, 2–3x faster on independent slices).
- `/swarming full` — maximum concurrency (**up to 5–6 builders**) in isolated **git worktrees** (separate folder copies on branches) merged into one integration branch, plus 3 parallel reviewers (~8–15x tokens, highest speed on big independent projects).

Your last explicitly chosen mode is saved in `.forge/project.md` (`Swarm default:`), so plain `/swarming` next time uses your preference. Live roster status goes into `.forge/now.md` and scratch notes into `.forge/tmp/swarm/` (gitignored — root stays clean). No pushes without your OK.

## Two modes inside `/braining` (it picks automatically)

You only ever call **`/braining`** — it decides which mode your idea needs before asking questions:

- **Normal mode** (default for small, clear, or big-but-known-route ideas like an invoicing SaaS):
  1. **Open-Source Hybrid Scan (auto on non-trivial ideas; skip with `--no-oss`, force with `--oss`):** searches **popular, actively-maintained repos** (default ★≥1,000 floor, filters out forks, archived repos, templates, and `awesome-*` link lists — all enforced in `oss-research.mjs`) in your stack language first, spawns parallel named Scouts to read **actual core logic + tests + `LICENSE` file**, and synthesizes `.forge/references/hybrid-blueprint.md` (≤100 lines). You confirm the hybrid on a UI card before grilling continues.
  2. UI picker interview with recommended choices and "Explain it simply" → saves `.forge/plans/<feature>.md` → `slicing` → `slices-forging`.
- **Miracle Map mode** (auto-selected for **huge, foggy, unfamiliar systems** where route is unknown — e.g. *"build an operating system from scratch"*, custom database engine, compiler, rover robotics): runs the `wayfinder` decision-ticket process saved in `.forge/miracle/<slug>/` (`map.md` index + `tickets/` files).
  - 4 ticket types: `research` (named parallel subagents write notes into `.forge/miracle/`), `grilling` (braining UI cards — human decides), `prototype` (tiny throwaway demo in gitignored `.forge/tmp/prototypes/`), `task` (only manual setup needed to unblock a decision).
  - **One non-research ticket per session** on a fresh context so each decision gets a sharp brain; claims tickets before working so parallel sessions never collide.
  - `Not yet specified` = fuzzy fog not sharp enough to ticket yet; `Out of scope` = beyond destination, never comes back.
  - When map is empty, locks decisions into `.forge/decisions.md` and switches into **Normal mode** (with an anti-loop rule) to write the build plan.

Flags: `--miracle` forces Miracle Map mode; `--no-miracle` forces Normal interview mode; `--plan-only` saves plan without building. Mode instructions live in `skills/braining/references/miracle-mode.md` — only loaded into context when Miracle Map mode triggers.

## Adding new powers to your workflow later (`/extending`)

Whenever you think of a new feature or improvement for your workflow itself, you don't need to know files or tests — call **`/extending`**:
- *"I want a skill that reviews database migrations before running them"* → builds `skills/.../SKILL.md`, routes it in `rules/spotlight.md`, adds README/guide rows, checks and runs `npm test`.
- *"I don't know what to add"* (Spark mode) → gives you 4 concrete upgrade ideas on a UI card to pick from.
- `--from owner/repo` → fetches an external open-source skill cleanly via `oss-research.mjs`, remixes it in our style, and records its `LICENSE` in `THIRD_PARTY_NOTICES.md`.
- Ends with a deterministic `check-sync.mjs` check (README table == actual skills folders, spotlight routes every skill, scripts executable, clean root), `npm test`, a local git commit, and an optional live re-install.


## Privacy, `disable-model-invocation`, safety, and verification

- **Your plans stay private:** `.forge/` is gitignored by default. GitHub clones of your repo never contain your brainstorms, decisions, or maps. To deliberately share a single plan file: `git add -f .forge/plans/<slug>.md`.
- **Two kinds of skills (Matt Pocock pattern):** `braining`, `githubbing`, `extending`, and `spotlight` have `disable-model-invocation: true` (Claude Code) and `agents/openai.yaml` `allow_implicit_invocation: false` (Codex) — they only run when you call them (`/braining`, `/githubbing`, `/extending`, `/spotlight`) or when you explicitly say their intent so Spotlight reads their SKILL.md. The 8 engine skills stay model-invocable so `braining` → `slicing` → `slices-forging` → `swarming` → `weeding` chains automatically.
- **Change your mind mid-build anytime:** say *"actually let's add Google login"* or *"drop Stripe for now"* — `braining`'s `change-plan` flow re-grills only the changed branch (max 1–3 cards), keeps `Done: yes` slices intact, rewrites only open slices, and resumes building.
- **Secrets never touch chat:** if a build needs Stripe/Supabase/OpenAI keys, the agent gives you one command to run in your own terminal using `setup-wizard.mjs`. Your typing is masked, `.env` is saved with locked permissions, and the agent checks setup with `--check` (sees only variable names, never values).
- **Safety shield + crash recovery:** destructive DB/git commands and `.env` reads are blocked by a local hook; half-finished work is marked `In progress` in `now.md` so a fresh chat inspects `git diff` before touching it. Reviews run with fresh-context reviewer subagents, max 2 fix passes, and a real `verify-boot.mjs` boot check.

## 4. Turning off Spotlight output style

If you ever want long, chatty, default-agent answers for a session: type **`/spotlight off`**.
Even then, **clean-root rules and safety rules stay on** — you get normal prose, not messy project files.

## 5. FAQ

**Will it overwrite my existing `CLAUDE.md` or `AGENTS.md`?**
No. It adds a marked block between `<!-- hybrid-forge:spotlight:start -->` and `<!-- hybrid-forge:spotlight:end -->`. Uninstall removes only that block and deletes the file only if nothing else was in it.

**I already have Matt Pocock's `grilling` installed. Will it clash with `/braining`?**
No — the names are different, so his `grilling` stays untouched alongside `braining`. The installer only backs up folders that share one of OUR names and were not installed by hybrid-forge (moving them to `<skills-folder>/.hybrid-forge-backup/<name>` with the exact path reported). Nothing is deleted or half-overwritten.

**Does it replace my team's repo rules?**
Use `--project` only on projects you personally own, or run global installs (`npx hybrid-forge` with default global scope) which put skills in your home folder and rules in your personal user config files (`~/.claude/CLAUDE.md` etc.) without touching any project's git history.

**Does it run tests?**
Yes — `slices-forging` runs tests as it builds, and `weeding` runs the project's tests/typecheck/build before calling anything done. It detects your stack and uses the scripts in `package.json` / project config rather than assuming one framework.
