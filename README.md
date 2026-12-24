# hybrid-forge

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![npm](https://img.shields.io/npm/v/hybrid-forge)](https://www.npmjs.com/package/hybrid-forge)
[![CI](https://github.com/hassounngh-prog/hybrid-forge/actions/workflows/ci.yml/badge.svg)](https://github.com/hassounngh-prog/hybrid-forge/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/node-%3E%3D20-brightgreen)](https://nodejs.org)

**Top skills, forged into one workflow.** One npm command installs a complete AI coding workflow into the agent(s) you pick — with clickable context braining, minimal tested code, automatic clean roots, and plain-English output for ADHD brains.

Built by combining the strongest parts of four great skill packs — and removing the parts that make non-senior builders do all the driving:

| Ingredient | What we borrowed | What we changed for you |
|---|---|---|
| [mattpocock/skills](https://github.com/mattpocock/skills) | Grilling design trees, specs, slicing, TDD, repro-first debugging, code review, PR shape, retro | No 28 commands to memorize, no mandatory issue trackers or ADR paperwork. The agent drives; you decide. |
| [ponytail](https://github.com/dietrichgebert/ponytail) | Smallest complete change ladder, house components over hand-rolled bloat, lean review | Woven directly into the build and review steps so it always applies. |
| [andrej-karpathy-skills](https://github.com/multica-ai/andrej-karpathy-skills) | Think before coding, simplicity first, surgical diffs, verifiable goals | Merged with ponytail so two overlapping minimalism skills never fight. |
| [i-have-adhd](https://github.com/ayghri/i-have-adhd) | Next-action-first output, state restatement, visible wins, matter-of-fact errors | Made always-on by default in plain English (no jargon left unexplained), plus a `/spotlight` toggle. |

---

## Install with one command

### Option A — From GitHub (works immediately, no npm publish needed)

Push this repo to GitHub, then run on your machine:

```bash
# npm 12+ needs --allow-git=all for git sources (npm <=11: plain `npx github:...` works)
npx --allow-git=all github:hassounngh-prog/hybrid-forge
```

Replace `hassounngh-prog` with your GitHub username. (Works with tags/branches too: `npx --allow-git=all github:USER/hybrid-forge#main`. Once published to npm, plain `npx hybrid-forge` needs no extra flags.)

### Option B — From npm (after `npm publish`)

```bash
npx hybrid-forge
```

### Running it right now from a local clone

```bash
cd hybrid-forge
npx .                 # interactive picker (or: node cli/bin.mjs)
```

The interactive installer asks three quick questions — **which agents** (numbers, names, or `all`), **global vs this project only**, and **spotlight rules on/off** — and shows its recommendation defaults.

### Non-interactive commands

```bash
# Install for specific agents globally (available in every project on your machine)
npx hybrid-forge --agents claude-code,cursor

# Install for all supported agents, globally
npx hybrid-forge --all

# Install into the current project folder only
npx hybrid-forge --project --agents claude-code

# Check what is installed where
npx hybrid-forge status
npx hybrid-forge status --project

# Remove ONLY hybrid-forge skills and spotlight blocks (never touches your other rules/skills)
npx hybrid-forge uninstall --all
npx hybrid-forge uninstall --project
```

Requirements: **Node.js 18.18+** (no dependencies — downloads and runs in seconds).

---

## Supported agents

Pick one, several, or all of them in the interactive picker:

| Agent | Global skills folder | Project skills folder | Always-on rules location |
|---|---|---|---|
| **Claude Code** | `~/.claude/skills` | `.claude/skills` | `~/.claude/CLAUDE.md` or project `CLAUDE.md` (marked block) |
| **Codex** | `~/.codex/skills` | `.agents/skills` | `~/.codex/AGENTS.md` or project `AGENTS.md` (marked block) |
| **Cursor** | `~/.cursor/skills` | `.cursor/skills` | `hybrid-forge-spotlight.mdc` (`alwaysApply: true`) |
| **OpenCode** | `~/.config/opencode/skills` | `.opencode/skills` | `~/.config/opencode/AGENTS.md` or project `AGENTS.md` |
| **GitHub Copilot** | `~/.copilot/skills` | `.github/skills` | `copilot-instructions.md` (global or `.github/`) |
| **Gemini CLI** | `~/.gemini/skills` | `.gemini/skills` | `~/.gemini/GEMINI.md` or project `GEMINI.md` |
| **Universal** | `~/.agents/skills` | `.agents/skills` | `AGENTS.md` (for open-standard agents) |

> **Tip:** start a **new chat** after installing — agents index skills at session start. If two agents share the same `AGENTS.md`, the installer deduplicates and writes the spotlight block once.

---

## Your 12 skills (you mostly only ever touch one)

You can type slash commands, **or just talk in normal words** — Spotlight's routing rules automatically load the right skill for what you say.

| Skill | What it does | How you reach it |
|---|---|---|
| **`/braining`** | **Smart front door — auto-picks one of two modes.** **Normal mode** (features/big-but-clear ideas): on non-trivial ideas first runs a parallel **Open-Source Hybrid Scan** (named scouts read the real core logic of **popular, maintained** open-source repos and synthesize one hybrid blueprint with you — compact script + star floor keep tokens low and quality high), then looks up facts itself, asks sharp questions in **UI pickers** (recommended choice highlighted, plain-English descriptions, free-text input, **"Explain it simply"** 30-sec examples) until nothing is assumed, saves to `.forge/`, starts building. **Miracle Map mode** (auto-detected for crazy, foggy systems like *an OS from scratch* — or forced with `--miracle`): builds a **decision-ticket map** in `.forge/miracle/`, clears research/prototype/decision questions across fresh sessions, then switches to Normal mode to write the build plan. | `/braining [idea]` (`--miracle` / `--no-miracle` to force), or just talk |
| **`/slicing`** | Slices a confirmed plan into 3–8 vertical slices (each ends in something working + a concrete `Verify:` check), saved inside the plan in `.forge/plans/`. | Auto after big braining sessions, or `/slicing` |
| **`/slices-forging`** | Builds slice by slice: minimal code ladder, surgical diffs, test-first on non-trivial logic, real checks on UI, **local checkpoint commits per green slice**. Never re-asks locked decisions or nags you to continue. | Auto after plan approval, or `/slices-forging` |
| **`/hunting`** | Bug hunting: gets one command that reproduces the bug *before* editing code, fixes root cause once in shared code, adds a regression test. Stops and asks one smart diagnostic question if stuck 3 turns in a row. | Say *"it's broken"* or paste an error, or `/hunting` |
| **`/swarming`** | Boss + named crew orchestration. Boss delegates building to named agents (`Ada`, `Leo`, `Maya`...) using your 3 modes: `lite` (parallel scouts/reviewers, 1 writer — cheapest), `medium` (2–3 parallel builders on disjoint files — default), `full` (parallel builders in separate git worktrees + merger — fastest, highest tokens). Shared scout notes + compact status reports keep token spend down. Runs automatically in slice builds (use `--solo` to opt out) or via `/swarming`. | `/swarming [lite\|medium\|full]` or auto via `slices-forging` |
| **`/evolving`** | **Automatic self-improvement without just `.md` notes.** Zero-token hooks (`evolve-hook.mjs`) silently capture repeat Bash failures and user corrections into a bounded ledger. Auto-promotes project-local repeats into **live PreToolUse command guards** (block bad commands immediately), regression tests, verified learned skills (`learned-*`, 3 anti-guess gates), or tiny rules — cross-project globals only after your OK. Also runs an **on-demand benchmark evolution lab** (`/evolving <skill>`) that hill-climbs a skill on real test cases (blind-judged + held-out set) with safe snapshot keep/revert. | Auto via `/weeding`/`/githubbing` (silent when clean) + `/evolving [auto\|global\|<skill>]` |
| **`/extending`** | **Your "add new stuff to my workflow" button.** Give it a rough idea (or say "I don't know" and pick from suggested ideas, or `--from owner/repo` to remix an external skill) — it updates skills, `rules/spotlight.md` routing, README, `docs/`, and `THIRD_PARTY_NOTICES.md` licenses, runs `check-sync.mjs` + `npm test` + root-sweep, commits locally, and offers to install the update live. You never edit test counts or file wiring by hand. | `/extending [idea]` or just *"add a feature to my workflow"* |
| **`/weeding`** | Pulls weeds: reviews diff against the locked plan and against bloat/dead code, runs `tidying` automatically, fixes clear-cut weeds itself, only asks you on real trade-offs. | Auto before done, or `/weeding` |
| **`/sharpening`** | Sharpens the blade after a rough session: turns mistakes into lint/`.gitignore` checks or ≤3 short rules inside a deduplicated managed block in `AGENTS.md`/`CLAUDE.md`. | Auto after hard bugs and in `/githubbing`, or `/sharpening` |
| **`/githubbing`** | Wraps up: clean local commits (on a feature branch when remote exists), asks once before pushing/opening a PR, writes a short visual PR body with real before/after proof and plain-English risk ("Easy to undo? Yes/No"). | Type `/githubbing` or *"ship it"* |
| **`/tidying`** | Root & folder hygiene. Uses a deterministic scanner (`scripts/root-sweep.mjs`) + safe `git mv` + import fixes + post-move test verification. | **Automatic** on new scaffolds and inside `/weeding`; `/tidying` for deep cleans |
| **`/spotlight`** | Manual session switch for the output brain (`on`, `off`, `status`). Clean-root and safety rules always stay on. | `/spotlight off` or `/spotlight on` |

### What a typical build looks like

1. You type `/braining I want a habit tracker that works offline on my phone` (braining picks Normal mode; for a crazy unknown like an OS from scratch it auto-picks Miracle Map mode).
2. Agent checks facts, then pops up 4 clickable question cards at a time with recommendations — click your choices (or type custom answers, or click **Explain it simply** on any confusing technical question).
3. It summarizes what it heard and shows **Start building (Recommended)**. Click it.
4. It chops steps, hammers slice by slice with tests and local saves, tidies the root, weeds bloat, and comes back with: **what works now + exact command to try it**.
5. When you're happy, say **ship it** — it commits cleanly and asks once whether to push/open a PR.

---

## Clean roots, guaranteed by design

Workflow files never pollute your project root:

```text
your-project/
├── package.json          # standard stack files only
├── README.md
├── .gitignore            # ignores .env, build output, and ALL of .forge/
├── src/                  # code grouped by job (invoices/, clients/), not random copies
├── tests/                # or colocated tests — one convention
└── .forge/               # GITIGNORED BY DEFAULT — private plans/memory/maps stay on your machine
    ├── now.md            # live position card (≤35 lines — current step + next step)
    ├── project.md        # project facts: stack, run/test commands, what works (≤40 lines)
    ├── decisions.md      # locked decisions D-01.. + rejected list (≤20 active)
    ├── miracle/          # braining Miracle Map mode files: <slug>/map.md + tickets/NN.md + research/
    ├── plans/            # braining context + sliced build plans
    └── tmp/              # gitignored scratch (screenshots, repro scripts)
```

### Token-saving memory (`.forge/`)

Built from patterns in GSD (`STATE.md` digest caps), Matt Pocock (locked decisions + ADR conflicts), Superpowers (`task-brief` extraction + ledgers), and Beads (re-injection after compaction), with zero external daemons or MCP servers:
- A fresh chat reads only `now.md` (~300 tokens) to know its exact step, plus `project.md`/`decisions.md` when needed (~600 tokens total) — never scans all plan files.
- `slices-forging` loads the current slice through `skills/slicing/scripts/slice-brief.mjs` (`--next` for next slice, `--status` for position, `--frontier` for parallel-ready slices) so the whole plan never passes through context repeatedly. Mid-build `In progress` + dirty git files trigger an automatic WIP check on resume.
- Rejected ideas are recorded in `decisions.md` so the agent never wastes tokens suggesting them again. Open a fresh chat when context gets heavy instead of stacking expensive `/compact` summaries.

Root hygiene has **three layers**, so it holds even in long sessions:
1. **Prevention law** in `spotlight.md` (installed into persistent rules): no `backup`/`v2` files, no AI summary `.md` files in root unless you asked for a document, no duplicate `utils`/`helpers` folders, `.gitignore` from minute 1.
2. **Automatic sweep** inside `/weeding` via `tidying` (runs the root scanner on every finish).
3. **Safe `full` tidy** when you explicitly say *"clean up this messy repo"* — proposes a move plan, confirms with you, moves with `git mv`, fixes imports, and proves tests/build still pass.

---


## Token diet + `disable-model-invocation` (Matt Pocock's pattern)

Our installer splits the 12 skills the same way `mattpocock/skills` does — **user entry doors** vs **internal engines** — so automatic pipeline calls keep working while prompt context stays tiny:
- **User-invoked (`disable-model-invocation: true` in `SKILL.md` + `policy.allow_implicit_invocation: false` in `agents/openai.yaml` for Codex):** `braining`, `githubbing`, `extending`, `spotlight`. They run only when you type `/name` (or via a one-line Spotlight routing rule that reads their `SKILL.md` on explicit intent). Their descriptions are 1 short line (~55–90 chars).
- **Model-invoked (`disable-model-invocation: false`):** `slicing`, `slices-forging`, `swarming`, `weeding`, `tidying`, `hunting`, `sharpening`, `evolving` — engines the pipeline calls via the Skill tool or natural phrases ("it's broken", "review this"). Descriptions capped at ≤200 chars with concrete trigger keywords.
- **Per-turn rule block (`rules/spotlight.md`) cut from ~7,330 chars to ~3,200 chars**, and total skill descriptions cut from ~5,290 chars to ~1,340 chars. `check-sync.mjs` enforces hard budgets (spotlight ≤4,500 chars, total descriptions ≤2,600 chars, each ≤200) so context bloat can't creep back.

## Built-in safety shield, independent review, and private memory

- **Always-on `safety-shield.mjs` PreToolUse hook** (installed with `--hooks` / default interactive yes; cross-platform Node, zero LLM tokens):
  - Blocks `git reset --hard`, `git clean -fd`, `git push --force`, `git branch -D`, `prisma migrate reset`, `DROP DATABASE`/`TRUNCATE TABLE`, `rm -rf /` — after you explicitly approve a destructive command in chat, it can run with `ALLOW_DESTRUCTIVE=1` prefix.
  - Blocks `Read` and `cat` on `.env` / `.env.local` / private keys (`.env.example` stays readable) so secrets never enter chat context.
  - Blocks `Edit`/`Write` on safety hook scripts, guard rules, and `.claude/settings.json` so an agent can't quietly edit its own guardrails.
- **Redaction everywhere:** `hunting` redacts secrets before quoting logs, and `evolving`'s ledger redacts keys/DB passwords before writing anything to disk.
- **Secrets via local wizard, never pasted in chat:** `skills/braining/scripts/setup-wizard.mjs` opens the dashboard, masks your typed input in your own terminal, writes `.env` with `600` permissions + `.env.example` + `.gitignore` (optional `--gh-secrets` to push CI secrets to GitHub). Agents verify with `--check`, which prints only missing variable names — never values.
- **Independent review & test quality:** `weeding` uses fresh-context reviewer subagents (Spec/user-stories lens + Bugs/Security/Lean lens), enforces a security gate (RLS enabled, `service_role` out of client bundles, handler-level auth not just middleware, parameterized SQL), and has a **hard max of 2 fix-and-recheck passes** so fix loops can never run 50 rounds overnight. `slices-forging` bans 4 test anti-patterns (tautological tests, implementation-coupled tests, mock drift, horizontal test-first batching), and `verify-boot.mjs` proves typecheck/test/build plus a real HTTP server boot.
- **Private `.forge/` by default:** `.gitignore` ignores **all of `.forge/`** (`now.md`, `decisions.md`, plans, maps) — nothing private lands in public GitHub repos. Want to share one plan? Run `git add -f .forge/plans/<file>.md` manually (or opt into GitHub Issues). Mid-build changes of mind go through `braining`'s `change-plan` flow (updates only affected decisions/slices, keeps `Done: yes` work, and resumes immediately).

## Safe to run on your machine

- **Never destroys your `CLAUDE.md` or `AGENTS.md`:** Spotlight and Sharpened rules live between HTML comment markers. Reinstalling updates only that block; everything you wrote outside it stays byte-for-byte intact.
- **Never mixes with other people's skills:** if a skill folder with one of our names already exists and was not installed by hybrid-forge, it is moved to `<skills-dir>/.hybrid-forge-backup/` first, and you get the exact backup path. (Matt Pocock's own `grilling` is a different name, so it stays untouched alongside `braining`.)
- **Never pushes to GitHub without asking** and never commits `.env` or `.forge/`. Local slice commits are automatic so you can undo any step.
- **Uninstall removes only what it owns:** folders carrying hybrid-forge's `.hybrid-forge-owned.json` marker and its marked rule blocks, then prunes folders that became completely empty.

---

## Make this repo yours (GitHub + npm publish)

> **Full step-by-step walkthrough (with screenshots-level detail, `gh` and browser options, npm Trusted Publishing setup, and troubleshooting): see [`docs/PUBLISHING.md`](docs/PUBLISHING.md).**

To fill your GitHub username, author name, `LICENSE` copyright line, repo URLs, and issue/security links automatically, run:

```bash
node scripts/configure-publisher.mjs --github hassounngh-prog --name "Your Name"
```

This package is unscoped as `hybrid-forge` (verified free on npm at creation time). To publish under your name:

1. Update `"author"` and `"repository"` in `package.json` with your GitHub username.
2. Create an empty repo named `hybrid-forge` on GitHub, then run:

```bash
git init
git add .
git commit -m "Initial hybrid-forge release"
git branch -M main
git remote add origin https://github.com/hassounngh-prog/hybrid-forge.git
git push -u origin main
```

3. Test the GitHub-based install from another terminal: `npx github:hassounngh-prog/hybrid-forge`.
4. To publish to npm registry (optional but gives you short `npx hybrid-forge`):

```bash
npm login
npm publish --access public
```

### Updating or customizing your skills later

- Edit any `skills/<name>/SKILL.md` or `rules/spotlight.md` in this repo, bump `"version"` in `package.json`, commit & push (or `npm publish`).
- Re-run `npx hybrid-forge@latest` (use `@latest` so npx skips its local cache; or `npx --allow-git=all github:hassounngh-prog/hybrid-forge#main` for GitHub installs) — it refreshes owned skills, removes outdated owned skill folders, and updates the marked rules block in place.
- If you rename a skill folder, keep `name:` in its frontmatter matching the folder name, update routing references in `rules/spotlight.md`, and run `npm test` — tests enforce this contract.

For a deeper walkthrough with example prompts, read **[docs/guide.md](docs/guide.md)**.

## Development

```bash
npm test    # runs node:test suites (zero dependencies needed)
```

## Credits & license

MIT — see [LICENSE](LICENSE) and **[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)** for full license notices and credit to Matt Pocock, Dietrich Gebert (Ponytail), Forrest Chang / Andrej Karpathy, Ayoub Ghriss (`i-have-adhd`), and Dex Horthy / HumanLayer (`show-me`).


---

## Contributing, security, and license

- **Contributing:** read [`CONTRIBUTING.md`](CONTRIBUTING.md) — `npm ci && npm run check` runs tests and deterministic sync checks with zero runtime dependencies.
- **Security policy:** [`SECURITY.md`](SECURITY.md) — report vulnerabilities privately via GitHub Security Advisories (never public issues for security holes).
- **Changelog & releases:** [`CHANGELOG.md`](CHANGELOG.md) (Keep a Changelog + Semantic Versioning).
- **Community:** [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) (Contributor Covenant v2.1).
- **License & attribution:** MIT — see [`LICENSE`](LICENSE) and [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) for full copyright and permission notices of every upstream source that inspired a mechanic.
