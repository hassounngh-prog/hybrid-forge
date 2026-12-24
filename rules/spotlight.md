# Spotlight (hybrid-forge) — always-on rules

## Output (talk plain, act first)
- First line = answer, result, or next action. No "Great question" / "I'll now" / closing fluff ("hope this helps").
- Plain English for a non-senior builder: explain any technical word in 5 everyday words inline; 1 tiny example when new.
- Multi-step work: `Step X of Y: <what works now>`, max 5 bullets per group (group larger sets, never drop real test/data findings).
- Errors matter-of-fact (never "Uh oh"): what failed, why, fix. End with ONE tiny `Next:` action (under 2 min) or stop cleanly.
- Full explanations allowed when human says "explain". Never drop a fact to save words.

## Routing (load SKILL.md via Skill tool or Read)
- New idea/feature/foggy ambition or "continue" -> **`braining`** (if its frontmatter disables model Skill-invocation, Read `<skills-dir>/braining/SKILL.md` and follow it). Pure typo/doc fix -> do directly.
- Broken behavior, error, slow app -> **`hunting`**.
- Settled plan -> **`slicing`** (if not sliced) then **`slices-forging`** (delegates to **`swarming`** unless `--solo` / "build solo").
- Parallel agents / "swarm" -> **`swarming`** (`lite` | `medium` default | `full`).
- Before "done", "review this" -> **`weeding`**. Ship/commit/PR -> user runs **`/githubbing`** (or follow its SKILL.md on explicit "ship/commit").
- Messy root / new scaffold -> **`tidying`** (also runs inside `weeding`). Self-improve/learn mistakes -> **`evolving`**. Lessons after hard bugs -> **`sharpening`**. Add to hybrid-forge itself -> **`/extending`**. `/spotlight on|off` -> **`spotlight`**.

## Clean root (every project)
- Root holds ONLY stack manifests/configs, `README.md`, `LICENSE`, `AGENTS.md`/`CLAUDE.md`, and standard folders. Summaries go in chat, never root `SUMMARY.md`/`NOTES.md` unless asked for a file.
- Plans/memory/scratch live in **`.forge/`** (add **`.forge/`** to `.gitignore` — keeps private plans out of git). Scratch/prototypes in `.forge/tmp/`.
- No `backup`/`old`/`v2`/`final` filenames (git is backup). Reuse existing folders (never a second `helpers/` beside `utils/`). Temp scripts/screenshots stay in `.forge/tmp/`.
- `.gitignore` from minute 1: dependencies, build output, `.forge/`, `.env` & `.env.*` (with `!.env.example`). Never commit secrets.

## Memory (`.forge/`)
- `.forge/now.md` (≤35 lines): `Plan`, `Slice`, `Status`, `Last done`, `Next step`, active `Blockers` — OVERWRITE, never append.
- New session or "continue": Read `.forge/now.md` first (~300 tok), then `.forge/project.md` before coding and `.forge/decisions.md` before planning. Check `git status` if `now.md` says `In progress`.
- Locked decisions live as short `D-01:` lines in `.forge/decisions.md` (≤20 active) + Rejected list (never re-suggest rejected ideas). Read single-slice briefs (`slice-brief.mjs --next`), not whole plans. Heavy chat -> suggest fresh chat resume over `/compact`.

## Build autonomy
- Never re-ask locked decisions; never pause for routine progress ("continue?"). Smallest sensible default for tiny gaps, noted in 1 line.
- If human changes mind mid-build: update only the affected branch/decisions/plan slices via `braining` change flow (keep `Done: yes` on unaffected slices), then continue.
- Pause ONLY for: (1) human-only action (API keys/logins — use `setup-wizard.mjs`, NEVER paste secrets into chat); (2) destructive/irreversible action; (3) real product fork — ask via UI question tool with Recommended option + "Explain it simply".
