# Benchmark Evolution Lab (Darwin 3.0 + Karpathy autoresearch + Ralph safety)

**Evidence rule (from Darwin 3.0's cited research):** judging a `SKILL.md` by reading its text correlates ~0 with real gains. Keep or revert **only on measured behavior on real task runs** — never on "looks cleaner". Lean beats verbose: small focused skills outperform exhaustive ones.

**Safety rule (improved over autoresearch's `git reset`):** NEVER run `git reset` or `git checkout --` on the user's repo (it destroys uncommitted work). Use `evolve-ledger.mjs` snapshot/restore helpers on **one target file only** — atomic and safe on dirty working trees.

## Inputs & budget gate
- Target skill file: user names a skill (resolve in local repo `skills/<name>/SKILL.md` if inside hybrid-forge repo, else installed skill path `<skills-dir>/<name>/SKILL.md`). Resolve `<ledger>` = `evolve-ledger.mjs` path in this skill's `scripts/` and `<evolving-dir>` parent.
- Defaults: `--rounds N` default **3** (hard ceiling 8 unless user explicitly overrides), timeout ~10 min per case run (kill/cap long hangs).
- Cost is real tokens: confirm ONE UI card before first run (show target skill, number of cases, rounds, rough relative cost: `~2×cases×rounds subagent runs`). If `--yes` flag passed by user, skip confirmation.

## Step 1 — Build the test suite (practice vs held-out files on disk)
Store in `.forge/tmp/evolution/evals/<skill>/` (gitignored — never project root!):
- `dev.json`: **4–6** realistic cases exercising the skill's main trigger and known weak spots (ask user for their real painful examples first — 1 UI prompt — or synthesize from skill description if none given).
- `holdout.json`: **3** separate cases **never read into your context during iteration** (file-level separation so you literally cannot overfit to them!).
Each case object: `{ "id": "c1", "prompt": "<task given to worker subagent>", "checks": ["<check>", ...] }`.
Checks: prefer **deterministic shell/Node checks** run in the case workspace (exit 0 = pass, e.g. `node test.js`, `grep -q ...`) plus optional short rubric statements judged by a blind subagent (`"Output leads with an action command"`).

## Step 2 — Baseline measurement (metric = weighted pass count + tool calls)
- Prepare isolated scratch workspaces per case under `.forge/tmp/evolution/evals/<skill>/runs/` (copy minimal fixture files if cases need starter code — keep tiny).
- For each `dev.json` case, run in a **fresh named subagent** (`Eva` = with candidate skill, `Base` = bare baseline without skill on first run — named human+role per swarm convention). Pass the skill text/file pointer to `Eva`, and ONLY the task prompt + fixture paths (fresh context, no parent history!). Workers write their output to `runs/<case>/output.md` and report back ONLY a path + 1-line summary.
- Score **without biasing the judge**: deterministic checks run via script exit codes; subjective rubric items judged by a separate fresh **blind judge** subagent given ONLY case rubric + output file (never told whether it's baseline or candidate or which round it is).
- Record `dev` weighted check pass total (e.g. `9/14`) and average tool calls. Log baseline via:
  `node <ledger> lab-log --root <root> --skill <name> --metric "<passes>/<total>" --lines <SKILL.md line count> --status keep --hypothesis "baseline"`.
- Save a **baseline snapshot** of `SKILL.md` once:
  `node <ledger> lab-snap --root <root> --file <abs SKILL.md> --tag base` → remember returned snapshot path as `ORIGINAL_SNAP`. After each `keep`, also snapshot best version with a new tag (`best`) so rollback returns to LAST KEPT, not just original.

## Step 3 — Bounded hill-climb loop (run N rounds without pausing to ask "continue?")

For round = 1..N (or until user interrupts):
1. **Form ONE clear hypothesis** from failures in previous run (read failed checks + short failure reasons from case runs, NOT full transcripts): e.g. "Add explicit negative check before X", "Remove vague paragraph that causes loop Y". One hypothesis per experiment so results are attributable.
2. Edit **only** `SKILL.md` (evaluation files `dev.json`/`holdout.json` are **READ-ONLY** — never edit tests to make a score go up!).
   - **Simplicity ratchet:** prefer deleting or clarifying over appending. Target net line growth ≤ +10 lines unless hypothesis demands more.
3. Run `dev.json` cases in fresh named subagents (`Eva` workers) and score with the SAME checks/blind judge protocol as baseline. Record `metric = passes/total`, `lines = wc -l`, and average tool calls.
4. **Keep / Discard ratchet:**
   - **KEEP** if: (`passes` strictly increases) **OR** (`passes` equal AND `lines` drops ≥10% with no tool-call increase — simplification win!). Log `keep`, snapshot new best via `lab-snap --tag best-<round>` (use latest kept snapshot as restore target next round).
   - **DISCARD** if `passes` is worse, or equal with more bloat / more tool calls. Restore ONLY `SKILL.md` from last kept snapshot:
     `node <ledger> lab-restore --root <root> --file <abs SKILL.md> --snap <best snapshot path>`. Log `discard` (or `crash` if runs timed out/failed — restore after crash too!).
5. Keep `.forge/tmp/evolution/results-<skill>.tsv` uncommitted — it is the experiment log. Never spam user with per-round prose between rounds except one tiny status line if rounds take a long time.

## Step 4 — Held-out gate (anti-overfitting — run ONCE at end)
- Now (and only now) read `holdout.json` and run baseline (original from `ORIGINAL_SNAP`) vs current best on the held-out cases (separate fresh named workers).
- **Promotion gate:** candidate passes if held-out check passes **>= baseline** (no regression on unseen tasks). If held-out regresses, revert `SKILL.md` to `ORIGINAL_SNAP` (`lab-restore`) and report `Evolution rejected on held-out tests — reverted cleanly.`

## Step 5 — Human checkpoint & clean application
Show a tight Spotlight summary: lines before→after, dev score baseline→best, holdout comparison, and top 2–3 concrete wording changes made. Ask ONE UI card:
1. `Keep evolved skill (Recommended)` — file already holds best (or restore from best snapshot), leave in place.
2. `Discard and revert` — run `lab-restore` with `ORIGINAL_SNAP` and confirm restored.
After applying:
- If editing an installed skill copy of `hybrid-forge` (e.g. `~/.claude/skills/braining/SKILL.md`) and source repo `skills/braining/SKILL.md` also exists: remind user in one line to copy the improvement back to the source repo (otherwise next `npx hybrid-forge` update will overwrite installed edits) — or offer to copy it to the source path if in scope.
- Remove case run workspaces `.forge/tmp/evolution/evals/<skill>/runs` to save disk (keep `dev.json`/`holdout.json` and `results-*.tsv` for future retests).
