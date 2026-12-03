// The doctor script that checks for Node 22 or newer on PATH, tools/doctor.sh.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const DOCTOR = path.join(__dirname, '..', 'tools', 'doctor.sh');
// An absolute bash, so the script still runs when PATH is empty.
const BASH = spawnSync('bash', ['-c', 'echo "$BASH"'], { encoding: 'utf8' }).stdout.trim();

function doctor(PATH) {
  const r = spawnSync(BASH, [DOCTOR], { env: { PATH }, encoding: 'utf8' });
  return { status: r.status, lines: r.stdout.trim().split('\n') };
}

test('a node of 22 or newer on PATH passes', () => {
  const r = doctor(path.dirname(process.execPath));
  assert.equal(r.status, 0);
  assert.deepEqual(r.lines, [`pass: node ${process.version}`]);
});

test('no node on PATH fails and names the minimum', () => {
  const r = doctor('');
  assert.equal(r.status, 1);
  assert.equal(r.lines.length, 1);
  assert.match(r.lines[0], /^fail: .*Node 22/);
});

test('a node older than 22 fails and names the minimum', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'unslop-doctor-'));
  try {
    fs.writeFileSync(path.join(dir, 'node'), '#!/bin/sh\necho v20.0.0\n', { mode: 0o755 });
    const r = doctor(dir);
    assert.equal(r.status, 1);
    assert.equal(r.lines.length, 1);
    assert.match(r.lines[0], /^fail: node v20\.0\.0 .*Node 22/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
