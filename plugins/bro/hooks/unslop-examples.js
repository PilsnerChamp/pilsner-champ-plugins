#!/usr/bin/env node
// unslop — second SessionStart hook: the voice examples.
//
// ai-docs/voice-examples.md is emitted as its own context block beside the
// rules, because Claude Code hands the model a 2000-character preview of any
// single hook output longer than 10000 characters. Two self-contained blocks
// each stay under that cap; see HOOK_OUTPUT_CAP in unslop-payload.js.
//
// Like the rules, the examples are not sent after /clear or a compaction when
// the user turned the mode off (see keepsOff in unslop-config.js).

const { keepsOff } = require('./unslop-config');
const { loadExamples } = require('./unslop-payload');

let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  let payload = {};
  try { payload = JSON.parse(input); } catch (e) { /* counts as a new session */ }
  if (!keepsOff(payload)) process.stdout.write(loadExamples());
});
