// The symlink-safe flag read and write the hooks share, hooks/unslop-config.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readFlag, safeWriteFlag } = require('../hooks/unslop-config');

// Runs fn with a fresh temp folder and removes it afterwards.
function inTemp(fn) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'unslop-config-'));
  try {
    fn(root);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

test('readFlag returns full for a regular file holding full', () => {
  inTemp(root => {
    const flag = path.join(root, 'flag');
    fs.writeFileSync(flag, 'full');
    assert.equal(readFlag(flag), 'full');
  });
});

test('readFlag returns null for a missing file, a symlink, an oversized file, and another word', () => {
  inTemp(root => {
    assert.equal(readFlag(path.join(root, 'missing')), null);

    const target = path.join(root, 'target');
    fs.writeFileSync(target, 'full');
    const link = path.join(root, 'link');
    fs.symlinkSync(target, link);
    assert.equal(readFlag(link), null);

    const big = path.join(root, 'big');
    fs.writeFileSync(big, 'full' + ' '.repeat(64));
    assert.equal(readFlag(big), null);

    const other = path.join(root, 'other');
    fs.writeFileSync(other, 'lite');
    assert.equal(readFlag(other), null);
  });
});

test('safeWriteFlag writes full to a new path and creates the missing parent folder', () => {
  inTemp(root => {
    const flag = path.join(root, 'missing', 'flag');
    safeWriteFlag(flag, 'full');
    assert.equal(fs.readFileSync(flag, 'utf8'), 'full');
  });
});

test('safeWriteFlag leaves the target alone when the flag path is a symlink', () => {
  inTemp(root => {
    const other = path.join(root, 'other');
    fs.writeFileSync(other, 'keep me');
    const flag = path.join(root, 'flag');
    fs.symlinkSync(other, flag);
    safeWriteFlag(flag, 'full');
    assert.equal(fs.readFileSync(other, 'utf8'), 'keep me');
    assert.ok(fs.lstatSync(flag).isSymbolicLink());
  });
});
