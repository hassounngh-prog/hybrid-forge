# Contributing to hybrid-forge

Thanks for wanting to improve the forge! This repo has **zero runtime npm dependencies** — tests and scripts run on plain Node.js.

## Quick setup (5 minutes)

1. Fork the repo on GitHub and clone your fork:
   ```bash
   git clone https://github.com/<your-fork>/hybrid-forge.git
   cd hybrid-forge
   ```
2. Install Node **20 or newer** (`node -v`).
3. Run the full check (tests + deterministic sync checker + root sweep):
   ```bash
   npm ci
   npm run check
   ```

## Repo layout

| Folder | What lives there | Rule of thumb |
|---|---|---|
| `cli/` | npm installer (`bin.mjs`, `installer.mjs`, `agents.mjs`, `hooks.mjs`) | Never overwrite user's files outside managed markers; never add runtime npm dependencies without maintainer approval |
| `skills/<name>/` | `SKILL.md` + bundled `scripts/` and `references/` | Folder name == `name:` frontmatter; ≤220 lines per `SKILL.md`; load long details from `references/` on demand |
| `rules/spotlight.md` | Always-on global rules block | Keep ≤4,500 chars — every byte here is paid on every turn |
| `docs/` | Human guides (user guide, publishing guide) | Plain English, no jargon without explanation |
| `test/` | Node built-in test runner (`node --test`) | Every behavior change gets a test in a clean temp dir — never touch real `~/.claude` in tests |

## Rules that keep `hybrid-forge` coherent

1. **User-invoked vs model-invoked split (`disable-model-invocation`):**
   - If **another skill calls yours via the `Skill` tool**, it must have `disable-model-invocation: false` (model-invocable), or your caller breaks.
   - Only **pure user entry doors** get `disable-model-invocation: true`, and they must also ship `agents/openai.yaml` with `policy.allow_implicit_invocation: false` for Codex. Keep user-door descriptions ≤90 chars and engine descriptions ≤200 chars.
2. **Scripts must be zero-dependency Node `.mjs`**, executable (`chmod +x`), cross-platform (Windows/macOS/Linux — no bash/jq assumptions), and must never require a secret to be pasted into chat.
3. **Memory & privacy:** `.forge/` is gitignored by default. Never write secrets or env values into `.forge/` or `CLAUDE.md`.
4. **Attribution & licensing (important):** this project remixes **ideas and patterns** from open-source skills into **original text and code**.
   - Do **not** paste another repo's `SKILL.md` or source files verbatim into our repo — rewrite in plain hybrid-forge style.
   - Record inspirations in `THIRD_PARTY_NOTICES.md` with their upstream URL and **full MIT copyright + permission text** (MIT requires keeping copyright and license notices).
   - If a repo has **no license**, you may study general concepts only — **never** copy its code, regex lists, scripts, or prose. Prefer MIT/Apache-2.0 sources.
5. **Run checks before pushing:**
   ```bash
   npm run check
   node skills/tidying/scripts/root-sweep.mjs --pretty
   npm pack --dry-run
   ```
   `npm pack --dry-run` must ship only `cli/`, `skills/`, `rules/`, and top-level legal/readme files — not `test/` or `docs/`.

## Pull request flow

1. Create a branch (`git checkout -b feat/my-improvement`).
2. Commit with clear messages.
3. Open a PR against `main` — the PR template and `ci.yml` workflow run automatically. Be ready to explain *what user problem* your change solves.
