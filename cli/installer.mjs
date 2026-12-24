import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveAgentTargets, AGENTS } from './agents.mjs';
import { installClaudeHooks, removeClaudeHooks } from './hooks.mjs';

export const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const START_MARKER = '<!-- hybrid-forge:spotlight:start -->';
export const END_MARKER = '<!-- hybrid-forge:spotlight:end -->';
const OWNED_MARKER = '.hybrid-forge-owned.json';
const MANIFEST = '.hybrid-forge-manifest.json';

export function getPackageVersion(packageRoot = PACKAGE_ROOT) {
  return JSON.parse(fs.readFileSync(path.join(packageRoot, 'package.json'), 'utf8')).version;
}

export function listSkillNames(packageRoot = PACKAGE_ROOT) {
  const skillsRoot = path.join(packageRoot, 'skills');
  return fs
    .readdirSync(skillsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(skillsRoot, entry.name, 'SKILL.md')))
    .map((entry) => entry.name)
    .sort();
}

export function readSpotlightRules(packageRoot = PACKAGE_ROOT) {
  return fs.readFileSync(path.join(packageRoot, 'rules', 'spotlight.md'), 'utf8').trim();
}

function buildBlock(rulesText) {
  return `${START_MARKER}\n\n${rulesText.trim()}\n\n${END_MARKER}`;
}

export function upsertMarkdownBlock(existingText, rulesText) {
  const block = buildBlock(rulesText);
  if (existingText === null || existingText.trim() === '') return `${block}\n`;

  const startIdx = existingText.indexOf(START_MARKER);
  const endIdx = existingText.indexOf(END_MARKER);
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    const before = existingText.slice(0, startIdx).replace(/\s+$/, '');
    const after = existingText.slice(endIdx + END_MARKER.length).replace(/^\s+/, '');
    return [before, block, after].filter(Boolean).join('\n\n') + '\n';
  }
  return `${existingText.replace(/\s+$/, '')}\n\n${block}\n`;
}

export function removeMarkdownBlock(existingText) {
  const startIdx = existingText.indexOf(START_MARKER);
  const endIdx = existingText.indexOf(END_MARKER);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) return existingText;
  const before = existingText.slice(0, startIdx).replace(/\s+$/, '');
  const after = existingText.slice(endIdx + END_MARKER.length).replace(/^\s+/, '');
  const joined = [before, after].filter(Boolean).join('\n\n');
  return joined ? `${joined}\n` : '';
}

function installRulesFile(ruleTarget, rulesText) {
  fs.mkdirSync(path.dirname(ruleTarget.path), { recursive: true });
  if (ruleTarget.kind === 'mdc') {
    const content = `---\ndescription: hybrid-forge always-on output and clean-repo rules\nalwaysApply: true\n---\n\n${buildBlock(rulesText)}\n`;
    fs.writeFileSync(ruleTarget.path, content, 'utf8');
    return;
  }
  const existing = fs.existsSync(ruleTarget.path) ? fs.readFileSync(ruleTarget.path, 'utf8') : null;
  fs.writeFileSync(ruleTarget.path, upsertMarkdownBlock(existing, rulesText), 'utf8');
}

function isOwnedSkillDir(dirPath) {
  return fs.existsSync(path.join(dirPath, OWNED_MARKER));
}

function installSkillToDir(sourceDir, skillName, targetSkillsDir, version) {
  const dest = path.join(targetSkillsDir, skillName);
  const backups = [];

  if (fs.existsSync(dest)) {
    if (isOwnedSkillDir(dest)) {
      fs.rmSync(dest, { recursive: true, force: true });
    } else {
      const backupDir = path.join(targetSkillsDir, '.hybrid-forge-backup', skillName);
      fs.rmSync(backupDir, { recursive: true, force: true });
      fs.mkdirSync(path.dirname(backupDir), { recursive: true });
      fs.renameSync(dest, backupDir);
      backups.push({ skill: skillName, backupPath: backupDir });
    }
  }

  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.cpSync(sourceDir, dest, { recursive: true });
  fs.writeFileSync(
    path.join(dest, OWNED_MARKER),
    JSON.stringify({ package: 'hybrid-forge', version }, null, 2) + '\n',
    'utf8',
  );
  return { dest, backups };
}

/**
 * Install skills + spotlight rules for selected agents.
 * options: { agentIds, scope: 'global' | 'project', baseDir, includeRules, packageRoot }
 */
export function install(options) {
  const packageRoot = options.packageRoot ?? PACKAGE_ROOT;
  const includeRules = options.includeRules !== false;
  const includeHooks = options.includeHooks === true;
  const scope = options.scope ?? 'global';
  const resolvedBase =
    scope === 'global'
      ? (options.homeDir ?? options.baseDir ?? process.env.HOME ?? os.homedir())
      : (options.projectDir ?? options.baseDir ?? process.cwd());

  const targets = resolveAgentTargets(options.agentIds, scope, resolvedBase);
  const skillNames = listSkillNames(packageRoot);
  const version = getPackageVersion(packageRoot);
  const rulesText = readSpotlightRules(packageRoot);

  const skillsDirsDone = new Map();
  const ruleFilesDone = new Map();
  const hookFilesDone = new Set();
  const backups = [];
  const removedStale = [];

  for (const target of targets) {
    if (!skillsDirsDone.has(target.skillsDir)) {
      fs.mkdirSync(target.skillsDir, { recursive: true });
      // Remove stale folders from an older hybrid-forge version (e.g. after renames)
      for (const entry of fs.readdirSync(target.skillsDir, { withFileTypes: true })) {
        if (!entry.isDirectory() || skillNames.includes(entry.name)) continue;
        const dirPath = path.join(target.skillsDir, entry.name);
        if (isOwnedSkillDir(dirPath)) {
          fs.rmSync(dirPath, { recursive: true, force: true });
          removedStale.push(dirPath);
        }
      }
      for (const name of skillNames) {
        const { dest, backups: b } = installSkillToDir(
          path.join(packageRoot, 'skills', name),
          name,
          target.skillsDir,
          version,
        );
        backups.push(...b.map((item) => ({ ...item, skillsDir: target.skillsDir })));
      }
      fs.writeFileSync(
        path.join(target.skillsDir, MANIFEST),
        JSON.stringify({ package: 'hybrid-forge', version, skills: skillNames }, null, 2) + '\n',
        'utf8',
      );
      skillsDirsDone.set(target.skillsDir, [...skillNames]);
    }

    if (includeRules && !ruleFilesDone.has(target.rules.path)) {
      installRulesFile(target.rules, rulesText);
      ruleFilesDone.set(target.rules.path, target.rules.kind);
    }

    if (includeHooks && target.id === 'claude-code') {
      const settingsPath = path.join(resolvedBase, '.claude', 'settings.json');
      if (!hookFilesDone.has(settingsPath)) {
        installClaudeHooks({ settingsPath, evolvingSkillDir: path.join(target.skillsDir, 'evolving') });
        hookFilesDone.add(settingsPath);
      }
    }
  }

  return {
    scope,
    skillsDirs: [...skillsDirsDone.entries()].map(([dir, skills]) => ({ dir, skills })),
    ruleFiles: [...ruleFilesDone.keys()],
    hookFiles: [...hookFilesDone],
    backups,
    removedStale,
    version,
  };
}

function pruneEmptyDirs(startDir, stopDir) {
  let current = path.resolve(startDir);
  const boundary = path.resolve(stopDir);
  while (current.startsWith(boundary + path.sep)) {
    try {
      if (fs.readdirSync(current).length > 0) break;
      fs.rmdirSync(current);
    } catch {
      break;
    }
    current = path.dirname(current);
  }
}

/**
 * Uninstall owned skills and spotlight rules. Never touches skills without our ownership marker.
 */
export function uninstall(options = {}) {
  const scope = options.scope ?? 'global';
  const resolvedBase =
    scope === 'global'
      ? (options.homeDir ?? process.env.HOME)
      : (options.projectDir ?? options.baseDir ?? process.cwd());
  const agentIds = options.agentIds ?? AGENTS.map((a) => a.id);
  const targets = resolveAgentTargets(agentIds, scope, resolvedBase);

  const removedSkillDirs = [];
  const cleanedHookFiles = [];
  const cleanedRuleFiles = [];
  const skillsDirsDone = new Set();
  const ruleFilesDone = new Set();

  for (const target of targets) {
    if (!skillsDirsDone.has(target.skillsDir) && fs.existsSync(target.skillsDir)) {
      skillsDirsDone.add(target.skillsDir);
      for (const entry of fs.readdirSync(target.skillsDir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const dirPath = path.join(target.skillsDir, entry.name);
        if (isOwnedSkillDir(dirPath)) {
          fs.rmSync(dirPath, { recursive: true, force: true });
          removedSkillDirs.push(dirPath);
        }
      }
      fs.rmSync(path.join(target.skillsDir, MANIFEST), { force: true });
    }

    if (!ruleFilesDone.has(target.rules.path) && fs.existsSync(target.rules.path)) {
      ruleFilesDone.add(target.rules.path);
      const text = fs.readFileSync(target.rules.path, 'utf8');
      if (!text.includes(START_MARKER)) continue;
      if (target.rules.kind === 'mdc') {
        fs.rmSync(target.rules.path, { force: true });
        cleanedRuleFiles.push(target.rules.path);
      } else {
        const cleaned = removeMarkdownBlock(text);
        if (cleaned.trim() === '') fs.rmSync(target.rules.path, { force: true });
        else fs.writeFileSync(target.rules.path, cleaned, 'utf8');
        cleanedRuleFiles.push(target.rules.path);
      }
    }
  }

  for (const target of targets) {
    if (target.id === 'claude-code') {
      const sp = path.join(resolvedBase, '.claude', 'settings.json');
      if (removeClaudeHooks({ settingsPath: sp })) cleanedHookFiles.push(sp);
    }
  }

  for (const dir of skillsDirsDone) pruneEmptyDirs(dir, resolvedBase);
  for (const target of targets) pruneEmptyDirs(path.dirname(target.rules.path), resolvedBase);

  return { removedSkillDirs, cleanedRuleFiles, cleanedHookFiles };
}

export function getStatus(options = {}) {
  const scope = options.scope ?? 'global';
  const resolvedBase =
    scope === 'global'
      ? (options.homeDir ?? process.env.HOME)
      : (options.projectDir ?? options.baseDir ?? process.cwd());
  const expected = listSkillNames(options.packageRoot ?? PACKAGE_ROOT);

  return resolveAgentTargets(AGENTS.map((a) => a.id), scope, resolvedBase).map((target) => {
    const installedCount = expected.filter((name) =>
      isOwnedSkillDir(path.join(target.skillsDir, name)),
    ).length;
    const rulesPresent = fs.existsSync(target.rules.path)
      ? fs.readFileSync(target.rules.path, 'utf8').includes(START_MARKER)
      : false;
    return {
      id: target.id,
      label: target.label,
      skillsDir: target.skillsDir,
      installedCount,
      expectedCount: expected.length,
      rulesPresent,
      status:
        installedCount === expected.length && rulesPresent
          ? 'installed'
          : installedCount > 0 || rulesPresent
            ? 'partial'
            : 'not installed',
    };
  });
}
