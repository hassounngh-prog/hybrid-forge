# Publishing `hybrid-forge` on GitHub and npm — Complete Step-by-Step Guide

This guide walks you through everything from a local folder to a public GitHub repo and an npm package anyone can install with **`npx hybrid-forge`**.

- **Cost:** $0. Public GitHub repositories, GitHub Actions minutes for public repos, and public npm packages are free.
- **Time:** about 20–30 minutes the first time. After setup, releasing an update takes 4 commands.
- **No senior skills required:** copy-paste the commands. Replace anything in `<angle brackets>` with your own value (or run Step 1 which replaces all placeholders automatically).

---

## 0. What you will end up with (two connected homes)

| Place | What lives there | What users run |
|---|---|---|
| **GitHub** (`https://github.com/<your-username>/hybrid-forge`) | Source code, README, issues, pull requests, CI checks, release notes | `npx github:<your-username>/hybrid-forge` |
| **npm** (`https://www.npmjs.com/package/hybrid-forge`) | The published installer package | `npx hybrid-forge` |

You can publish GitHub **first** and test your workflow immediately — npm publish can come minutes later.

---

## 1. Before you start (5-minute checklist)

Make sure these exist on your computer:

1. **Node.js 20 or newer** — run `node -v`. If it says `v18` or lower, install Node 22 LTS from <https://nodejs.org>.
2. **Git** — run `git --version`.
3. **A GitHub account** with **2FA (two-factor authentication)** turned on (GitHub requires 2FA for most accounts). Your username must match `^[A-Za-z0-9-]+$` (letters, numbers, hyphens).
4. **An npm account** on <https://www.npmjs.com/signup> with **2FA turned on** (npm requires 2FA for publishing packages).
5. **Optional but recommended: GitHub CLI (`gh`)** — makes pushing and logging in much easier without tokens. Download at <https://cli.github.com>. Check with `gh --version`.

---

## 2. Step 1 — Fill in your name and GitHub username everywhere (1 command)

Our repo ships with placeholders (`hassounngh-prog`) in `package.json`, `README.md` badges/links, `SECURITY.md`, issue templates, and Code of Conduct.

Run **one command** from inside the `hybrid-forge` folder to fill them all cleanly:

```bash
node scripts/configure-publisher.mjs --github hassounngh-prog --name "Your Name"
```

Replace `hassounngh-prog` with your real GitHub username. Optional extras:
- Add `--email you@example.com` to put an email in `package.json` author and Code of Conduct contact. *(Heads up: `package.json` author email is visible publicly on npm. Omit `--email` to just use your GitHub profile link.)*

What it updates automatically:
- `package.json` → `author`, `repository`, `bugs`, `homepage` (npm provenance checks this matches your GitHub repo!)
- `LICENSE` → `Copyright (c) 2026 <Your Name>`
- `README.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `.github/ISSUE_TEMPLATE/config.yml`, and this guide → all `hassounngh-prog` links replaced.

---

## 3. Step 2 — Run local checks (never publish red code)

Run:

```bash
npm ci
npm run check
npm pack --dry-run
```

What should happen:
- `npm run check` runs all unit tests, `check-sync.mjs` (skill/README/routing/license budgets), and our root hygiene sweep. Everything prints **pass / OK**.
- `npm pack --dry-run` shows what gets uploaded to npm. It should include **only** `cli/`, `skills/`, `rules/`, `README.md`, `LICENSE`, `package.json`, and `THIRD_PARTY_NOTICES.md` (roughly 50–80 KB, zero dependencies). It must **not** list `test/`, `docs/`, or `.github/`.
- Confirm secrets are ignored: run `git status --short` — you must **not** see `.env` or `.forge/` listed (both are gitignored).

If `git` complains later *"Please tell me who you are"*, tell git your name once:
```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

---

## 4. Step 3 — Commit your prepared files and set branch `main`

This local repo already has development checkpoints committed. Add the new publisher/CI/community files on top (or start fresh with one clean commit — both are fine):

```bash
git add -A
git commit -m "Prepare professional open-source release setup"
git branch -M main
```

*(Optional fresh single-commit history: if you want your public repo to start with ONE clean commit instead of our local checkpoints, run `git checkout --orphan clean-start && git add -A && git commit -m "Initial release of hybrid-forge" && git branch -M main`. Never run this after other people have cloned your repo.)*

---

## 5. Step 4 — Create the GitHub repository and push

**Golden rule:** on GitHub, create an **empty** repository — **do NOT** tick *"Add a README"*, *"Add .gitignore"*, or *"Choose a license"*. Ticking them creates a separate first commit on GitHub that conflicts with your local history (fix for that mistake is in the Troubleshooting table).

### Option A — Using GitHub CLI (`gh`, easiest)

```bash
gh auth login
```
When `gh auth login` asks questions, pick: **GitHub.com** → **HTTPS** → **Yes (authenticate Git with your GitHub credentials)** → **Login with a web browser**. It shows a short code (like `ABCD-1234`); copy it, press Enter, paste the code in the browser page that opens, and approve.

Then create and push in one command:
```bash
gh repo create hybrid-forge --public --source=. --remote=origin --push
```
Replace `hybrid-forge` in that command with a different repo name only if you also change it in URLs (keeping `hybrid-forge` is recommended to match npm).

### Option B — Browser only (no `gh` needed)

1. Go to <https://github.com/new>.
2. **Repository name:** `hybrid-forge`. **Visibility:** Public. **Leave README / .gitignore / License unchecked.** Click **Create repository**.
3. Back in your terminal, run (replace `hassounngh-prog` — or skip if Step 1 already replaced it in docs):
   ```bash
   git remote add origin https://github.com/hassounngh-prog/hybrid-forge.git
   git push -u origin main
   ```
4. **Password prompt?** GitHub **no longer accepts your account password**. Use one of these:
   - A browser popup from Git Credential Manager (just log in in the browser), **or**
   - A **Personal Access Token (classic)** with the **`repo`** scope from <https://github.com/settings/tokens> — paste the token into the password field (nothing shows on screen while pasting — that's normal, press Enter).

---

## 6. Step 5 — Make your GitHub repo look professional (web settings)

On your GitHub repo page:

1. **About description & topics (top-right gear icon ⚙️ on the repo page):**
   - **Description:** `One-command installer for an opinionated AI coding workflow — 12 original skills (context braining, minimal tested builds, clean roots, self-improvement) for Claude Code, Codex, Cursor, and more.`
   - **Topics (tags):** add `agent-skills`, `claude-code`, `codex`, `cursor`, `opencode`, `ai-agents`, `llm`, `developer-tools`, `workflow`, `adhd`.
2. **Issues enabled:** Settings → General → Features → make sure **Issues** is checked.
3. **Private security reporting (so the link in `SECURITY.md` works):** Settings → **Code security and analysis** → turn on **Private vulnerability reporting**. Also leave **Dependabot alerts** on.
4. **Actions permissions for automatic releases:**
   - Go to **Settings → Actions → General**.
   - Under **Workflow permissions**, choose **Read and write permissions** and click **Save** (our release workflow creates GitHub Release notes; read-only default tokens would fail that step).
   - Under **Actions permissions**, ensure Actions are allowed to run.
5. **Check CI is green:** click the **Actions** tab. Your push to `main` should have triggered **CI** (runs tests on Node 20 and Node 22). Wait ~1 minute — green checkmark = good. If it fails, click the run to read the red step.

---

## 7. Step 6 — Test installing from GitHub (works BEFORE npm publish)

Open a **new empty folder** (NOT inside your repo) so you test like a real user:

```bash
mkdir -p ~/hf-test && cd ~/hf-test
npx --allow-git=all github:hassounngh-prog/hybrid-forge --project --agents claude-code --yes
npx --allow-git=all github:hassounngh-prog/hybrid-forge status --project
```

Check that `.claude/skills/` has 12 skill folders and `.claude/CLAUDE.md` has the Spotlight block. Test clean removal:
```bash
npx --allow-git=all github:hassounngh-prog/hybrid-forge uninstall --project --all
```
Remove the test folder when happy. **Tip on caching:** `npx github:...` sometimes reuses a cached older commit — append `#main` (`npx --allow-git=all github:hassounngh-prog/hybrid-forge#main`) or use `npx --yes` after pushing new commits to GitHub.

---

## 8. Step 7 — Publish to npm (so `npx hybrid-forge` works anywhere)

### 8.1 Check the name is still available

```bash
npm view hybrid-forge
```
- If it prints `npm ERR! code E404` → **the name is free!**
- If it prints package info → someone already owns `hybrid-forge` on npm. Either pick a new unclaimed name and update `"name"` in `package.json` + `"bin"` in `package.json`, or publish under your own scope `"name": "@hassounngh-prog/hybrid-forge"` (users then run `npx @hassounngh-prog/hybrid-forge`). Update `CHANGELOG.md` / README if you change it.

### 8.2 Log in to npm and do the FIRST publish manually

Trusted Publishing (automatic CI publishing without tokens) can only be configured on a package **that already exists on npm** — so publish `v0.1.0` by hand once:

```bash
npm login
npm whoami
npm publish
```
- `npm login` opens a browser page to confirm your login.
- `npm publish` runs `prepublishOnly` (`npm run check`) first automatically. If it asks for an **OTP**, type the 6-digit code from your authenticator app (or run `npm publish --otp=123456` replacing with your code).
- `publishConfig.access` is already `"public"`, so `hybrid-forge` publishes publicly for free.

Verify after ~30 seconds:
```bash
npm view hybrid-forge version
# In a fresh empty test folder:
npx hybrid-forge --project --agents claude-code --yes
```
Go to `https://www.npmjs.com/package/hybrid-forge` — your package should be live!

### 8.3 Set up automatic token-free publishing (npm Trusted Publishing with OIDC)

Once the package exists on npm, connect it to our GitHub workflow so **future releases never need a password or API token**:

1. Open **<https://www.npmjs.com/package/hybrid-forge/access>** (or package page → **Settings** tab → **Trusted Publisher** section).
2. Click **Add Trusted Publisher** / **GitHub Actions** and fill:
   - **Organization or user:** your GitHub username (e.g. `yourname` — no `@`).
   - **Repository:** `hybrid-forge`
   - **Workflow filename:** `release.yml` *(only the filename, not the path — must match `.github/workflows/release.yml`)*
   - **Environment name:** leave **empty** (our workflow uses no GitHub environment).
   - **Allowed actions:** allow **`npm publish`** (direct publish — not only staged publish).
3. Click **Save**.

Why this is great: npm and GitHub exchange a one-time cryptographic proof during the workflow run. There is **no `NPM_TOKEN` secret to expire or leak**, and published packages get npm's **provenance badge** showing which exact commit built them.

*(Optional alternative if you ever can't use OIDC: create a **Granular Access Token** on npmjs.com with publish permission for `hybrid-forge` and "Bypass 2FA" enabled, save it in GitHub repo **Settings → Secrets and variables → Actions** as `NPM_TOKEN`, and add `NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}` to the publish step env in `release.yml`. Classic tokens are heavily restricted/deprecated — use Trusted Publishing instead.)*

---

## 9. Step 8 — Releasing every future update (the 4-command loop)

After setup above, never run `npm publish` from your laptop again. Do this instead:

1. **Write the changes** and add a short human summary in `CHANGELOG.md` under `## [Unreleased]`. Run `npm run check` to confirm green.
2. **Bump version** with one command — `npm version` updates both `package.json` and `package-lock.json`, commits the bump, and creates a matching git tag `vX.Y.Z` automatically:
   - Bug fix only: `npm version patch` (`0.1.0` → `0.1.1`)
   - New skill/feature: `npm version minor` (`0.1.0` → `0.2.0`)
   - Breaking change: `npm version major` (`0.1.0` → `1.0.0`)
   - *(Move your `Unreleased` notes into a dated `## [0.1.1]` section in `CHANGELOG.md` right before running `npm version`.)*
3. **Push commit + tag together:**
   ```bash
   git push origin main --follow-tags
   ```
4. **Watch it publish:** on GitHub open **Actions → Release**. It verifies the tag matches `package.json` version (`scripts/verify-release.mjs`), runs all checks, publishes to npm with provenance, and creates a GitHub Release page automatically.

---

## 10. Troubleshooting (when things go sideways — plain English fixes)

| Error you see | What it means | How to fix |
|---|---|---|
| `error: src refspec main does not match any` | You have no commits or your branch is still called `master` | `git add -A && git commit -m "Initial release"` then `git branch -M main` |
| `! [rejected] main -> main (non-fast-forward)` or `fetch first` | You ticked "Add a README" on GitHub so GitHub has a commit you don't have | On a brand-new repo only, either merge safely: `git pull origin main --rebase --allow-unrelated-histories` then `git push -u origin main`, OR overwrite that placeholder commit: `git push -u origin main --force` |
| `remote: Invalid username or token. Password authentication is not supported` | GitHub rejected account password or expired token | Run `gh auth login` (browser login), or paste a fresh `repo`-scope Personal Access Token instead of password |
| `npm ERR! code E401` / `You must be logged in` | npm login expired | Run `npm login` again and retry `npm publish` |
| `npm ERR! code E403 ... two-factor authentication` | 2FA required for manual publish | Run `npm publish --otp=123456` (your current 6-digit code) — or use tag-based OIDC releases (Step 8) which don't need OTP |
| `npm ERR! 403 Forbidden ... package name` | Package name taken or npm blocked similarity | Check `npm view <name>`; switch to scoped `@your-username/hybrid-forge` |
| Release workflow fails on `verify-release.mjs` | Git tag version ≠ `package.json` version (e.g. edited version by hand) | Delete remote tag (`git push origin :refs/tags/v0.1.0`), run `npm version <patch>` properly so tag and version sync, push `--follow-tags` |
| Release workflow fails on `npm publish` OIDC | Trusted Publisher fields don't match | On npmjs.com Trusted Publisher settings check: exact GitHub username case, repo name, workflow filename **`release.yml`**, and Node/npm versions (workflow already runs `npm install -g npm@latest`) |
| Release workflow fails creating GitHub Release | Default Actions token is read-only | Repo **Settings → Actions → General → Workflow permissions → Read and write permissions** → Save |
| `npm error code EALLOWGIT: Fetching packages of type "git" have been disabled` | npm 12 disables git-source installs by default | Add `--allow-git=all` to `npx` for GitHub URLs (npm registry `npx hybrid-forge` never needs this) |
| `npx` runs an old version of your package | npx local cache | Run `npx hybrid-forge@latest` (or `npx --allow-git=all github:hassounngh-prog/hybrid-forge#main`) |

---

## Pre-publish final checklist (copy-paste friendly)

- [ ] Ran `node scripts/configure-publisher.mjs --github ...` (no `hassounngh-prog` left in `package.json`, `README.md`, `SECURITY.md`).
- [ ] `npm run check` passes locally and CI badge is green on GitHub.
- [ ] `LICENSE` copyright line has your name/handle; `THIRD_PARTY_NOTICES.md` included in npm tarball.
- [ ] No `https://github.com/hassounngh-prog` placeholder left in `CODE_OF_CONDUCT.md` (replaced by configure-publisher).
- [ ] GitHub repo created **without** auto-generated README; **Issues** and **Private vulnerability reporting** enabled; Actions token has **Read and write permissions**.
- [ ] Tested `npx` install and `uninstall` from a separate empty folder.
- [ ] Published `v0.1.0` once manually → configured npm Trusted Publisher (`release.yml`) → verified next release via tag push.
