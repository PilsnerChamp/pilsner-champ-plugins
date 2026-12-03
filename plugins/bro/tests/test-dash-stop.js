// The Stop hook that sends a dashed reply back, hooks/unslop-dash-stop.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { hookEnv } = require('./hook-env');

const HOOK = path.join(__dirname, '..', 'hooks', 'unslop-dash-stop.js');

// Runs the hook with a raw stdin string in temp folders, with the unslop flag
// on unless flag is false.
function stop(input, { flag = true } = {}) {
  const t = hookEnv();
  try {
    if (flag) fs.writeFileSync(t.flagPath, 'full');
    const r = spawnSync(process.execPath, [HOOK], { input, env: t.env, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
  } finally {
    t.cleanup();
  }
}

function payload(message, extra = {}) {
  return JSON.stringify({ hook_event_name: 'Stop', last_assistant_message: message, ...extra });
}

test('an em dash and an en dash in prose get a block that names the count', () => {
  const out = JSON.parse(stop(payload('The cache is warm — mostly. Pages 3–5 load fast.')));
  assert.equal(out.decision, 'block');
  assert.ok(out.reason.includes('2 em or en dashes'), out.reason);
});

test('dashes only in fenced or inline code get no output', () => {
  const message = 'Run `a — b` first.\n\n```\nx = 1 – 2\n```\n\nThat is all.';
  assert.equal(stop(payload(message)), '');
});

test('stop_hook_active gets no output', () => {
  assert.equal(stop(payload('Warm — mostly.', { stop_hook_active: true })), '');
});

test('a missing flag gets no output', () => {
  assert.equal(stop(payload('Warm — mostly.'), { flag: false }), '');
});

test('malformed JSON exits 0 with no output', () => {
  assert.equal(stop('{not json'), '');
});
