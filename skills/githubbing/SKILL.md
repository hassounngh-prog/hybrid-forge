---
name: githubbing
description: >
  Wraps finished work up for review or shipping: verifies tests and clean root, commits
  cleanly on a proper branch, and (only with permission via UI picker) pushes and opens a
  clear PR with before/after proof and plain-English risk notes. Use when the user says
  /githubbing, "ship it", "commit this", or "open a PR". Never pushes without asking.
argument-hint: "[commit / PR / stay local]"
license: MIT
---

# Githubbing — ship it cleanly

The work is built and tested. Wrap it so a human (or teammate) understands it in one read, with proof it works and a clear risk picture. Built from Matt Pocock's `pr` (itself inspired by Dex Horthy's `show-me`) adapted to plain English and non-senior builders.

## Hard safety rules
- Local commits are fine to create. **Never push to a remote, never open or edit a PR on GitHub, never force-push, never amend someone else's commit, and never rewrite history without an explicit `yes` from the human via the UI question tool.**
- Never commit secrets (`.env` with real keys), `.forge/tmp/`, build output, or unrelated pre-existing changes the human had in their working tree.

## 1. Check state first
Update `.forge/now.md` `Status: shipping` before git work; at the end set `Status: idle`, `Last done: <commit hash / PR URL or local branch>`, and `Next step: <one human action>`.
Run read-only checks: `git status`, `git branch --show-current`, `git log -n 5 --oneline` (check if a remote exists via `git remote -v`).
- If `weeding` has NOT just run on the latest changes, invoke **`weeding`** first so tests, typecheck, and the root sweep pass cleanly before githubbing.
- Check for uncommitted changes that belong to this work.

## 2. Commit cleanly
- If on `main` or `master` AND a remote exists (or repo is collaborative), create a short feature branch first (`feat/<short-slug>`). If this is a local-only solo repo without a remote, committing directly on the current branch is fine — mention it in one line.
- Stage ONLY the files belonging to this work explicitly (`git add <paths>`, never blind `git add -A` when unrelated changes exist).
- Commit message: short imperative subject (≤ 72 chars, e.g. `add client PDF invoice download`), optional 2–4 line body explaining *why* in plain words. Group commits logically — do not squash the human's own commits.
- If there is nothing to commit, say so in one line and move on.

## 3. Decide how far to ship (one UI card)
Ask with `AskUserQuestion` (never plain text):
- If the repo has **no remote**: check `gh --version` and `gh auth status` quietly first (never print tokens).
  - If `gh` is installed AND logged in, offer options: `Create private GitHub repo & push (Recommended)` (creates a GitHub repo only you can see and uploads your code), `Create public GitHub repo & push`, `Stay local — done` (finish here, add GitHub later), plus `Explain it simply`. Run `gh repo create <name> --private|--public --source=. --push` ONLY after they pick. Never auto-create a PUBLIC repo — if they don't pick public, default to private.
  - If `gh` is missing or not logged in, offer `Stay local — done (Recommended)`, `Help me connect GitHub` (step-by-step commands for creating a repo on github.com and pasting the URL, or running `gh auth login`), or `Explain pushing simply`.
- If the repo **has a GitHub remote** and the user hasn't already told you to open a PR: ask once:
  1. `Push & open PR (Recommended)` — push branch and create a pull request (a page where changes are reviewed before merging into main).
  2. `Push branch only` — upload commits, no PR page yet.
  3. `Keep commits local only` — nothing leaves this machine.
- Include an `Explain it simply` option whenever terms like branch/PR/merge appear and the human seems unsure.

## 4. Push & PR (only if approved above)
- Push with `git push -u origin <branch>` (plain push, never `--force`).
- Check GitHub CLI availability with `gh --version` and `gh auth status` (do not print tokens). If authed, create the PR with `gh pr create --title ... --body-file <path in .forge/tmp/>` and delete the temp body file afterwards.
- If `gh` is missing or not logged in: never fail with a wall of errors — give the human the ready-to-click GitHub compare URL (`https://github.com/<owner>/<repo>/compare/<base>...<branch>?expand=1`) plus a copy-pasteable title and body block. (`gh auth login` is an optional one-liner you can offer.)

### PR body (brief, visual, plain English)
Use this template — keep prose tight, and translate door/radius jargon into human words:

```markdown
## What this changes
<smallest visual that makes it obvious: 3–8 line file tree, call sketch, or component tree — skip diagram entirely for a 1-line fix>

## Proof it works
- **Before:** <failing test output / what was broken / screenshot path if UI>
- **After:** <passing test run summary + exact command run, or screenshots of working UI>

## Risk check
- **Easy to undo?** <"Yes — two-way door" (revert one PR to undo cleanly) or "No — one-way door" (e.g. database column dropped / data format changed). Explain why in 1 line.>
- **What could break if wrong:** <small | medium | large — and which feature or screen>
- **Not included:** <anything deliberately left out, if any>
```

Keep before/after proof real — paste actual command results you ran, never invent passing output or screenshots.

## 5. Auto-evolve and sharpen (lightweight)
Invoke **`evolving`** in `auto` mode (triages recurring hook-captured failures/corrections into guards/tests/learned skills — silent when ledger clean; global promotions still get 1 UI card) and **`sharpening`** on this session's judgment lessons. Both write safely and never rewrite outside their managed blocks.
Then close in spotlight style: PR URL (or branch name), 2–3 proof lines, and `Next:` one clear action (`Merge the PR after CI turns green` or `Try: npm run dev`).
