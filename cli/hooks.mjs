import fs from 'node:fs';
import path from 'node:path';

export const HOOK_MARKER = 'evolve-hook.mjs';
export const SAFETY_MARKER = 'safety-shield.mjs';
const ALL_MARKERS = [HOOK_MARKER, SAFETY_MARKER];

export function buildHookCommand(evolvingSkillDir, scriptName = HOOK_MARKER) {
  return `node "${path.join(evolvingSkillDir, 'scripts', scriptName)}"`;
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
    const kept = inner.filter((h) => !ALL_MARKERS.some((m) => String(h?.command ?? '').includes(m)));
    if (kept.length > 0) result.push({ ...group, hooks: kept });
  }
  return result;
}

export function installClaudeHooks({ settingsPath, evolvingSkillDir }) {
  const settings = readSettings(settingsPath);
  settings.hooks = settings.hooks && typeof settings.hooks === 'object' ? settings.hooks : {};

  const specs = [
    { event: 'PreToolUse', matcher: 'Bash|Read|Edit|Write|MultiEdit', script: SAFETY_MARKER, timeout: 5 },
    { event: 'PreToolUse', matcher: 'Bash', script: HOOK_MARKER, timeout: 10 },
    { event: 'PostToolUse', matcher: 'Bash', script: HOOK_MARKER, timeout: 10 },
    { event: 'UserPromptSubmit', script: HOOK_MARKER, timeout: 10 },
    { event: 'SessionStart', script: HOOK_MARKER, timeout: 10 },
  ];

  // Strip all our hook entries first so PreToolUse groups merge cleanly without duplicates
  for (const event of new Set(specs.map((s) => s.event))) {
    settings.hooks[event] = stripOurHooks(settings.hooks[event]);
  }

  for (const { event, matcher, script, timeout } of specs) {
    const command = buildHookCommand(evolvingSkillDir, script);
    const group = { hooks: [{ type: 'command', command, timeout }] };
    if (matcher) group.matcher = matcher;
    settings.hooks[event].push(group);
  }

  writeJsonAtomic(settingsPath, settings);
  return settingsPath;
}

export function removeClaudeHooks({ settingsPath }) {
  if (!fs.existsSync(settingsPath)) return false;
  const raw = fs.readFileSync(settingsPath, 'utf8');
  if (!ALL_MARKERS.some((m) => raw.includes(m))) return false;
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
