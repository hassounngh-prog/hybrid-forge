# AGENTS.md — maintaining hybrid-forge itself

These rules apply when you (an AI agent) are working inside THIS repository to edit or extend hybrid-forge. (Installed user projects get `rules/spotlight.md` instead.)

## Repo map
- `cli/` — zero-dependency Node installer (`bin.mjs` entry + prompts, `agents.mjs` target map, `installer.mjs` pure install/uninstall/status logic).
- `rules/spotlight.md` — the always-on block injected into users' persistent rules files. Keep it compact; it loads on every turn of every project.
- `skills/<name>/SKILL.md` — the 9 skills. `skills/tidying/scripts/root-sweep.mjs` and `skills/tidying/references/layouts.md` are bundled resources loaded on demand.
- `test/` — `node:test` suites. No external test framework.

## Hard invariants (checked by tests)
1. `package.json` has no `dependencies`; keep runtime zero-dependency and Node `>=18.18`.
2. Skill folder name must equal frontmatter `name:` (`braining` → `skills/braining/SKILL.md` has `name: braining`).
3. Only `skills/spotlight/SKILL.md` has `disable-model-invocation: true`. All pipeline skills must be model-invocable so `braining`/`weeding` can call them automatically.
4. Never commit a root markdown report/summary. Repo root should stay clean: manifests/meta docs, `README.md`, `LICENSE`, `THIRD_PARTY_NOTICES.md`, `AGENTS.md`.
5. Bundled scripts inside `skills/` must never delete pre-existing user files on their own — `root-sweep.mjs` is strictly read-only.

## Workflow for changes
- Before committing, run `npm test` and fix failures.
- Changing agent folders or marker formats? Update tests in `test/cli.test.mjs` and the Supported agents table in `README.md`.
- Borrowing new material from an external skill repo? Verify its license and add the full notice + attribution to `THIRD_PARTY_NOTICES.md`.
- Never touch `.codebuddy` directories.

## Publishing & releases

See `docs/PUBLISHING.md` for the full runbook. Releases use tags (`npm version patch|minor|major` + `git push --follow-tags`) and npm Trusted Publishing (OIDC) via `.github/workflows/release.yml`. Run `scripts/verify-release.mjs` to check tag matches version.
