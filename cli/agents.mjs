import { join } from 'node:path';

/**
 * Supported agent targets.
 * Each target declares where skills go and where the always-on spotlight block goes
 * for global (homeDir) and project (projectDir) scopes.
 * kind: "markdown" upserts a marker-delimited block inside a shared markdown file.
 * kind: "mdc" owns a dedicated Cursor .mdc rule file (with alwaysApply frontmatter).
 */
export const AGENTS = [
  {
    id: 'claude-code',
    label: 'Claude Code',
    hint: 'CLI, desktop, and IDE extension (~/.claude/skills, CLAUDE.md)',
    skillsDir: (base) => join(base, '.claude', 'skills'),
    rules: (base, scope) => ({
      kind: 'markdown',
      path: scope === 'global' ? join(base, '.claude', 'CLAUDE.md') : join(base, 'CLAUDE.md'),
    }),
  },
  {
    id: 'codex',
    label: 'Codex',
    hint: 'OpenAI Codex CLI / IDE (~/.codex/skills or .agents/skills, AGENTS.md)',
    skillsDir: (base, scope) =>
      scope === 'global' ? join(base, '.codex', 'skills') : join(base, '.agents', 'skills'),
    rules: (base, scope) => ({
      kind: 'markdown',
      path: scope === 'global' ? join(base, '.codex', 'AGENTS.md') : join(base, 'AGENTS.md'),
    }),
  },
  {
    id: 'cursor',
    label: 'Cursor',
    hint: 'Cursor editor (~/.cursor/skills or .cursor/skills, .mdc rule)',
    skillsDir: (base) => join(base, '.cursor', 'skills'),
    rules: (base) => ({
      kind: 'mdc',
      path: join(base, '.cursor', 'rules', 'hybrid-forge-spotlight.mdc'),
    }),
  },
  {
    id: 'opencode',
    label: 'OpenCode',
    hint: 'OpenCode terminal agent (skills + AGENTS.md)',
    skillsDir: (base, scope) =>
      scope === 'global'
        ? join(base, '.config', 'opencode', 'skills')
        : join(base, '.opencode', 'skills'),
    rules: (base, scope) => ({
      kind: 'markdown',
      path: scope === 'global' ? join(base, '.config', 'opencode', 'AGENTS.md') : join(base, 'AGENTS.md'),
    }),
  },
  {
    id: 'copilot',
    label: 'GitHub Copilot',
    hint: 'Copilot CLI and VS Code agent (~/.copilot/skills or .github/skills)',
    skillsDir: (base, scope) =>
      scope === 'global' ? join(base, '.copilot', 'skills') : join(base, '.github', 'skills'),
    rules: (base, scope) => ({
      kind: 'markdown',
      path:
        scope === 'global'
          ? join(base, '.copilot', 'copilot-instructions.md')
          : join(base, '.github', 'copilot-instructions.md'),
    }),
  },
  {
    id: 'gemini',
    label: 'Gemini CLI',
    hint: "Google's Gemini CLI (~/.gemini/skills, GEMINI.md)",
    skillsDir: (base) => join(base, '.gemini', 'skills'),
    rules: (base, scope) => ({
      kind: 'markdown',
      path: scope === 'global' ? join(base, '.gemini', 'GEMINI.md') : join(base, 'GEMINI.md'),
    }),
  },
  {
    id: 'universal',
    label: 'Universal (.agents)',
    hint: 'Open Agent Skills standard folder (.agents/skills + AGENTS.md) for other compatible agents',
    skillsDir: (base) => join(base, '.agents', 'skills'),
    rules: (base, scope) => ({
      kind: 'markdown',
      path: scope === 'global' ? join(base, '.agents', 'AGENTS.md') : join(base, 'AGENTS.md'),
    }),
  },
];

export function getAgent(id) {
  return AGENTS.find((a) => a.id === id);
}

export function resolveAgentTargets(agentIds, scope, baseDir) {
  return agentIds.map((id) => {
    const agent = getAgent(id);
    if (!agent) throw new Error(`Unknown agent id: ${id}`);
    return {
      id: agent.id,
      label: agent.label,
      skillsDir: agent.skillsDir(baseDir, scope),
      rules: agent.rules(baseDir, scope),
    };
  });
}
