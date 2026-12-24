#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import process from 'node:process';
import readline from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { AGENTS } from './agents.mjs';
import { install, uninstall, getStatus, getPackageVersion } from './installer.mjs';

const HELP = `hybrid-forge — install your repeatable AI workflow into the agent(s) you choose

USAGE
  npx hybrid-forge [init|install|uninstall|status] [options]

COMMANDS
  install (default, also "init")  Install skills + spotlight rules
  uninstall                       Remove only hybrid-forge skills and rules blocks
  status                          Show install status for each supported agent

OPTIONS
  --agents <ids>   Comma-separated agent ids: ${AGENTS.map((a) => a.id).join(', ')}, or "all"
  --all            Install for all supported agents
  --global         Install globally (available in every project on your machine)
  --project        Install only into the current project folder
  --no-rules       Install skills only, skip the always-on spotlight rules block
  --hooks          Enable auto self-improvement hooks (Claude Code)
  --no-hooks       Skip installing self-improvement hooks
  --yes, -y        Non-interactive mode (uses flags or defaults: all agents, global, with rules)
  --help, -h       Show this help
  --version, -v    Show package version

EXAMPLES
  npx hybrid-forge                                  Interactive picker
  npx hybrid-forge --agents claude-code,cursor       Non-interactive install
  npx hybrid-forge --project --agents claude-code    Install for one project only
  npx hybrid-forge uninstall --all                   Uninstall everywhere
`;

function parseCli(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      agents: { type: 'string' },
      all: { type: 'boolean', default: false },
      global: { type: 'boolean', default: false },
      project: { type: 'boolean', default: false },
      'no-rules': { type: 'boolean', default: false },
      'no-hooks': { type: 'boolean', default: false },
      hooks: { type: 'boolean', default: false },
      yes: { type: 'boolean', short: 'y', default: false },
      help: { type: 'boolean', short: 'h', default: false },
      version: { type: 'boolean', short: 'v', default: false },
    },
  });
  const cmd = positionals[0] && positionals[0] !== 'init' ? positionals[0] : 'install';
  return { cmd, values };
}

export function parseAgentSelection(input) {
  const cleaned = (input ?? '').trim().toLowerCase();
  if (!cleaned || cleaned === 'all' || cleaned === '*') return AGENTS.map((a) => a.id);
  const tokens = cleaned.split(/[\s,]+/).filter(Boolean);
  const chosen = new Set();
  for (const token of tokens) {
    if (/^\d+$/.test(token)) {
      const agent = AGENTS[Number(token) - 1];
      if (!agent) return null;
      chosen.add(agent.id);
      continue;
    }
    const byId = AGENTS.find((a) => a.id === token || a.id.startsWith(token));
    if (!byId) return null;
    chosen.add(byId.id);
  }
  return chosen.size ? [...chosen] : null;
}

function resolveAgentIdsFromFlags(values) {
  if (values.all) return AGENTS.map((a) => a.id);
  if (values.agents) {
    const parsed = parseAgentSelection(values.agents);
    if (!parsed) {
      console.error(`Invalid --agents value: "${values.agents}". Use "all" or any of: ${AGENTS.map((a) => a.id).join(', ')}`);
      process.exitCode = 1;
      return null;
    }
    return parsed;
  }
  return null;
}

function printResult(action, result) {
  if (action === 'install') {
    console.log(`\nInstalled hybrid-forge v${result.version} (${result.scope}).\n`);
    console.log('Skills installed to:');
    for (const s of result.skillsDirs) {
      console.log(`  - ${s.dir} (${s.skills.length} skills)`);
    }
    if (result.ruleFiles.length) {
      console.log('Spotlight rules added (your existing rules outside markers were kept):');
      for (const f of result.ruleFiles) console.log(`  - ${f}`);
    }
    for (const b of result.backups) {
      console.log(`Backed up existing non-hybrid skill "${b.skill}" to ${b.backupPath}`);
    }
    for (const s of result.removedStale) {
      console.log(`Removed outdated hybrid-forge skill folder from an older version: ${s}`);
    }
    if (result.hookFiles?.length) {
      console.log('Self-improvement hooks active in: ' + result.hookFiles.join(', '));
    }
    console.log('\nNext: start a NEW chat in your agent and type /braining with any idea (or just say what you want to build).');
  } else {
    console.log(`\nRemoved ${result.removedSkillDirs.length} skill folder(s) and cleaned ${result.cleanedRuleFiles.length} rules file(s).`);
    if (result.cleanedHookFiles?.length) console.log('Removed our hooks from: ' + result.cleanedHookFiles.join(', '));
    console.log('Any pre-existing skills backed up earlier remain in .hybrid-forge-backup folders.');
    console.log('Next: start a new chat if you reinstall.');
  }
}

async function runInteractive(values) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    console.log('hybrid-forge — forge one workflow from the best skills.\n');
    console.log('Pick which agents to install into (type numbers like "1 3", names, or "all"):');
    AGENTS.forEach((a, i) => {
      console.log(`  ${i + 1}. ${a.label} — ${a.hint}`);
    });

    let agentIds = null;
    while (!agentIds) {
      const answer = await rl.question('Agents [all]: ');
      agentIds = parseAgentSelection(answer);
      if (!agentIds) console.log('  Did not recognize that selection. Example: 1 3, claude-code,cursor, or all.');
    }

    let scope = values.project ? 'project' : values.global ? 'global' : null;
    if (!scope) {
      const scopeAnswer = (await rl.question('Install globally (all projects) or this project only? [global]: ')).trim().toLowerCase();
      scope = scopeAnswer.startsWith('p') || scopeAnswer === '2' ? 'project' : 'global';
    }

    let includeRules = !values['no-rules'];
    if (includeRules) {
      const rulesAnswer = (await rl.question('Enable always-on spotlight rules (clear output + clean root)? [Y/n]: ')).trim().toLowerCase();
      includeRules = !(rulesAnswer === 'n' || rulesAnswer === 'no');
    }
    let includeHooks = !values['no-hooks'];
    if (agentIds.includes('claude-code') && !values.hooks && !values['no-hooks']) {
      const hAns = (await rl.question('Enable automatic self-improvement hooks (zero-token scripts)? [Y/n]: ')).trim().toLowerCase();
      includeHooks = !(hAns === 'n' || hAns === 'no');
    }
    return { agentIds, scope, includeRules, includeHooks };
  } finally {
    rl.close();
  }
}

export async function main(argv = process.argv.slice(2)) {
  const { cmd, values } = parseCli(argv);

  if (values.help) {
    console.log(HELP);
    return 0;
  }
  if (values.version) {
    console.log(getPackageVersion());
    return 0;
  }

  const homeDir = process.env.HOME || os.homedir();
  const projectDir = process.cwd();

  if (cmd === 'status') {
    const scope = values.project ? 'project' : 'global';
    const rows = getStatus({ scope, homeDir, projectDir });
    console.log(`\nhybrid-forge status (${scope} scope):\n`);
    for (const r of rows) {
      console.log(`  ${r.status.padEnd(13)} ${r.label.padEnd(21)} skills ${r.installedCount}/${r.expectedCount}, rules ${r.rulesPresent ? 'yes' : 'no'} — ${r.skillsDir}`);
    }
    console.log('');
    return 0;
  }

  if (cmd === 'uninstall') {
    const scope = values.project ? 'project' : 'global';
    const flagIds = resolveAgentIdsFromFlags(values);
    if (process.exitCode === 1) return 1;
    const agentIds = flagIds ?? AGENTS.map((a) => a.id);
    const result = uninstall({ scope, homeDir, projectDir, agentIds });
    printResult('uninstall', result);
    return 0;
  }

  if (cmd !== 'install') {
    console.error(`Unknown command "${cmd}". Run --help for usage.`);
    return 1;
  }

  let plan;
  const flagAgentIds = resolveAgentIdsFromFlags(values);
  if (values['agents'] && flagAgentIds === null && process.exitCode === 1) return 1;

  const nonInteractive = values.yes || !process.stdin.isTTY;
  if (nonInteractive) {
    const ids = flagAgentIds ?? AGENTS.map((a) => a.id);
    plan = {
      agentIds: ids,
      scope: values.project ? 'project' : 'global',
      includeRules: !values['no-rules'],
      includeHooks: !values['no-hooks'] && (values.hooks || ids.includes('claude-code')),
    };
  } else {
    const interactive = await runInteractive(values);
    plan = flagAgentIds
      ? { ...interactive, agentIds: flagAgentIds, includeHooks: !values['no-hooks'] && (values.hooks || flagAgentIds.includes('claude-code')) }
      : interactive;
  }

  const result = install({
    agentIds: plan.agentIds,
    scope: plan.scope,
    homeDir,
    projectDir,
    includeRules: plan.includeRules,
    includeHooks: plan.includeHooks,
  });
  printResult('install', result);
  return 0;
}

// Run when executed directly (not imported by tests)
if (process.argv[1] && (() => {
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(new URL(import.meta.url));
  } catch {
    return false;
  }
})()) {
  main().then((code) => {
    if (code) process.exitCode = code;
  }).catch((err) => {
    console.error(`hybrid-forge failed: ${err.message}`);
    process.exitCode = 1;
  });
}
