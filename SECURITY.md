# Security Policy

## Supported versions

We release security fixes on the latest published version on npm / `main`.

| Version | Supported |
|---|---|
| Latest `0.1.x` release | Yes |
| Older commits or modified local copies | Best-effort only |

## Reporting a vulnerability (private — do NOT open a public issue)

If you found a security hole (for example: the installer overwriting files it shouldn't, hooks bypassed, secret files exposed, or unsafe command execution), please report it **privately** through GitHub's Private Vulnerability Reporting:

**https://github.com/hassounngh-prog/hybrid-forge/security/advisories/new**

Include:
1. What you expected vs what happened.
2. Exact commands or hook input JSON to reproduce it.
3. Your OS, Node version, and which agent (Claude Code, Codex, etc.) you installed for.

We aim to acknowledge reports within **7 days**. Please give us a reasonable window to ship a fix before sharing details publicly.

## Security model & honest limits (please read)

`hybrid-forge` installs **skills, rules, and optional hooks** that AI coding agents read and execute:

- **What our safety hooks help prevent:** `safety-shield.mjs` (when hooks are enabled) blocks common destructive git/DB commands, printing or reading `.env` into chat context, and direct agent edits to hook scripts or `settings.json`. `evolve-ledger.mjs` redacts secret-like tokens before writing its local ledger. `setup-wizard.mjs` writes secrets locally with masked input instead of chat. Our installer backs up colliding skill folders and only edits marked rule blocks on uninstall.
- **What is NOT a sandbox:** prompt rules and regex hooks are **defense-in-depth guardrails, not a security boundary**. A determined process or model with full Bash access outside a sandbox can still cause harm. For untrusted repositories or high-risk autonomous runs, run your agent inside a container, VM, or restricted OS account and use your agent's native sandbox/permission prompts.
- **Secrets & network:** `oss-research.mjs` makes read-only HTTPS calls to `api.github.com` and `raw.githubusercontent.com` and writes downloaded reference text into gitignored `.forge/tmp/`. Downloaded third-party code is **for reading and learning only — never execute install/build scripts from repositories inspected by the OSS scan**. Never commit `.env` (our root scanner flags tracked or unignored `.env` files).
