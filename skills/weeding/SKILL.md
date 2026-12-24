---
name: weeding
description: "Review the diff against plan and safety with independent reviewers, run tidying and tests before done. Use on "review this" or after builds."
disable-model-invocation: false
argument-hint: "[diff or folder, defaults to current changes]"
license: MIT
---

# Weeding — independent review, safety gate, and clean root before "done"

Pull weeds before calling work done: review against the plan's user stories with **fresh-context reviewers** (never grade your own homework alone), pass the security gate, run tidying, and prove checks green.

## 1. Scope & position
- Update `.forge/now.md`: `Status: weeding`, `Next step: independent review + verify-boot`.
- Diff scope = changes since feature start (branch merge-base or first slice commit, plus uncommitted changes), or user-named path/commit.
- Read `.forge/plans/<slug>.md` sections `## Goal`, `## Acceptance` (user stories), `## Locked decisions`, `## Out of scope` — review against agreed scope, not personal taste.

## 2. Root sweep (automatic, changed-only)
Invoke `tidying` in `changed-only` auto mode (Skill tool, or Read `../tidying/SKILL.md`): runs `../tidying/scripts/root-sweep.mjs`, removes root scratch, checks `.gitignore` covers `.forge/` and `.env*`.

## 3. Independent review (fresh context, 2 lenses)
Spawn **two fresh-context read-only reviewer subagents** in parallel (host without subagent tool: run the two checklists yourself after re-reading the raw `git diff`, noting fallback in 1 line). Never paste builder's reasoning into reviewers — give only **diff file/range + plan path + rules below** so they judge code, not excuses:
- **Reviewer 1 — Spec & Acceptance:** does code deliver every `## Acceptance` user story and `## Locked decisions`? Flag unbuilt/mocked-up UI, dead buttons/routes, missing states, or unrequested extras ("spec creep").
- **Reviewer 2 — Bugs, Security & Lean:** find real bugs, security holes, data-loss risks, dead code, shallow wrappers, duplicate helpers, and reinvented platform features.

Reviewer output contract (both): `severity (blocker|major|minor) | file:line | concrete failure scenario ("input X causes Y") | smallest fix`. **No vague style advice, no "consider adding", max 5 nits per reviewer.** Deduplicate overlapping findings into one list.

## 4. Security & data-safety gate (check every diff touching these areas)
1. **Row-level security (RLS) / DB permissions:** for Supabase/Firebase/direct client DB access, every user-facing table has RLS enabled with owner-scoped policies. Never trust unauthenticated queries on user tables.
2. **Secret isolation:** `service_role` / private server keys never appear in client code, `NEXT_PUBLIC_*`/`VITE_*` env vars, or bundled imports. `.env` is gitignored and untracked; `.env.example` updated with new var names (never values).
3. **Auth at handler level:** protected route handlers, server actions, and API endpoints verify session/permissions **inside the handler itself** — never relying on middleware alone.
4. **Injection & CORS:** user input parameterized (no string-concatenated SQL), validated at boundaries, `dangerouslySetInnerHTML` sanitized, CORS not `*` with credentials.
5. **Destructive migrations:** schema changes destructive to existing data need explicit human confirmation (safety shield also blocks `migrate reset`/`DROP DATABASE`/`TRUNCATE`).

## 5. Fix loop with a HARD CAP — max 2 passes
- **Auto-fix now (no questions):** confirmed blockers/majors and bloat introduced by this session (dead imports, off-plan extras, missing error handling you omitted). Keep fixes minimal; re-run failed checks after each fix.
- **Ask via ONE UI card (`AskUserQuestion`):** pre-existing issues or changes altering product behavior — Recommended option first (`Fix now (Recommended)` vs `Leave for later`), plus `Explain it simply` where technical.
- **Hard ceiling:** at most **2 fix-and-recheck passes**. After pass 2 still red (or reviewer still finds a blocker), **STOP editing**, report exact failing output and remaining file:line items plainly with 1 recommended next step. Never loop indefinitely.

## 6. Deterministic checks (`verify-boot.mjs`)
Run `node ../weeding/scripts/verify-boot.mjs --root <project-root>` (resolves to `skills/weeding/scripts/verify-boot.mjs` from this skill folder). Add `--boot` for web apps with a start script (or `--boot --cmd "npm run dev" --port 4319`) so a real server boot and HTTP probe is verified, not just unit tests. Non-Node stacks: run stack-native test/typecheck/build commands.

## 7. Auto-evolution check + close (silent when clean)
Run `node ../evolving/scripts/evolve-ledger.mjs review --root <project-root>`. If recurring items print, follow `evolving` Mode `auto` (project-local auto-promote; global stays pending — 1-line mention). If it prints `No recurring lessons to promote yet.`, say nothing about it.

Update `.forge/now.md`: `Status: idle` (or `shipping` if user asks to ship), `Last done: weeding passed — <X> tests green` (or `blocked on <item>`), `Next step: <one human action>`, and clear `In progress: none`.

Reply in spotlight style (concise, no preamble):
1. **Result** (1 line: clean & verified, or what still blocks).
2. **Weeds pulled / security checks** (max 5 bullets).
3. **Checks run** (exact commands + pass/fail counts; list anything `Not checked:` honestly).
4. `Next:` one tiny action for the human (e.g. try one flow, or type `/githubbing`).
