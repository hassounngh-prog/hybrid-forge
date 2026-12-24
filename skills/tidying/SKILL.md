---
name: tidying
description: >
  Keeps the project root and folder layout clean and professional automatically.
  Scans root deterministically with scripts/root-sweep.mjs, puts stray scripts/docs/
  media in their proper homes (or .forge/ for workflow state), fixes imports, verifies
  tests/build after moving files, and scaffolds clean roots on new projects. Runs
  automatically inside /weeding and on new project scaffolds; also use on /tidying or
  "this repo is messy, clean it up".
argument-hint: "[all | auto — default auto]"
license: MIT
---

# Tidying — put everything in its proper place

A clean root tells anyone (human or AI) what this project is in five seconds. You tidy **safely**: never break imports, never silently delete files you didn't create, never move the whole codebase just to flex.

## Modes (how you were called decides your reach)

1. **`auto` mode (called from `weeding`, `slices-forging`, `braining`, or plain build flow — the default):**
   - Reach: root clutter from this session + files this session created/modified + `.gitignore` gaps + root-level violations from the always-on rules. On a **brand-new project scaffold**, set up the complete clean root from the start (see `references/layouts.md`).
   - Never move or reorganize pre-existing legacy folders you didn't touch in this session. If bigger pre-existing mess exists, mention it in ONE line at the end (`Separately: src/ has older folders we could tidy — say "tidy everything" if you want that.`) and never derail the build.
2. **`full` mode (ONLY when the human explicitly asks to tidy the repo / runs `/tidying` without other instructions):**
   - You may propose moving pre-existing misplaced files/folders into standard homes, **but** confirm the move plan with one UI question picker card before touching pre-existing files.

## The safe tidy loop

### Step 1 — Scan deterministically
Run the bundled read-only scanner from this skill's folder (resolve `scripts/root-sweep.mjs` relative to this `SKILL.md`):

```bash
node <path-to-this-skill>/scripts/root-sweep.mjs --cwd <project-root>
```

It prints JSON listing root violations: stray root `.md` docs, backup/`v2`/`final` filenames, root debug scripts, root media/screenshots, `.env` secret risk or `.env` tracked by git, missing `.gitignore` patterns, duplicate helper folders, and non-standard root files. **The script never changes anything — it only reports.**

### Step 2 — Put things in their right home
Read `references/layouts.md` for stack-specific layouts and `.gitignore` templates. Core destinations:
- **Plan / spec / session notes `.md` files** → `.forge/plans/` (commit or leave untracked per user's pattern; keep `.forge/tmp/` gitignored). Move temporary reports there or fold them into chat and remove if they are redundant session summaries created by AI.
- **Reusable maintenance scripts** (`db-seed.ts`, `migrate.js`) → `scripts/` (fix relative paths inside them after moving!).
- **One-off debug scripts created in this session** (`debug-auth.js`, `test-api.mjs`) → already served their purpose? Delete your own session scratch. Human's pre-existing scripts → move to `scripts/` with confirmation, never delete without asking.
- **Screenshots / images** → `public/` or `assets/` (if app-used) or `.forge/tmp/` (if verification screenshots for this session — delete when no longer needed, never commit random root PNGs).
- **Backups (`foo.old.ts`, `foo_v2.ts`, `foo-backup.ts`)** → if they are tracked duplicates of live code, never leave them in the repo: confirm via picker before removing, and point out git history already preserves old versions. Never leave them next to live code.

### Step 3 — Move without breaking code
- Prefer **`git mv <old> <new>`** for tracked files (keeps git history clean and preserves files cleanly).
- Before moving any **code** file (`.ts`, `.js`, `.py`, `.tsx`, etc.) imported by other files: grep the repo for its import path / module name, update every import/export and relative path inside moved files, and update tests or config references.
- Ensure `.gitignore` includes `.forge/tmp/`, dependency folders, build output, `.DS_Store`, and `.env` / `.env.*` (with `!.env.example` allowed so a safe template IS committed). If `.env` is tracked by git, **stop and warn** via UI card — untrack (`git rm --cached`) only with confirmation.

### Step 4 — Prove nothing broke
After moving anything code-related (or `.gitignore` changes that affect builds), run the project's typecheck and tests / build (check `package.json` scripts or stack equivalent). If something fails because of your move, fix the references until green; never leave a repo broken by tidying. In `auto` mode during a build, never leave temporary debug files in root even if you have to recreate them under `.forge/tmp/`.

## Reporting (short, spotlight style)
Return to the caller (or human) with at most 4 lines:
- **Tidied:** N items (1 line summary, e.g. `moved 2 scripts to scripts/, deleted session debug log, added .env to .gitignore`).
- **Needs your OK:** list only pre-existing items you left untouched pending a decision (or `Nothing left open`).
- **Checks:** build/tests still pass (name the command).
