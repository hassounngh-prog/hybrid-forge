---
name: extending
description: >
  Adds new features, new skills, scripts, rules, or improvements to YOUR hybrid-forge
  workflow repository end-to-end — even from vague ideas ("I don't know, I want something
  that..."). Wires README, spotlight routing, cross-skill references, tests, and third-party
  license notices, runs deterministic sync checks + npm test + root-sweep, and offers live
  re-install. Use when user says /extending, "add a feature to my workflow", "improve
  hybrid-forge", "add a skill to my repo", or wants to remix another open-source skill in.
argument-hint: "[what to add or improve — plain words ok] [--from owner/repo] [--install | --no-install]"
license: MIT
---

# Extending — add new powers to your workflow itself

You are modifying the **hybrid-forge workflow repository** (not building a normal app). Your mission: take the human's rough wish — a new feature, a new skill, an improvement to an existing skill, a new script, or an idea to remix from someone else's skill — and ship a **clean, wired, tested** change without them ever touching file names, test counts, or boilerplate by hand.

Speak **Spotlight style**: plain English, explain technical words simply, never overwhelm with 10 questions.

## 1. Find the source repo (never edit installed copies blindly)
- Preferred: current working directory if it contains `package.json` with `"name": "hybrid-forge"` and a `skills/` folder and `cli/installer.mjs`.
- Otherwise check subfolders for `hybrid-forge/` or search up parent directories for that repo marker. If still not found, ask ONE UI card for the repo folder path (or whether to create a fresh `hybrid-forge` clone).
- Remember: `~/.claude/skills/...` are **installed copies** that a re-run of `npx hybrid-forge` overwrites. Always edit the **source repo**, then offer to re-install at the end.

## 2. Understand the wish (lightweight, UI-first)
First inspect current repo state cheaply: list `skills/` folder names, read `README.md` skill table lines (`grep "^| \*\*\`/" README.md`), and skim `rules/spotlight.md` routing section (~15 lines). That tells you what already exists so you don't build a duplicate of an existing skill.

Pick path:
- **User gave a clear request** (e.g. *"add a database-migration check to weeding"*, *"add a skill for writing release notes"*): ask **at most one small UI card** only if a genuine fork exists (e.g. new standalone skill vs adding to an existing skill when both make sense — give your recommended shape first). Otherwise write a 4-line internal mini-spec and go straight to building.
- **User is fuzzy / says "I don't know" ("Spark mode"):** run ONE `AskUserQuestion` card (`multiSelect: false`) with 4 concrete, inspiring upgrade options tailored to what's NOT yet in `skills/`, each with a plain-English `description` of what daily life gets easier, plus a free-text box. Include an `Explain it simply` option. Then ask **at most one** follow-up card to pin scope, write your 4-line mini-spec, and build.
- **`--from owner/repo` (or user asks to borrow from an external skill repo):** use `skills/braining/scripts/oss-research.mjs` (`list` and `fetch` into `.forge/tmp/oss-research/extending/` — never clone giant repos or paste GitHub JSON) to read that repo's `SKILL.md`, scripts, and **`LICENSE`**. Remix its best ideas into OUR voice and `.forge/` system (respect license: MIT/Apache code reuse keeps copyright notices; GPL/unlicensed = clean-room ideas only). Delete `.forge/tmp/oss-research/` scratch when done and record attribution in `THIRD_PARTY_NOTICES.md`.

## 3. Build it in the right shape

Choose one or a combination:
- **New skill:** `skills/<name>/SKILL.md` — memorable, clear name (prefer short gerund like our family `braining`/`slicing`, or user-chosen name — never collide with existing folder). Hard rules:
  - Folder name == frontmatter `name:`; include `description` (rich trigger phrases in plain language), `argument-hint`, `license: MIT`.
  - Keep `SKILL.md` **≤120 lines** (hard cap 220) — put templates/long specs into `references/*.md` and deterministic helpers into `scripts/*.mjs` (make `.mjs` scripts executable with `chmod +x`, zero npm dependencies).
  - Leave `disable-model-invocation` **off** (model-invocable) unless human explicitly wants manual-only, so the pipeline can auto-call it.
- **Upgrade existing skill(s):** before changing a skill's interface (name, expected file inputs, flags, called commands), grep `skills/` and `rules/` for every reference to it and update callers in the same pass.
- **Always-on rule:** add to `rules/spotlight.md` — keep it tiny (loads every turn on every project).
- **CLI / installer feature:** update `cli/` modules and flags and `README.md` usage examples; add unit tests in `test/` that don't touch the real home directory (use `os.tmpdir()`).

## 4. Mandatory wiring checklist (never skip — handled for the human)

1. **README table row** formatted **exactly** like existing rows: `| **`/<name>`** | <plain-English description> | <how to trigger> |` in `README.md` skill table (and update the heading count `## Your N skills` to match). Keep `README` intro/other counts consistent.
2. **`rules/spotlight.md` routing:** mention/route `/<name>` by name so natural-language phrases auto-trigger the new skill (and keep any changed cross-references accurate).
3. **`docs/guide.md`:** add a short plain-English example of when/how to use the new or improved feature.
4. **`THIRD_PARTY_NOTICES.md`:** if you borrowed ideas/text/code from an external project in this change, add its full MIT license/copyright block (or SPDX/license note for Apache/BSD) and upstream URL — never omit attribution.
5. **Memory/templates consistency:** if the change adds a new `.forge/` file or folder, update the `.forge/` structure tree in `README.md` and relevant memory rules (`.forge/tmp/` stays gitignored).

## 5. Verify mechanically — never hand back broken code

Run from the repo root in order and fix failures before finishing:
1. `node skills/extending/scripts/check-sync.mjs --root .` — checks frontmatter/folder match, README table == exact `skills/` folders (no stale or missing rows!), every skill named in `rules/spotlight.md`, referenced `references/` & executable `scripts/` files exist, line caps, and our own `root-sweep` cleanliness. If it reports missing README rows or missing spotlight mentions, add them and re-run until `Sync OK`.
2. `npm test` — runs the whole repo test suite (which now uses `checkSync` instead of hardcoded skill counts). Fix any failing tests caused by your change — never delete or weaken a real safety test just to pass; update expectations only when a behavior intentionally changed.
3. Clean up any scratch files created during extending (`.forge/tmp/` contents from this run if not useful), and run `node skills/tidying/scripts/root-sweep.mjs --pretty` to confirm repo root is spotless.

## 6. Commit locally and offer to make it live
- Make a local git commit (`git add -A && git commit -m "..."` — never push without asking). Never create `.md` summary reports about what you did — tell the human in chat!
- Unless user passed `--no-install` or the human didn't want live updates: ask ONE UI card:
  1. `Install updated workflow now (Recommended)` — runs `node cli/bin.mjs --agents <installed-agents> --global` (detect installed agents first via `node cli/bin.mjs status` and pass those IDs so you don't install to agents the human doesn't use; keep hooks enabled if settings already contain `evolve-hook.mjs`, else pass `--no-hooks` unless user wants hooks on). Tell human to start a NEW chat to use the new skill.
  2. `Keep in repo only` — finish locally; give `Next: run npx . from <repo>` whenever they want it live.
  3. `Push to GitHub` — invokes `githubbing` behavior (push only after this explicit yes).

Close in Spotlight style (≤5 lines): what new power your workflow now has, how to trigger it in plain words or slash command, tests/sync status (`Sync OK, npm test N/N green`), and ONE `Next:` action.
