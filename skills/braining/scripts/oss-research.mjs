#!/usr/bin/env node
/**
 * oss-research.mjs — token-cheap GitHub search and targeted file fetcher for braining's
 * Open-Source Hybrid Scan.
 *
 * Instead of dumping ~3,000 tokens of GitHub API JSON per query or cloning 200MB monorepos,
 * this prints compact one-line repo rows and downloads ONLY selected source files to disk.
 *
 * Usage:
 *   node oss-research.mjs search "<query>" [--limit 8]
 *   node oss-research.mjs list <owner/repo> [ref] [--filter <substr>] [--limit 40]
 *   node oss-research.mjs fetch <owner/repo> [ref] <filePath> --out <destDir>
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const SKIP_PATH_PARTS = [
  'node_modules/', 'vendor/', 'dist/', 'build/', '.next/', 'coverage/', '__snapshots__/',
  'package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lockb', '.min.js', '.map',
];
const SKIP_EXT_RE = /\.(png|jpg|jpeg|gif|webp|svg|ico|mp4|mp3|wav|woff2?|ttf|zip|gz|pdf|lock)$/i;

function ghAuthedAvailable() {
  const r = spawnSync('gh', ['auth', 'status'], { stdio: 'ignore', timeout: 5000 });
  return r.status === 0;
}

async function ghApiGet(endpoint) {
  // Try unauthenticated GitHub REST first (no token needed).
  try {
    const res = await fetch(`https://api.github.com/${endpoint}`, {
      headers: {
        'User-Agent': 'hybrid-forge-oss-research',
        Accept: 'application/vnd.github+json',
      },
      signal: AbortSignal.timeout(15000),
    });
    if (res.ok) return await res.json();
    if (res.status !== 403 && res.status !== 429 && res.status !== 401) {
      const body = await res.text();
      throw new Error(`GitHub API HTTP ${res.status}: ${body.slice(0, 140)}`);
    }
  } catch (err) {
    if (!String(err.message).startsWith('GitHub API HTTP') && !String(err.message).includes('fetch failed')) {
      throw err;
    }
  }

  // Fallback to authenticated `gh api` (higher rate limit, handles 403/429).
  if (ghAuthedAvailable()) {
    const r = spawnSync('gh', ['api', endpoint], { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024, timeout: 20000 });
    if (r.status === 0) return JSON.parse(r.stdout);
    throw new Error(`gh api failed: ${(r.stderr || '').slice(0, 200)}`);
  }
  throw new Error('GitHub API rate-limited and `gh` is not authenticated. Use your WebSearch tool to find owner/repo names, then use `list`/`fetch` or fetch raw URLs.');
}

export function isQualityRepoCandidate(r, { includeLists = false } = {}) {
  if (!r || r.archived || r.fork || r.is_template) return false;
  const namePart = (r.full_name || '').split('/')[1]?.toLowerCase() || '';
  const desc = (r.description || '').toLowerCase();
  if (!includeLists && (namePart.startsWith('awesome') || desc.startsWith('awesome') || desc.includes('curated list'))) {
    return false;
  }
  return true;
}

export function buildSearchQuery(query, { minStars = 1000, lang = '', allowStale = false, now = new Date() } = {}) {
  const parts = [query.trim()];
  if (minStars > 0) parts.push(`stars:>=${minStars}`);
  parts.push('fork:false', 'archived:false');
  if (lang) parts.push(`language:${lang}`);
  if (!allowStale) {
    const cutoff = new Date(now.getTime() - 540 * 24 * 60 * 60 * 1000); // ~18 months active
    parts.push(`pushed:>=${cutoff.toISOString().slice(0, 10)}`);
  }
  return parts.join(' ');
}

export function formatRepoRows(items, limit = 8, options = {}) {
  const filtered = (items ?? [])
    .filter((r) => isQualityRepoCandidate(r, options))
    .sort((a, b) => (b.stargazers_count ?? 0) - (a.stargazers_count ?? 0))
    .slice(0, limit);

  return filtered.map((r) => {
    const license = r.license?.spdx_id && r.license.spdx_id !== 'NOASSERTION' ? r.license.spdx_id : 'license?';
    const pushed = (r.pushed_at ?? '').slice(0, 7) || 'unknown';
    const stars = typeof r.stargazers_count === 'number'
      ? r.stargazers_count >= 1000
        ? `${(r.stargazers_count / 1000).toFixed(1).replace(/\.0$/, '')}k`
        : String(r.stargazers_count)
      : '?';
    const desc = (r.description ?? '').replace(/\s+/g, ' ').trim().slice(0, 90);
    return `${r.full_name} | ★${stars} | ${license} | updated ${pushed} | ${desc}`;
  }).join('\n');
}

export function formatTreePaths(tree, filter = '', limit = 40) {
  const needle = filter.toLowerCase();
  return (tree ?? [])
    .filter((t) => t.type === 'blob')
    .map((t) => t.path)
    .filter((p) => !SKIP_PATH_PARTS.some((s) => p.includes(s)) && !SKIP_EXT_RE.test(p))
    .filter((p) => {
      if (!needle) {
        // Default useful shortlist: manifests, README, core src files (not deep test snapshots)
        return /^(package\.json|pyproject\.toml|Cargo\.toml|go\.mod|README)/.test(p) || /^(src|lib|crates|packages)\/[^/]+\.(ts|js|py|rs|go)$/.test(p) || /^(src|lib)\/core\//.test(p) || /core/.test(p) && /\.(ts|js|py|rs|go)$/.test(p) && p.split('/').length <= 4;
      }
      return p.toLowerCase().includes(needle);
    })
    .slice(0, limit);
}

async function fetchRawText(ownerRepo, ref, filePath) {
  const url = `https://raw.githubusercontent.com/${ownerRepo}/${encodeURIComponent(ref)}/${filePath.split('/').map(encodeURIComponent).join('/')}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) {
    // Fallback via gh api contents if private or raw blocked
    if (ghAuthedAvailable()) {
      const r = spawnSync('gh', ['api', `repos/${ownerRepo}/contents/${filePath}?ref=${encodeURIComponent(ref)}`, '-H', 'Accept: application/vnd.github.raw'], { encoding: 'utf8', timeout: 20000 });
      if (r.status === 0) return r.stdout;
    }
    throw new Error(`Could not fetch ${ownerRepo}/${filePath}@${ref} (HTTP ${res.status})`);
  }
  return res.text();
}

export async function resolveFetchTarget(pos, refResolver, ownerRepo) {
  if (!pos || pos.length < 1 || !pos[0]) {
    throw new Error('fetch needs owner/repo [ref] <filePath> --out <destDir>');
  }
  if (pos.length === 1) {
    return { ref: await refResolver(ownerRepo), filePath: pos[0] };
  }
  return { ref: pos[0], filePath: pos.slice(1).join(' ') };
}

export async function resolveDefaultBranch(ownerRepo) {
  const repo = await ghApiGet(`repos/${ownerRepo}`);
  return repo.default_branch || 'main';
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const cmd = args[0];
  const valAfter = (flag) => {
    const i = args.indexOf(flag);
    return i !== -1 ? args[i + 1] : undefined;
  };
  try {
    if (cmd === 'search') {
      const q = args[1];
      if (!q) throw new Error('search needs a query string');
      const limit = Number(valAfter('--limit') ?? 8);
      const minStarsArg = valAfter('--min-stars');
      const lang = valAfter('--lang') ?? '';
      const allowStale = args.includes('--allow-stale');
      let query = buildSearchQuery(q, {
        minStars: minStarsArg !== undefined ? Number(minStarsArg) : 1000,
        lang,
        allowStale,
      });
      let data = await ghApiGet(`search/repositories?q=${encodeURIComponent(query)}&sort=stars&order=desc&per_page=30`);
      // Adaptive floor for genuinely niche domains: relax star bar to 300 if tiny results
      if ((data.items ?? []).length < 4 && minStarsArg === undefined) {
        query = buildSearchQuery(q, { minStars: 300, lang, allowStale });
        data = await ghApiGet(`search/repositories?q=${encodeURIComponent(query)}&sort=stars&order=desc&per_page=30`);
      }
      console.log(formatRepoRows(data.items, limit));
    } else if (cmd === 'list') {
      const ownerRepo = args[1];
      if (!ownerRepo) throw new Error('list needs owner/repo');
      const ref = args[2] && !args[2].startsWith('--') ? args[2] : await resolveDefaultBranch(ownerRepo);
      const filter = valAfter('--filter') ?? '';
      const limit = Number(valAfter('--limit') ?? 40);
      const tree = await ghApiGet(`repos/${ownerRepo}/git/trees/${encodeURIComponent(ref)}?recursive=1`);
      console.log(formatTreePaths(tree.tree, filter, limit).join('\n'));
    } else if (cmd === 'fetch') {
      const ownerRepo = args[1];
      const pos = [];
      for (let i = 2; i < args.length; i++) {
        if (args[i] === '--out') { i++; continue; }
        pos.push(args[i]);
      }
      const target = await resolveFetchTarget(pos, resolveDefaultBranch, ownerRepo);
      const { ref, filePath } = target;
      const outDir = valAfter('--out');
      if (!outDir) throw new Error('fetch needs --out <destDir>');
      const text = await fetchRawText(ownerRepo, ref, filePath);
      const dest = path.join(path.resolve(outDir), ownerRepo.replace('/', '__'), filePath);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, text, 'utf8');
      console.log(`Saved ${Buffer.byteLength(text)} bytes -> ${dest}`);
    } else {
      throw new Error('Command must be search, list, or fetch');
    }
  } catch (err) {
    console.error(err.message);
    process.exitCode = 2;
  }
}
