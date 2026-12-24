---
name: sharpening
description: >
  Sharpens the workflow blade after heavy building: turns mistakes, debug spirals, and
  friction from this session into permanent guardrails — mechanical checks first, and a
  few short plain-English rules written into a managed block of AGENTS.md / CLAUDE.md.
  Runs automatically after hard bugs (hunting), at the end of githubbing, and when the user
  says /sharpening or "retro". Never bloats the rule file with duplicates.
argument-hint: "[scope, optional]"
license: MIT
---

# Sharpening — tune the workflow, not just the code

Hammering dulls the blade. After a rough session, a bug that took several tries, or a finished feature, you sharpen the *environment and instructions* so the next session doesn't repeat the same wound.

**Core rule (from Matt's `retro`):** mechanical mistakes become deterministic checks (linters, tests, scripts, `.gitignore`); judgment or communication mistakes become short, sharp rules. Never fix the environment by rewriting the product code for an unrelated mistake, and never write a diary of what went wrong.

## 1. Gather evidence from this session
Look only at what actually happened in this session (or the scope the user named):
- Commands that failed repeatedly, tests that broke from a predictable cause, wrong guesses about project paths or commands, repeated human corrections ("no, use...", "stop doing..."), lint/type errors that showed up more than once, or an anti-spiral moment from `hunting`.
- If the session was smooth and nothing repeated or hurt, do nothing and say in one line: `Blade is sharp — no guardrail needed.` Do not invent rules for ceremony.

## 2. Convert each real lesson to the strongest guardrail

For each lesson (pick at most 3 highest-value ones per run):

1. **Mechanical & recurring? Build a check instead of a wish.**
   - Secret or `.forge/tmp/` files nearly committed → tighten `.gitignore`.
   - Wrong import paths, unused vars, broken API types → ensure existing `tsc --noEmit` / ESLint runs in verification (or suggest adding the script to `package.json` — ask before editing `package.json` scripts).
   - A specific bug that escaped → add one fast regression test (with confirmation if it touches new test infra).
2. **Judgment or habit mistake? Write ONE crisp imperative rule (≤ 20 words).**
   - Good: `Run the project build before declaring a route working.` / `Never edit generated files in src/generated/.`
   - Bad (too vague): `Be careful with types.` / `Write clean code.`
   - Bad (session gossip): `The human got annoyed on Tuesday because we edited utils.ts.` — keep rules timeless and about the repo, never about emotions.
   - State any technical word plainly so the human understands the rule too.

## 3. Write into a managed block (no bloat, no duplicates)
Never overwrite or edit the human's hand-written rules outside your markers. Target file: the project's existing `AGENTS.md` (and `CLAUDE.md` if that's the repo's main agent file — update both only if both already exist in the project root; never create both just for this).

Use these exact markers:

```markdown
<!-- hybrid-forge:sharpening:start -->
## Sharpened rules (learned from real sessions)

- <≤20-word rule>
<!-- hybrid-forge:sharpening:end -->
```

- On each run, read the current bullets inside the markers, merge duplicates or overlapping rules into sharper wording, keep the total inside the block at **at most 15 bullets** (drop the oldest lowest-value bullet only if you replace it and report that you replaced it).
- Never add a rule that contradicts rules elsewhere in `AGENTS.md`/`CLAUDE.md` — if it does, surface that conflict in one line and ask via UI picker which one to keep.

## 4. Apply and report (low friction)
- If `sharpening` was called automatically by `hunting` or `githubbing`: apply the `.gitignore`/managed-block rule updates directly (they live inside your own markers and are non-destructive), and ask via one compact UI card ONLY for changes to `package.json` scripts, new dev dependencies, or dropping an older rule.
- If called manually by the human (`/sharpening`): show the proposed 1–3 rules and ask once via UI picker (`Apply all (Recommended)` / `Pick which to apply` / `Skip`).
- Report in spotlight style (max 4 lines): what you sharpened, exact file touched, and `Next: nothing — future sessions load this automatically.` (or one tiny command if a mechanical check was added).
