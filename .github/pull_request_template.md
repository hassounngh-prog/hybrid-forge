## What does this PR change (in plain English)?

<!-- One or two sentences: what user problem does this solve? -->

## Checklist

- [ ] `npm run check` passes locally (tests + `check-sync` + root-sweep).
- [ ] Added or updated tests in `test/` for behavior changes.
- [ ] If I added/changed a skill:
  - `disable-model-invocation: false` if other skills call it via `Skill` tool; `true` + `agents/openai.yaml` only for pure user doors.
  - `README.md` skill table, `rules/spotlight.md` routing, and `docs/guide.md` are updated.
  - Scripts are zero-dependency Node `.mjs` and executable (`chmod +x`).
- [ ] If inspired by an external repo: I wrote original prose/code (no verbatim skill/source files) and added its license/copyright notice to `THIRD_PARTY_NOTICES.md`.
- [ ] No secrets, `.env` files, or `.forge/` local memory files are staged.
