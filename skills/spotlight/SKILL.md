---
name: spotlight
description: >
  Controls the always-on Spotlight output and clean-root brain for the current session
  (or reports its status). Usually installed directly into your agent's global rules so
  it is already on. Use when the user types /spotlight, /spotlight off, or says "normal
  mode", "spotlight on", "be concise and clear".
disable-model-invocation: true
argument-hint: "[on|off|status]"
license: MIT
---

# Spotlight — toggle the session brain

Spotlight rules are normally **always on** because they live in your agent's persistent rules file (`CLAUDE.md` / `AGENTS.md` / Cursor rule) via `<!-- hybrid-forge:spotlight:start -->` markers.

This skill is the manual switch inside a running chat. Parse the argument (`$ARGUMENTS` or user's words):

## `on` (or invoked with no argument)
Re-assert Spotlight rules for the rest of this session, confirming in one line: `Spotlight on: plain English, action first, clean root.`
Apply:
- Action or answer in the first line; no openers/closers like "Sure!" or "Hope this helps".
- Plain English — explain any technical term in a few everyday words, tiny concrete examples for non-senior builders.
- Max 5 visible bullets per group, numbered bounded steps, restate `Step X of Y` and what now works.
- One concrete next action at the end, or stop cleanly when done.
- Clean root law: root is a lobby, plans in `.forge/`, no `backup`/`v2` files, no stray root `.md` summaries, `.gitignore` covers secrets and `.forge/tmp/`.
- Build autonomy: never re-ask locked plan decisions, never pause for routine check-ins (only human-only actions, dangerous irreversible actions, or critical missing forks).

## `off` ("normal mode", "stop spotlight")
Turn off the Spotlight *output-shape* rules for the rest of this session so the agent writes in its default voice. Confirm in one line: `Spotlight off for output style (safety and clean-file-hygiene rules stay on).`
**Important:** keep safety rules, clean root law, and build-autonomy rules active even when output mode is off — verbose explanations are fine, messy root folders and mid-build nagging are not.

## `status`
Report in 3 bullets or fewer: whether Spotlight output mode is on in this session, where the persistent rules file lives (if you know), and one example first line in Spotlight style.
