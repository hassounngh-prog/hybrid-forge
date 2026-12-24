#!/usr/bin/env node
/**
 * configure-publisher.mjs — fill GitHub/npm publisher details across the whole repo in one run.
 *
 * Usage:
 *   node scripts/configure-publisher.mjs --github <your-username> [--name "Your Name"] [--email you@example.com]
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const GH_USER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;

export function validateGithubUsername(gh) {
  return typeof gh === 'string' && GH_USER_RE.test(gh);
}

export function configurePublisher(rootDir, { github, name, email } = {}) {
  const root = path.resolve(rootDir);
  if (!validateGithubUsername(github)) {
    throw new Error(`Invalid GitHub username "${github}" — use letters, numbers, and single hyphens only.`);
  }
  const displayName = (name || github).trim();
  const contact = email ? `[${email}](mailto:${email})` : `https://github.com/${github}`;

  const textFiles = [
    'README.md',
    'package.json',
    'SECURITY.md',
    '.github/ISSUE_TEMPLATE/config.yml',
    'CODE_OF_CONDUCT.md',
    'docs/PUBLISHING.md',
    'CONTRIBUTING.md',
  ];
  const changed = [];
  for (const rel of textFiles) {
    const p = path.join(root, rel);
    if (!fs.existsSync(p)) continue;
    let t = fs.readFileSync(p, 'utf8');
    const before = t;
    t = t
      .replaceAll('YOUR_GITHUB_USERNAME', github)
      .replaceAll('YOUR_USERNAME', github)
      .replaceAll('YOUR_CONTACT_METHOD', contact)
      .replaceAll('YOUR_CONTACT_EMAIL', email || `https://github.com/${github}`);
    if (t !== before) { fs.writeFileSync(p, t, 'utf8'); changed.push(rel); }
  }

  // Structured package.json fields (idempotent even if re-run with a new username)
  const pkgPath = path.join(root, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  pkg.author = email ? `${displayName} <${email}>` : displayName;
  pkg.repository = { type: 'git', url: `git+https://github.com/${github}/hybrid-forge.git` };
  pkg.bugs = { url: `https://github.com/${github}/hybrid-forge/issues` };
  pkg.homepage = `https://github.com/${github}/hybrid-forge#readme`;
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
  if (!changed.includes('package.json')) changed.push('package.json');

  // LICENSE copyright line
  const licPath = path.join(root, 'LICENSE');
  if (fs.existsSync(licPath)) {
    const lic = fs.readFileSync(licPath, 'utf8').replace(/Copyright \(c\) (\d{4}) .+/, `Copyright (c) $1 ${displayName}`);
    fs.writeFileSync(licPath, lic, 'utf8');
    changed.push('LICENSE');
  }

  return { github, displayName, changed };
}

function main() {
  const args = process.argv.slice(2);
  const val = (f) => { const i = args.indexOf(f); return i !== -1 ? args[i + 1] : undefined; };
  const github = val('--github');
  if (!github) {
    console.error('Usage: node scripts/configure-publisher.mjs --github <your-username> [--name "Name"] [--email you@example.com]');
    process.exit(2);
  }
  const res = configurePublisher(process.cwd(), { github, name: val('--name'), email: val('--email') });
  console.log(`Configured publisher "${res.github}" in ${res.changed.length} files: ${res.changed.join(', ')}`);
  console.log('Next: run `npm run check` and commit these changes before pushing to GitHub.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
