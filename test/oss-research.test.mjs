import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatRepoRows,
  formatTreePaths,
  resolveFetchTarget,
  isQualityRepoCandidate,
  buildSearchQuery,
} from '../skills/braining/scripts/oss-research.mjs';

test('formatRepoRows filters archived repos, formats license/stars, and outputs compact rows', () => {
  const items = [
    {
      full_name: 'big/archived-repo',
      archived: true,
      stargazers_count: 99999,
      license: { spdx_id: 'MIT' },
      pushed_at: '2020-01-01T00:00:00Z',
      description: 'dead',
    },
    {
      full_name: 'org/live-tool',
      archived: false,
      stargazers_count: 15400,
      license: { spdx_id: 'Apache-2.0' },
      pushed_at: '2026-11-12T00:00:00Z',
      description: 'Fast   local-first   sync engine\nwith offline support',
    },
    {
      full_name: 'org/small-tool',
      archived: false,
      stargazers_count: 42,
      license: { spdx_id: 'NOASSERTION' },
      pushed_at: null,
      description: null,
    },
  ];
  const out = formatRepoRows(items, 5);
  const lines = out.split('\n');
  assert.equal(lines.length, 2, 'archived repo was not filtered');
  assert.ok(lines[0].startsWith('org/live-tool | ★15.4k | Apache-2.0 | updated 2026-11'));
  assert.ok(lines[0].includes('Fast local-first sync engine with offline support'), 'whitespace normalized');
  assert.ok(lines[1].includes('license?'), 'NOASSERTION license shown as license?');
  assert.ok(Buffer.byteLength(out) < 300, 'output should stay tiny for context savings');
});

test('formatTreePaths skips build artifacts, lockfiles, media, and respects filter/limit', () => {
  const tree = [
    { type: 'blob', path: 'package.json' },
    { type: 'blob', path: 'package-lock.json' },
    { type: 'blob', path: 'node_modules/foo/index.js' },
    { type: 'blob', path: 'dist/bundle.min.js' },
    { type: 'blob', path: 'assets/logo.png' },
    { type: 'blob', path: 'src/merge.ts' },
    { type: 'blob', path: 'src/core/doc.ts' },
    { type: 'tree', path: 'src' },
  ];
  const out = formatTreePaths(tree, '', 20);
  assert.ok(out.includes('package.json'));
  assert.ok(out.includes('src/merge.ts'));
  assert.ok(out.includes('src/core/doc.ts'));
  assert.ok(!out.some((p) => p.includes('node_modules') || p.includes('package-lock') || p.endsWith('.png')));

  const filtered = formatTreePaths(tree, 'merge', 20);
  assert.deepEqual(filtered, ['src/merge.ts']);
});

test('resolveFetchTarget handles default branch (1 arg) and explicit ref (2 args) without network', async () => {
  const mockResolver = async () => 'trunk';
  const r1 = await resolveFetchTarget(['src/core.ts'], mockResolver, 'a/b');
  assert.deepEqual(r1, { ref: 'trunk', filePath: 'src/core.ts' });
  const r2 = await resolveFetchTarget(['v1.0', 'src/core.ts'], mockResolver, 'a/b');
  assert.deepEqual(r2, { ref: 'v1.0', filePath: 'src/core.ts' });
  await assert.rejects(() => resolveFetchTarget([], mockResolver, 'a/b'));
});

test('isQualityRepoCandidate rejects forks, templates, archived, and awesome link lists', () => {
  assert.equal(isQualityRepoCandidate({ full_name: 'a/good', fork: false, archived: false }), true);
  assert.equal(isQualityRepoCandidate({ full_name: 'a/fork', fork: true }), false);
  assert.equal(isQualityRepoCandidate({ full_name: 'a/tpl', is_template: true }), false);
  assert.equal(isQualityRepoCandidate({ full_name: 'x/awesome-react' }), false);
  assert.equal(isQualityRepoCandidate({ full_name: 'x/react-stuff', description: 'A curated list of React packages' }), false);
});

test('buildSearchQuery injects popularity, anti-fork, recency, and language qualifiers', () => {
  const now = new Date('2026-12-24T00:00:00Z');
  const q = buildSearchQuery('crdt', { minStars: 1000, lang: 'TypeScript', now });
  assert.ok(q.startsWith('crdt stars:>=1000 fork:false archived:false language:TypeScript pushed:>='));
  const cutoff = q.split('pushed:>=')[1];
  const diffDays = Math.round((now.getTime() - new Date(cutoff + 'T00:00:00Z').getTime()) / 86400000);
  assert.equal(diffDays, 540);
  const stale = buildSearchQuery('crdt', { allowStale: true, now });
  assert.ok(!stale.includes('pushed:>='));
});
