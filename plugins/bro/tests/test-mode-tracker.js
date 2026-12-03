// The UserPromptSubmit hook that runs /unslop commands, toggles, aliases, and the per-turn reminder, hooks/unslop-mode-tracker.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { loadReminder, HOOK_OUTPUT_CAP } = require('../hooks/unslop-payload');
const { hookEnv } = require('./hook-env');

const HOOK = path.join(__dirname, '..', 'hooks', 'unslop-mode-tracker.js');

// Runs the hook in temp folders with the unslop flag on.
function submit(prompt) {
  const t = hookEnv();
  try {
    fs.writeFileSync(t.flagPath, 'full');
    delete t.env.UNSLOP_REMINDER;
    const r = spawnSync(process.execPath, [HOOK], {
      input: JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt }),
      env: t.env,
      encoding: 'utf8',
    });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
  } finally {
    t.cleanup();
  }
}

test('a user prompt gets the per-turn reminder', () => {
  const out = JSON.parse(submit('fix the README'));
  assert.equal(out.hookSpecificOutput.hookEventName, 'UserPromptSubmit');
  assert.ok(out.hookSpecificOutput.additionalContext.includes(loadReminder()));
});

test('a <task-notification> turn gets no additional context', () => {
  const note = '<task-notification>\n<task-id>x</task-id>\n</task-notification>';
  assert.equal(submit(note), '');
  assert.equal(submit(`  \n${note}`), '');
});

// Claude Code persists a longer hook output and shows the model only a preview,
// which would cut off the render block that commands/unslop.md prints.
test('the /unslop refresh emission carries the reminder once and stays under the hook output cap', () => {
  const ctx = JSON.parse(submit('/unslop refresh')).hookSpecificOutput.additionalContext;
  assert.ok(ctx.includes('UNSLOP_RENDER_BEGIN'), 'no render block');
  assert.equal(ctx.split(loadReminder()).length - 1, 1, 'the every-turn section appears more than once');
  assert.ok(ctx.length < HOOK_OUTPUT_CAP, `refresh emission is ${ctx.length} chars, cap is ${HOOK_OUTPUT_CAP}`);
});

test('a typed toggle confirms the new mode', () => {
  const off = JSON.parse(submit('stop unslop')).hookSpecificOutput.additionalContext;
  assert.match(off, /UNSLOP_RENDER_BEGIN\nunslop mode: off\nUNSLOP_RENDER_END/);
  assert.ok(!off.includes(loadReminder()), 'the reminder follows a prompt that turned the mode off');
  const on = JSON.parse(submit('activate unslop')).hookSpecificOutput.additionalContext;
  assert.match(on, /UNSLOP_RENDER_BEGIN\nunslop mode: on\nUNSLOP_RENDER_END/);
});
