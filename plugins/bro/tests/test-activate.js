// The two SessionStart hooks: hooks/unslop-activate.js writes the flag and injects the voice, and hooks/unslop-examples.js injects the examples.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { hookEnv, sha256 } = require('./hook-env');

const HOOK = path.join(__dirname, '..', 'hooks', 'unslop-activate.js');

function activate(env) {
  const r = spawnSync(process.execPath, [HOOK], {
    input: JSON.stringify({ hook_event_name: 'SessionStart' }),
    env,
    encoding: 'utf8',
  });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(r.stdout.startsWith('# Voice'), 'no voice payload on stdout');
}

test('the flag lands in CLAUDE_PLUGIN_DATA and leaves the git repo clean', () => {
  const t = hookEnv();
  try {
    const git = args => spawnSync('git', args, { cwd: t.project, env: t.env, encoding: 'utf8' });
    assert.equal(git(['init', '-q']).status, 0);
    activate(t.env);
    const flag = path.join(t.data, sha256(path.resolve(t.project)));
    assert.equal(fs.readFileSync(flag, 'utf8'), 'full');
    const status = git(['status', '--short']);
    assert.equal(status.status, 0, status.stderr);
    assert.equal(status.stdout, '');
  } finally {
    t.cleanup();
  }
});

test('without CLAUDE_PLUGIN_DATA the flag lands under HOME/.claude/unslop', () => {
  const t = hookEnv();
  try {
    delete t.env.CLAUDE_PLUGIN_DATA;
    activate(t.env);
    const flag = path.join(t.home, '.claude', 'unslop', sha256(path.resolve(t.project)));
    assert.equal(fs.readFileSync(flag, 'utf8'), 'full');
    assert.deepEqual(fs.readdirSync(t.data), []);
  } finally {
    t.cleanup();
  }
});

const EXAMPLES = path.join(__dirname, '..', 'hooks', 'unslop-examples.js');

// Runs one SessionStart hook with the given source and returns its stdout.
function start(hook, env, source) {
  const r = spawnSync(process.execPath, [hook], {
    input: JSON.stringify({ hook_event_name: 'SessionStart', source }),
    env,
    encoding: 'utf8',
  });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
}

test('a new or resumed session turns the mode on and gets the voice and the examples', () => {
  const t = hookEnv();
  try {
    for (const source of ['startup', 'resume']) {
      fs.rmSync(t.flagPath, { force: true });
      assert.ok(start(EXAMPLES, t.env, source).length > 0, `no examples on ${source}`);
      assert.ok(start(HOOK, t.env, source).startsWith('# Voice'), `no voice on ${source}`);
      assert.equal(fs.readFileSync(t.flagPath, 'utf8'), 'full');
    }
  } finally {
    t.cleanup();
  }
});

test('after /clear or a compaction, a mode the user turned off stays off', () => {
  const t = hookEnv();
  try {
    for (const source of ['clear', 'compact']) {
      assert.equal(start(HOOK, t.env, source), '');
      assert.equal(start(EXAMPLES, t.env, source), '');
      assert.equal(fs.existsSync(t.flagPath), false);
    }
  } finally {
    t.cleanup();
  }
});

test('after /clear or a compaction, a mode that is on gets the voice and the examples again', () => {
  const t = hookEnv();
  try {
    fs.writeFileSync(t.flagPath, 'full');
    for (const source of ['clear', 'compact']) {
      assert.ok(start(HOOK, t.env, source).startsWith('# Voice'), `no voice on ${source}`);
      assert.ok(start(EXAMPLES, t.env, source).length > 0, `no examples on ${source}`);
    }
  } finally {
    t.cleanup();
  }
});
