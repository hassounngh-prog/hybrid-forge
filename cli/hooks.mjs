import fs from 'node:fs';
import path from 'node:path';

export const HOOK_MARKER = 'evolve-hook.mjs';

export function buildHookCommand(evolvingSkillDir) {
  return `node "${path.join(evolvingSkillDir, 'scripts', 'evolve-hook.mjs')}"`;
}

function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp.${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, filePath);
}

function readSettings(settingsPath) {
  if (!fs.existsSync(settingsPath)) return {};
  const raw = fs.readFileSync(settingsPath, 'utf8');
  if (!raw.trim()) return {};
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error(`Refusing to touch invalid JSON in ${settingsPath}: ${err.message}`);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`Unexpected settings.json shape in ${settingsPath} (expected object)`);
  }
  return parsed;
}

function stripOurHooks(groups) {
  const result = [];
  for (const group of groups ?? []) {
    if (!group || typeof group !== 'object') continue;
    const inner = Array.isArray(group.hooks) ? group.hooks : [];
    const kept = inner.filter((h) => !String(h?.command ?? '').includes(HOOK_MARKER));
    if (kept.length > 0) result.push({ ...group, hooks: kept });
  }
  return result;
}

const HOOK_EVENTS = [
  { event: 'PreToolUse', matcher: 'Bash' },
  { event: 'PostToolUse', matcher: 'Bash' },
  { event: 'UserPromptSubmit' },
  { event: 'SessionStart' },
];

export function installClaudeHooks({ settingsPath, evolvingSkillDir }) {
  const settings = readSettings(settingsPath);
  settings.hooks = settings.hooks && typeof settings.hooks === 'object' ? settings.hooks : {};
  const command = buildHookCommand(evolvingSkillDir);

  for (const { event, matcher } of HOOK_EVENTS) {
    const cleaned = stripOurHooks(settings.hooks[event]);
    const group = { hooks: [{ type: 'command', command, timeout: 10 }] };
    if (matcher) group.matcher = matcher;
    cleaned.push(group);
    settings.hooks[event] = cleaned;
  }

  writeJsonAtomic(settingsPath, settings);
  return settingsPath;
}

export function removeClaudeHooks({ settingsPath }) {
  if (!fs.existsSync(settingsPath)) return false;
  const raw = fs.readFileSync(settingsPath, 'utf8');
  if (!raw.includes(HOOK_MARKER)) return false;
  const settings = readSettings(settingsPath);
  if (!settings.hooks || typeof settings.hooks !== 'object') return false;

  for (const event of Object.keys(settings.hooks)) {
    const cleaned = stripOurHooks(settings.hooks[event]);
    if (cleaned.length === 0) delete settings.hooks[event];
    else settings.hooks[event] = cleaned;
  }
  if (Object.keys(settings.hooks).length === 0) delete settings.hooks;
  writeJsonAtomic(settingsPath, settings);
  return true;
}
