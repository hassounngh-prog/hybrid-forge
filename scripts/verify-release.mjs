#!/usr/bin/env node
/**
 * verify-release.mjs — make sure a git release tag matches package.json version before publishing.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export function verifyTagMatchesVersion(tag, version) {
  const cleanTag = String(tag || '').trim().replace(/^refs\/tags\//, '');
  if (!/^v\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(cleanTag)) {
    return { ok: false, message: `Tag "${tag}" must look like v0.1.0 or v1.2.0-beta.1` };
  }
  if (cleanTag.slice(1) !== version) {
    return { ok: false, message: `Tag ${cleanTag} does not match package.json version ${version}. Run 'npm version <patch|minor|major>' to sync them.` };
  }
  return { ok: true, message: `Tag ${cleanTag} matches package.json ${version}` };
}

function main() {
  const args = process.argv.slice(2);
  const tIdx = args.indexOf('--tag');
  const tag = (tIdx !== -1 ? args[tIdx + 1] : undefined) || process.env.GITHUB_REF_NAME;
  const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
  const res = verifyTagMatchesVersion(tag, pkg.version);
  console.log(res.message);
  if (!res.ok) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
