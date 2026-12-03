#!/usr/bin/env node
// unslop — Claude Code SessionStart activation hook.
//
// On-by-default full mode (toggle via /unslop on and /unslop off in the
// mode-tracker hook). Writes the per-project flag in the plugin's data folder
// (see getFlagPath in unslop-config.js) and emits the instruction payload (see
// unslop-payload.js) to stdout. Claude Code injects SessionStart hook stdout as
// hidden system context, so the model holds the rules in ai-docs/voice.md and
// the toggle line from the first turn and never has to read a file.
//
// After /clear or a compaction it leaves a mode the user turned off alone and
// emits nothing (see keepsOff in unslop-config.js).

const { safeWriteFlag, getFlagPath, keepsOff } = require('./unslop-config');
const { buildPayload } = require('./unslop-payload');

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  let payload = {};
  try { payload = JSON.parse(input); } catch (e) { /* flag falls back to cwd */ }
  if (keepsOff(payload)) return;
  safeWriteFlag(getFlagPath(payload), 'full');
  process.stdout.write(buildPayload());
});
