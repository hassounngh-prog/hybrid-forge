# Clean root layouts and `.gitignore` recipes (reference for tidying)

Only apply the section matching the project's detected stack. If a project already has a healthy, conventional layout, **keep its convention** — never force one layout onto an unrelated framework (e.g. Next.js App Router legitimately uses `app/` or `src/app/` at root; don't move it to `src/pages`).

## Universal root contract (all stacks)

Allowed at root without flagging:
- Manifests & lockfiles: `package.json`, lockfiles (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, `bun.lockb`, `uv.lock`, `poetry.lock`, `Cargo.lock`), `pyproject.toml`, `requirements.txt`, `Cargo.toml`, `go.mod`, `go.sum`, `composer.json`, etc.
- Standard config files for the stack: `tsconfig*.json`, `jsconfig.json`, `vite.config.*`, `next.config.*`, `vitest.config.*`, `playwright.config.*`, `eslint.config.*`, `.eslintrc*`, `.prettierrc*`, `tailwind.config.*`, `postcss.config.*`, `pytest.ini`, `ruff.toml`, `pyrightconfig.json`, `biome.json`, `.editorconfig`, `.nvmrc`, `.node-version`, `.python-version`, `.tool-versions`, `Dockerfile`, `docker-compose*.yml`, `compose*.yml`, `Makefile`, `Taskfile.yml`, `.npmrc`, `.nvmrc`.
- Standard docs/meta: `README.md`, `LICENSE`, `LICENSE.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.env.example`, `.env.sample`, `.gitignore`, `.gitattributes`, `.dockerignore`, `.editorconfig`.
- Dotfiles/dot-directories for tooling: `.git/`, `.github/`, `.gitlab/`, `.vscode/`, `.idea/` (usually gitignored), `.claude/`, `.cursor/`, `.opencode/`, `.agents/`, `.husky/`, `.storybook/`, `.forge/` (our hidden workflow folder).
- Standard source/content/asset folders: `src/`, `app/`, `pages/`, `lib/` (if chosen by project), `server/`, `client/`, `api/`, `public/`, `static/`, `assets/`, `docs/`, `scripts/`, `tests/` (or `test/`, `spec/`, `__tests__/`), `prisma/`, `supabase/`, `migrations/`, `drizzle/`, `db/`, `content/`, `types/`, `components/`, `packages/` (monorepo), `examples/`, `docker/`, `.devcontainer/`.
- Build/cache folders ON DISK are fine as long as gitignored (never move `node_modules` or `.next`!).

## Per-stack clean layouts

### TypeScript / JavaScript (Vite, Next.js, Node)
```
my-app/
├── package.json
├── tsconfig.json
├── .gitignore
├── .env.example
├── README.md
├── AGENTS.md (or CLAUDE.md — only if used)
├── public/              # static assets served as-is
├── scripts/             # repo maintenance scripts (seed, codegen, release)
├── docs/                # human-facing project docs (architecture, setup)
├── src/                 # application code (or framework's own app/ layout)
│   ├── features/        # or feature folders: invoices/, clients/ (group by job)
│   └── ...
└── .forge/              # workflow state (plans/, gitignored tmp/)
```
`.gitignore` minimum:
```
node_modules/
dist/
build/
.next/
out/
coverage/
.forge/tmp/
.env
.env.*
!.env.example
.DS_Store
*.log
```

### Python (FastAPI, scripts, AI apps)
```
my-py-project/
├── pyproject.toml       # or requirements.txt (+ setup.py if legacy)
├── .python-version
├── .gitignore
├── .env.example
├── README.md
├── src/<package_name>/  # or flat package folder matching project convention
├── tests/               # pytest files named test_*.py
├── scripts/             # runnable helpers
└── .forge/
```
`.gitignore` minimum:
```
__pycache__/
*.py[cod]
.venv/
venv/
.pytest_cache/
.ruff_cache/
.mypy_cache/
dist/
build/
*.egg-info/
.forge/tmp/
.env
.env.*
!.env.example
.DS_Store
```

## Folder smell rules (advisory — follow project conventions first)
- Avoid creating a vague junk drawer (`utils/misc/`, `common/helpers/` with unrelated files). Group modules by the job they do (`billing/`, `auth/`), with small shared helpers in one agreed place (`lib/` OR `utils/` — pick whichever the project already uses).
- Never have both `helpers/` and `utils/` at root or `src/` — merge into the established one only when human confirms or within touched code.
- Tests follow ONE convention: colocated (`src/foo.test.ts`) OR `tests/` — never mix randomly in the same project.
