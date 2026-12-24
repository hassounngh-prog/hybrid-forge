import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

import { configurePublisher, validateGithubUsername } from '../scripts/configure-publisher.mjs';
import { verifyTagMatchesVersion } from '../scripts/verify-release.mjs';
import { PACKAGE_ROOT } from '../cli/installer.mjs';
import { checkSync } from '../skills/extending/scripts/check-sync.mjs';

function copyRepoForTest() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-pub-test-'));
  fs.cpSync(PACKAGE_ROOT, tmp, {
    recursive: true,
    filter: (src) => !src.includes(`${path.sep}.git${path.sep}`) && !src.endsWith('.tgz'),
  });
  return tmp;
}

test('professional community health files and CI/release workflows exist with clean contents', () => {
  const required = [
    'LICENSE', 'THIRD_PARTY_NOTICES.md', 'CONTRIBUTING.md', 'CODE_OF_CONDUCT.md',
    'SECURITY.md', 'CHANGELOG.md', '.editorconfig', '.gitattributes', 'package-lock.json',
    'docs/PUBLISHING.md', '.github/workflows/ci.yml', '.github/workflows/release.yml',
    '.github/ISSUE_TEMPLATE/bug_report.yml', '.github/ISSUE_TEMPLATE/feature_request.yml',
    '.github/ISSUE_TEMPLATE/config.yml', '.github/pull_request_template.md', '.github/dependabot.yml',
  ];
  for (const rel of required) {
    assert.ok(fs.existsSync(path.join(PACKAGE_ROOT, rel)), `missing ${rel}`);
  }

  const coc = fs.readFileSync(path.join(PACKAGE_ROOT, 'CODE_OF_CONDUCT.md'), 'utf8');
  assert.ok(!coc.startsWith('+++') && !coc.includes('INSERT CONTACT METHOD'));
  assert.ok(!coc.includes('Prime Radiant'), 'no other project branding in CoC');
  assert.ok(coc.includes('Contributor Covenant') && coc.includes('version 2.1'), 'attribution footer retained');

  const pkg = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.publishConfig.access, 'public');
  assert.equal(Number(pkg.engines.node.match(/\d+/)[0]) >= 20, true);
  assert.equal(pkg.dependencies, undefined, 'zero runtime dependencies');
  for (const f of pkg.files) {
    assert.ok(!['test/', 'docs/', '.github/'].includes(f), `${f} must not ship in npm tarball`);
  }

  const relWf = fs.readFileSync(path.join(PACKAGE_ROOT, '.github/workflows/release.yml'), 'utf8');
  assert.ok(relWf.includes('id-token: write') && relWf.includes('--provenance'));
  assert.ok(!relWf.includes('secrets.NPM_TOKEN'), 'release uses token-free OIDC Trusted Publishing');

  const ciWf = fs.readFileSync(path.join(PACKAGE_ROOT, '.github/workflows/ci.yml'), 'utf8');
  assert.ok(ciWf.includes('contents: read'));
});

test('THIRD_PARTY_NOTICES has Matt MIT verbatim copyright and full MIT text for README-only MIT repos', () => {
  const tn = fs.readFileSync(path.join(PACKAGE_ROOT, 'THIRD_PARTY_NOTICES.md'), 'utf8');
  assert.ok(tn.includes('Copyright (c) 2026 Matt Pocock'), 'mattpocock copyright line present');
  assert.ok(tn.includes('Copyright (c) 2026 DietrichGebert'), 'ponytail copyright line present');
  assert.ok(tn.includes('Copyright (c) 2026 Ayoub Ghriss'), 'i-have-adhd copyright line present');
  for (const holder of ['forrestchang', 'Andrej Karpathy', 'haddock-development']) {
    assert.ok(tn.includes(`Copyright (c) 2026 ${holder}`), `missing copyright attribution for ${holder}`);
  }
  const mitGrants = tn.split('Permission is hereby granted, free of charge').length - 1;
  assert.ok(mitGrants >= 12, `expected >=12 full MIT license texts, found ${mitGrants}`);
  assert.ok(tn.includes('pskoett/self-improving-agent') && tn.includes('no license file'));
});

test('configurePublisher fills all placeholders, metadata, LICENSE and produces a sync-valid repo', () => {
  assert.equal(validateGithubUsername('octocat-dev'), true);
  assert.equal(validateGithubUsername('-bad-start'), false);
  assert.equal(validateGithubUsername('bad user space'), false);
  assert.equal(validateGithubUsername('a'.repeat(50)), false);

  const dir = copyRepoForTest();
  try {
    // Seed placeholders explicitly so the test works on both fresh and already-personalized clones
    fs.writeFileSync(path.join(dir, 'SECURITY.md'), 'https://github.com/YOUR_USERNAME/x\n' + fs.readFileSync(path.join(dir, 'SECURITY.md'), 'utf8'));
    const res = configurePublisher(dir, { github: 'octocat-dev', name: 'Octo Cat' });
    assert.ok(res.changed.includes('SECURITY.md') && res.changed.includes('package.json'));

    const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
    assert.equal(pkg.author, 'Octo Cat');
    assert.equal(pkg.repository.url, 'git+https://github.com/octocat-dev/hybrid-forge.git');
    assert.equal(pkg.bugs.url, 'https://github.com/octocat-dev/hybrid-forge/issues');

    const lic = fs.readFileSync(path.join(dir, 'LICENSE'), 'utf8');
    assert.ok(lic.includes('Copyright (c) 2026 Octo Cat'));

    for (const rel of ['README.md', 'package.json', 'SECURITY.md', 'CODE_OF_CONDUCT.md', 'docs/PUBLISHING.md', '.github/ISSUE_TEMPLATE/config.yml']) {
      const t = fs.readFileSync(path.join(dir, rel), 'utf8');
      for (const bad of ['YOUR_USERNAME', 'YOUR_GITHUB_USERNAME', 'YOUR_CONTACT_METHOD']) {
        assert.ok(!t.includes(bad), `${rel} still has ${bad}`);
      }
    }

    const sync = checkSync(dir);
    assert.deepEqual(sync.errors, [], sync.errors.join('; '));

    // Invalid username rejected cleanly
    assert.throws(() => configurePublisher(dir, { github: 'bad name' }), /Invalid GitHub username/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('verify-release matches git tag with package.json version and blocks mismatch', () => {
  assert.equal(verifyTagMatchesVersion('v0.1.0', '0.1.0').ok, true);
  assert.equal(verifyTagMatchesVersion('refs/tags/v0.1.0-beta.1', '0.1.0-beta.1').ok, true);
  assert.equal(verifyTagMatchesVersion('v0.2.0', '0.1.0').ok, false);
  assert.equal(verifyTagMatchesVersion('release-1', '1.0.0').ok, false);

  const bad = spawnSync('node', [path.join(PACKAGE_ROOT, 'scripts/verify-release.mjs'), '--tag', 'v99.0.0'], {
    cwd: PACKAGE_ROOT,
    encoding: 'utf8',
  });
  assert.equal(bad.status, 1);
  assert.ok(bad.stdout.includes('does not match'));
});
