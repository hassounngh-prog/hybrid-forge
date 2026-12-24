#!/usr/bin/env node
/**
 * root-sweep.mjs — read-only root hygiene scanner for hybrid-forge's tidying skill.
 * Never moves, edits, or deletes any file. Prints a JSON report of issues.
 *
 * Usage: node root-sweep.mjs [--cwd <project-root>] [--pretty] [--strict]
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ALLOWED_ROOT_DOCS = new Set([
  'readme.md',
  'license.md',
  'changelog.md',
  'contributing.md',
  'security.md',
  'code_of_conduct.md',
  'agents.md',
  'claude.md',
  'claude.local.md',
  'gemini.md',
  'third_party_notices.md',
  'notice.md',
  'notice',
]);

const ALLOWED_ROOT_NAMES = new Set([
  'index.html', 'favicon.ico', 'manifest.json', 'robots.txt', 'sitemap.xml',
  'public', 'static', 'assets', 'src', 'app', 'pages', 'components', 'lib', 'server',
  'client', 'api', 'functions', 'tests', 'test', '__tests__', 'spec', 'scripts', 'docs',
  'packages', 'apps', 'examples', 'migrations', 'prisma', 'drizzle', 'supabase', 'db',
  'types', 'docker', 'e2e', 'playwright', 'locales', 'i18n', 'content', 'data', 'emails',
  'styles', 'config', 'auth', 'bin', 'cmd', 'internal', 'pkg', 'resources', 'templates',
]);

const ALLOWED_ROOT_EXACT = new Set([
  'next-env.d.ts', 'env.d.ts', 'vite-env.d.ts', 'middleware.ts', 'middleware.js',
  'instrumentation.ts', 'instrumentation.js', 'instrumentation-client.ts', 'proxy.ts',
  'vercel.json', 'components.json', 'netlify.toml', 'wrangler.toml', 'fly.toml',
  'railway.json', 'railway.toml', 'render.yaml', 'app.yaml', 'app.json', 'firebase.json',
  'firestore.rules', 'firestore.indexes.json', 'storage.rules', 'package.json',
]);

const IGNORED_DIR_NAMES = new Set([
  '.git', 'node_modules', 'dist', 'build', '.next', 'out', 'coverage', '.turbo',
  '.cache', '.venv', 'venv', '__pycache__', 'target', '.output', '.svelte-kit',
  '.parcel-cache', 'storybook-static',
]);

const ALWAYS_IGNORED_ROOT_FILES = new Set([
  'package.json', 'package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lockb',
  'pyproject.toml', 'requirements.txt', 'poetry.lock', 'uv.lock', 'Cargo.toml',
  'Cargo.lock', 'go.mod', 'go.sum', 'Dockerfile', 'Makefile', 'LICENSE',
]);

function runGit(cwd, args) {
  const res = spawnSync('git', args, { cwd, encoding: 'utf8', timeout: 5000 });
  return res.status === 0 ? (res.stdout ?? '') : null;
}

function isTrackedByGit(cwd, relPath) {
  const res = spawnSync('git', ['ls-files', '--error-unmatch', '--', relPath], {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    timeout: 5000,
  });
  return res.status === 0;
}

function gitIgnoredSet(cwd, relPaths) {
  if (!relPaths.length || !fs.existsSync(path.join(cwd, '.git'))) return new Set();
  const res = spawnSync('git', ['check-ignore', '--stdin'], {
    cwd,
    input: relPaths.join('\n') + '\n',
    encoding: 'utf8',
    timeout: 5000,
  });
  const out = (res.stdout ?? '').split('\n').map((s) => s.trim()).filter(Boolean);
  return new Set(out);
}

function matchesAnyConfigPattern(name) {
  return (
    /\.(config|rc)\.(js|ts|mjs|cjs|json)$/.test(name) ||
    /\.config\.(yaml|yml|toml)$/.test(name) ||
    /^tsconfig.*\.json$/.test(name) ||
    /^jsconfig.*\.json$/.test(name) ||
    /^docker-compose.*\.(yml|yaml)$/.test(name) ||
    /^compose.*\.(yml|yaml)$/.test(name)
  );
}

const BACKUP_NAME_RE = /(\.(old|bak|backup|orig|swp)(\.[a-z0-9]+)?$|[-_](old|backup|final\d*|copy\d*)(\.[a-z0-9]+)$|[-_]v\d+\.(ts|tsx|js|jsx|mjs|py|go|rs|json|md)$)/i;
const ROOT_SCRATCH_RE = /^(test|debug|tmp|temp|check|repro)[-_].+\.(mjs|cjs|js|jsx|ts|tsx|py|sh)$/i;
const MEDIA_EXT_RE = /\.(png|jpe?g|gif|webp|mp4|mov)$/i;

export function scanRoot(rootDir) {
  const cwd = path.resolve(rootDir);
  if (!fs.existsSync(cwd) || !fs.statSync(cwd).isDirectory()) {
    throw new Error(`Project directory does not exist: ${cwd}`);
  }

  const issues = [];
  const add = (severity, code, item, detail, suggestion) => {
    issues.push({ severity, code, item, detail, suggestion });
  };

  const gitignorePath = path.join(cwd, '.gitignore');
  const hasGitignore = fs.existsSync(gitignorePath);
  const gitignoreText = hasGitignore ? fs.readFileSync(gitignorePath, 'utf8') : '';

  const rootEntries = fs.readdirSync(cwd, { withFileTypes: true });
  const rootNames = rootEntries.map((e) => e.name);
  const nonIgnoredRoot = gitIgnoredSet(cwd, rootNames);
  const ignoredLocal = (name) =>
    IGNORED_DIR_NAMES.has(name) || name === '.forge' || nonIgnoredRoot.has(name);

  // 1. .gitignore basics
  if (!hasGitignore) {
    add('high', 'missing-gitignore', '.gitignore', 'No .gitignore file found.', 'Create .gitignore covering dependencies, build output, .forge/, and .env* (with !.env.example).');
  } else {
    const hasForgeIgnored = gitIgnoredSet(cwd, ['.forge/plans/_probe.md', '.forge/now.md']).size > 0 || /^\.forge\/?\s*$/m.test(gitignoreText);
    if (!hasForgeIgnored) {
      add('medium', 'gitignore-missing-forge', '.gitignore', '.forge/ is not gitignored — private plans and agent memory could get committed to public repos.', 'Add `.forge/` to .gitignore (all plans and memory stay private on your machine).');
    }
    const hasEnvIgnore = /^\.env(\.\*|\*)?(\s|$)|^\.env\*($|\s)/m.test(gitignoreText) || gitIgnoredSet(cwd, ['.env']).has('.env');
    if (!hasEnvIgnore) {
      add('high', 'gitignore-missing-env', '.gitignore', '.env files are not ignored — real API keys or secrets could be committed.', 'Add `.env` and `.env.*` with `!.env.example` to .gitignore.');
    }
    if (fs.existsSync(path.join(cwd, 'package.json'))) {
      const hasNodeModules = /(^|\/)node_modules\/?($|\s)/m.test(gitignoreText) || gitIgnoredSet(cwd, ['node_modules']).has('node_modules');
      if (!hasNodeModules) {
        add('medium', 'gitignore-missing-node-modules', '.gitignore', 'node_modules is not listed in .gitignore.', 'Add `node_modules/` to .gitignore.');
      }
    }
  }

  // 2. Root-level file & folder checks
  const rootFileNamesForRef = new Set(rootNames);
  let readmeAndPkgText = '';
  for (const refFile of ['README.md', 'package.json', 'index.html']) {
    if (rootFileNamesForRef.has(refFile)) {
      readmeAndPkgText += fs.readFileSync(path.join(cwd, refFile), 'utf8');
    }
  }

  const nonHiddenRootDirs = [];
  for (const entry of rootEntries) {
    const name = entry.name;
    if (name === '.git' || IGNORED_DIR_NAMES.has(name)) continue;
    if (name === '.forge') continue;

    const isDir = entry.isDirectory();
    if (isDir && !name.startsWith('.')) nonHiddenRootDirs.push(name);

    // Secret checks for .env and .env.*
    if (/^\.env(\..+)?$/.test(name) && !/\.(example|sample|template)$/i.test(name)) {
      if (fs.existsSync(path.join(cwd, '.git')) && isTrackedByGit(cwd, name)) {
        add('high', 'secret-tracked', name, `${name} is tracked by git — secrets are in commit history if pushed.`, `Confirm with user before running \`git rm --cached ${name}\`, add to .gitignore, and rotate exposed keys.`);
      } else if (!gitIgnoredSet(cwd, [name]).has(name)) {
        add('high', 'secret-unignored', name, `${name} exists and is NOT ignored by git.`, 'Add .env* to .gitignore (keeping .env.example unignored).');
      }
      continue;
    }

    if (isDir) continue;

    // Stray markdown docs at root
    if (name.toLowerCase().endsWith('.md') && !ALLOWED_ROOT_DOCS.has(name.toLowerCase())) {
      add('medium', 'root-stray-doc', name, 'Markdown file sitting in project root.', 'Move human docs to docs/, plans to .forge/plans/, or remove if it is an AI session summary.');
      continue;
    }

    // Root scratch / debug scripts (unless referenced by config/package.json)
    if (ROOT_SCRATCH_RE.test(name) && !readmeAndPkgText.includes(name)) {
      add('medium', 'root-scratch-script', name, 'Test/debug/check script sitting directly in root.', 'Delete if it was a one-off session check, or move to scripts/ if genuinely reusable.');
      continue;
    }

    // Root screenshots/media not referenced by README/package/index
    if (MEDIA_EXT_RE.test(name) && !readmeAndPkgText.includes(name)) {
      add('low', 'root-media', name, 'Image/video/screenshot sitting directly in root.', 'Move app assets to public/ or assets/, or .forge/tmp/ (and delete later) for verification screenshots.');
      continue;
    }

    // Unusual non-hidden root files not in standard allowlist
    if (
      !name.startsWith('.') &&
      !ALLOWED_ROOT_NAMES.has(name) &&
      !ALLOWED_ROOT_EXACT.has(name) &&
      !ALWAYS_IGNORED_ROOT_FILES.has(name) &&
      !matchesAnyConfigPattern(name) &&
      !readmeAndPkgText.includes(name) &&
      !name.toLowerCase().endsWith('.md') &&
      !BACKUP_NAME_RE.test(name)
    ) {
      add('low', 'unusual-root-file', name, 'File is not a standard root manifest, config, or source entry.', 'Confirm its purpose: move to a proper subfolder (scripts/, docs/, src/, etc.) or .forge/ if workflow state.');
    }
  }

  // 3. Backup/versioned filenames across non-ignored tree (bounded depth, fast)
  const backupHits = [];
  const walk = (dir, relPrefix, depth) => {
    if (depth > 3) return;
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const name = e.name;
      if (name.startsWith('.') && name !== '.env') continue;
      if (e.isDirectory()) {
        if (ignoredLocal(name) || name === 'docs' || name === 'dist') continue;
        walk(path.join(dir, name), `${relPrefix}${name}/`, depth + 1);
      } else if (BACKUP_NAME_RE.test(name)) {
        backupHits.push(`${relPrefix}${name}`);
      }
    }
  };
  for (const top of ['src', 'app', 'lib', 'server', 'packages', '.']) {
    if (top !== '.' && fs.existsSync(path.join(cwd, top))) {
      walk(path.join(cwd, top), `${top}/`, 1);
    }
  }
  const ignoredBackups = gitIgnoredSet(cwd, backupHits);
  for (const rel of backupHits) {
    if (ignoredBackups.has(rel)) continue;
    add('low', 'backup-filename', rel, 'Filename looks like a backup or version copy (git already stores history).', 'Do not delete without user OK if pre-existing; confirm removal or move experiments to .forge/tmp/.');
  }

  // 4. Duplicate helper folders (advisory)
  for (const base of ['', 'src']) {
    const utilsName = 'utils';
    const helpersName = 'helpers';
    const utilsDir = path.join(cwd, base, utilsName);
    const helpersDir = path.join(cwd, base, helpersName);
    if (fs.existsSync(utilsDir) && fs.existsSync(helpersDir)) {
      add('low', 'duplicate-helper-dirs', `${base ? base + '/' : ''}{utils,helpers}`, `Both ${utilsName}/ and ${helpersName}/ exist.`, 'In auto mode leave untouched; mention once that two helper folders could merge with confirmation.');
    }
  }

  const summary = {
    total: issues.length,
    high: issues.filter((i) => i.severity === 'high').length,
    medium: issues.filter((i) => i.severity === 'medium').length,
    low: issues.filter((i) => i.severity === 'low').length,
  };
  return { root: cwd, summary, issues };
}

function formatPretty(report) {
  const lines = [
    `Root sweep: ${report.root}`,
    `Issues: ${report.summary.total} (high ${report.summary.high}, medium ${report.summary.medium}, low ${report.summary.low})`,
  ];
  for (const sev of ['high', 'medium', 'low']) {
    for (const issue of report.issues.filter((i) => i.severity === sev)) {
      lines.push(`- [${issue.severity.toUpperCase()}] ${issue.item} (${issue.code}): ${issue.detail} -> ${issue.suggestion}`);
    }
  }
  if (!report.issues.length) lines.push('Root is clean. Nothing flagged.');
  return lines.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const cwdIdx = args.indexOf('--cwd');
  const target = cwdIdx !== -1 ? args[cwdIdx + 1] : process.cwd();
  try {
    const report = scanRoot(target);
    if (args.includes('--pretty')) console.log(formatPretty(report));
    else console.log(JSON.stringify(report, null, 2));
    if (args.includes('--strict') && (report.summary.high > 0 || report.summary.medium > 0)) process.exitCode = 1;
  } catch (err) {
    console.error(err.message);
    process.exitCode = 2;
  }
}
