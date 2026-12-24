---
name: evolving
description: >
  Automatic self-improvement system: zero-token capture hooks record recurring command
  failures and user corrections, promotes repeated lessons into deterministic command
  guards, regression tests, verified project skills, or rules (project-local auto, global
  with confirmation), and runs an on-demand benchmark evolution lab that hill-climbs a
  skill against real test cases with keep/revert. Use on /evolving, automatically after
  weeding/githubbing, or when user asks the agent to learn/improve itself.
argument-hint: "[auto | global | <skill-name> [--rounds N] [--yes]]"
license: MIT
---

# Evolving — self-improvement by mechanics, not wishes

Three layers — only **layer 3** spends meaningful tokens:
1. **Capture hooks (always on, 0 LLM tokens):** `scripts/evolve-hook.mjs` watches Bash failures and user corrections silently, deduplicates by fingerprint into a bounded ledger in `.forge/tmp/evolution/ledger.json` (gitignored, max 60 entries). Injects at most one short reminder per recurring pattern and a tiny session-start list (only for repeats seen ≥2×; silent otherwise).
2. **Triage & promotion (cheap, runs here):** turns proven repeats into **guards, tests, skills, or tiny rules** — project-local automatic, cross-project global only after human OK.
3. **Benchmark evolution lab (on demand only, `/evolving <skill>`):** loads `references/lab-protocol.md` only when user explicitly asks to evolve a skill.

Speak Spotlight style: plain English, short lines, say what changed in one glance.

## Mode `auto` (default; also run automatically by `weeding` and `githubbing`)

1. Run the deterministic review script (resolve this skill's directory from this `SKILL.md` path):
   ```bash
   node <abs-evolving-dir>/scripts/evolve-ledger.mjs review --root <project-root>
   ```
   - Output is at most 8 compact lines (`id | local(Nx) / MULTI-REPO(K) | type | signature`).
   - If `No recurring lessons to promote yet.` → do nothing. During automatic runs inside `weeding`/`githubbing`, say **nothing at all** about evolving (don't add noise). If user invoked `/evolving` directly, reply in one line: `Nothing repeated yet — auto-capture is still watching.` Then stop.
2. Take **at most 5** candidates and apply triage below (details in `scripts/evolve-ledger.mjs` via CLI — always prefer CLI over raw edits so pin/marker safety holds):

### Triage table — route to the strongest mechanism

| Candidate kind | Promote into… | Command / action (project-local = NO permission needed) |
|---|---|---|
| **Mechanical command mistake** seen ≥2× caused by running a specific wrong command (hangs, nonexistent script, wrong flag) AND a specific regex can block it without blocking legit variants | **Live `PreToolUse` guard** — blocks the bad command on the VERY NEXT Bash call with plain reason (0 LLM tokens). Regex must be specific (5–160 chars, script rejects unsafe/broad `.*` patterns and regex-bombs). Never write `/^npm/` or `/npm test/` broad patterns that break normal tests — target exact broken invocation like `npm test -- --watch-all` or nonexistent `npm run bulid\\b`. | `node <dir>/scripts/evolve-ledger.mjs add-guard --root <root> --id <id> --pattern "<regex>" --reason "<plain why + what to run instead>"` (marks promoted automatically) |
| **Logic / behavior bug** (branch, API misuse, edge case) rather than a bad command string | **Regression test** in the project's normal test folder that fails on the mistake and passes on correct code. Keep minimal. Then `mark --status promoted --target <testfile>`. | Write test with your file tools, run it to verify pass, then `... evolve-ledger.mjs mark --root <root> --id <id> --status promoted --target "<test file>"` |
| **Repeatable multi-step workflow** (≥3 ordered steps, non-obvious commands/paths) **AND passes all 3 anti-guess gates** | **Learned project skill** `learned-<slug>` (only create if gates all pass — never enshrine guesses!): **(a)** a real passing verification check was run & exited green, **(b)** named failure pattern it avoids, **(c)** ≥1 ruled-out dead-end with why. Write `## Golden path` (numbered exact steps/commands), `## Checks`, `## Avoid (dead-ends)` in a short temp body file in `.forge/tmp/evolution/` then call CLI. Delete temp body file after. | Write body file then `node <dir>/scripts/evolve-ledger.mjs learn-skill --root <root> --skills-dir <project>/.claude/skills --slug "<slug>" --description "<short ≤100 char capability>" --body-file "<tmpfile>"`. Update existing learned skill rather than duplicate (`upsertLearnedSkill` refuses pinned skills — report instead of overriding). Then delete temp body file and `mark --status promoted`. |
| **Single standalone project fact / one-line correction** (env var name, exact command flag, folder path, tool version gotcha) | **One-line rule** via `promote-note` (≤20 words, imperative, plain English) or merge into `.forge/project.md` (keep ≤40 lines — merge with existing bullet rather than growing file). Never turn a one-liner into a skill! | `node <dir>/scripts/evolve-ledger.mjs promote-note --root <root> --id <id> --text "<≤20 word rule>"` (writes inside the shared `sharpening` markers in `AGENTS.md` — never outside markers) or edit `.forge/project.md` + `mark --status promoted`. |
| **One-off noise / not actually a lesson** (a failed command user asked to test deliberately, one-off network blip unlikely to recur) | Dismiss so it stops showing up in review (history count stays in ledger, status closed). | `node <dir>/scripts/evolve-ledger.mjs dismiss --root <root> --id <id>` |

### Global promotion (items tagged `MULTI-REPO(n)` — seen in ≥2 different projects)
- **Never auto-write global config.** Collect global-eligible items into **ONE UI picker card** (`AskUserQuestion`, `multiSelect: true` when appropriate) with a `Promote all to global rules (Recommended)` option, individual items, and `Keep project-only`.
- Only after human approves: write global rules via `promote-note --root <project> --id <id> --file ~/.claude/CLAUDE.md --text "<≤20 word rule>"` (never touch lines outside markers). Global guards (only if human explicitly requests) go into `~/.claude/hybrid-forge-guards.json` via a small JSON entry `{guards:[...]}` following same schema — offer only when clearly general across stacks.

### Report (2 lines max)
`Auto-evolved (reversible): <N> guard(s), <M> test(s), <K> learned skill(s), <R> rule(s).` + one concrete example line. Nothing else.

## Safety & lifecycle invariants (never violate)
- **Archive, never delete:** to retire a learned skill, run `evolve-ledger.mjs archive-skill --skills-dir <dir> --slug <slug>` (moves to `.hybrid-forge-archive/` recoverably; refuses `pinned` skills unless user explicitly asks for `--force`).
- **Pinned never auto-changes:** skills with `pinned: true` or rules tagged `[pinned]` in `AGENTS.md` are never overwritten or evicted. Humans pin a learned skill by adding `pinned: true` in its frontmatter.
- **Scope of auto-edit:** auto mode only creates/updates `learned-*` skills it manages, rule blocks inside `<!-- hybrid-forge:sharpening:start/end -->` markers, `.forge/evolution-guards.json`, `.forge/project.md` lines, and new test files. Never rewrite human-authored skills or text outside those blocks.
- **Guards never block themselves or our tools:** guard matcher ignores commands calling `evolve-hook.mjs` or `evolve-ledger.mjs`, and truncates command string to 2,000 chars. Remove a bad guard anytime by editing/removing its entry in `.forge/evolution-guards.json` (or tell human the exact command).

## Mode `global`
`/evolving global` → run `review`, take ONLY `MULTI-REPO` candidates, show the single global-promotion UI card from above, apply only approved ones.

## Mode `lab` — benchmark evolution (`/evolving <skill-name>`)
When invoked with a target skill name (e.g. `/evolving braining` or `evolve swarming`):
**Read `references/lab-protocol.md` in this skill's folder and follow it.** Never run lab loops automatically in background hooks or silently during other tasks — user chose on-demand only.
