# Changelog

All notable changes to `hybrid-forge` are documented here.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html):
- **Patch** (`0.1.0` → `0.1.1`): bug fixes only, nothing changes in how you call it.
- **Minor** (`0.1.0` → `0.2.0`): new skills or features, backward-compatible.
- **Major** (`0.1.0` → `1.0.0`): breaking changes that need you to reconfigure or learn a new flow.

## [Unreleased]

- Nothing yet.

## [0.1.0] - 2026-12-25

### Added
- Zero-dependency npm CLI (`hybrid-forge`) with interactive agent/scope/rule/hook picker, flags, `status`, clean `uninstall`, and collision backups.
- 12 original remixed skills: `braining` (Normal UI-picker grill + Miracle Map mode + parallel Open-Source Hybrid Scan), `slicing`, `slices-forging`, `swarming` (`lite`/`medium`/`full` named agents), `hunting`, `weeding`, `sharpening`, `githubbing`, `tidying`, `spotlight`, `evolving` (zero-token capture hooks, guards, benchmark lab), and `extending` (with `check-sync.mjs`).
- Token-saving `.forge/` memory (`now.md`, `project.md`, `decisions.md`) gitignored by default for privacy, plus `slice-brief.mjs`.
- Built-in `safety-shield.mjs` PreToolUse guard, `setup-wizard.mjs` masked secret setup, and `verify-boot.mjs` verification.
- Dual invocation policy: user-invoked doors (`disable-model-invocation: true` + Codex `agents/openai.yaml`) and model-invoked pipeline engines.
