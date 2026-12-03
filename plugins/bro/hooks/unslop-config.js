#!/usr/bin/env node
// unslop — minimal symlink-safe flag I/O for activate + mode-tracker hooks.
//
// Hardcoded full mode: only valid value written/read is "full". The flag is a
// best-effort signal for any external reader; the activation ruleset is
// emitted from unslop-activate.js directly.
//
// The flag is per project and lives outside the project, so it never shows up
// in git. The project folder comes from CLAUDE_PROJECT_DIR, then the hook
// payload's workspace.project_dir, then the payload's cwd. The file is named
// by the sha256 hex of that folder's resolved path and sits in
// CLAUDE_PLUGIN_DATA, the data folder Claude Code gives this plugin and
// deletes on uninstall, or in ~/.claude/unslop/ when that variable is unset.

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const VALID_MODES = ['full'];
const MAX_FLAG_BYTES = 64;

// Symlink-safe atomic flag write.
//
// When the parent directory is a symlink (legitimate pattern: ~/.claude
// symlinked to another drive or shared config dir), resolves through to the
// real path and verifies ownership on Unix (uid match). This allows e.g.
//   ln -s /opt/shared-claude-config ~/.claude
// while still refusing attacker-planted symlinks pointing to dirs owned by
// another user. On Windows, falls back to verifying the resolved path lives
// under the user's home directory.
//
// The flag file itself must never be a symlink — that's the actual clobber
// vector.
//
// Silent-fails on any filesystem error — the flag is best-effort.
function safeWriteFlag(flagPath, content) {
  try {
    const flagDir = path.dirname(flagPath);
    fs.mkdirSync(flagDir, { recursive: true });

    let realFlagDir;
    try {
      const lstat = fs.lstatSync(flagDir);
      if (lstat.isSymbolicLink()) {
        realFlagDir = fs.realpathSync(flagDir);
        const realStat = fs.statSync(realFlagDir);
        if (!realStat.isDirectory()) return;
        if (typeof process.getuid === 'function') {
          if (realStat.uid !== process.getuid()) return;
        } else {
          const home = os.homedir();
          const normalizedReal = path.resolve(realFlagDir);
          const normalizedHome = path.resolve(home);
          if (!normalizedReal.toLowerCase().startsWith(normalizedHome.toLowerCase() + path.sep) &&
              normalizedReal.toLowerCase() !== normalizedHome.toLowerCase()) {
            return;
          }
        }
      } else {
        realFlagDir = flagDir;
      }
    } catch (e) {
      return;
    }

    const realFlagPath = path.join(realFlagDir, path.basename(flagPath));
    try {
      if (fs.lstatSync(realFlagPath).isSymbolicLink()) return;
    } catch (e) {
      if (e.code !== 'ENOENT') return;
    }

    const tempPath = path.join(realFlagDir, `.unslop-active.${process.pid}.${Date.now()}`);
    const O_NOFOLLOW = typeof fs.constants.O_NOFOLLOW === 'number' ? fs.constants.O_NOFOLLOW : 0;
    const flags = fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | O_NOFOLLOW;
    let fd;
    try {
      fd = fs.openSync(tempPath, flags, 0o600);
      fs.writeSync(fd, String(content));
      try { fs.fchmodSync(fd, 0o600); } catch (e) { /* best-effort on Windows */ }
    } finally {
      if (fd !== undefined) fs.closeSync(fd);
    }
    fs.renameSync(tempPath, realFlagPath);
  } catch (e) {
    // Silent fail
  }
}

// Symlink-safe, size-capped, whitelist-validated flag read. Returns null on
// any anomaly so callers never inject untrusted bytes into model context.
function readFlag(flagPath) {
  try {
    let st;
    try {
      st = fs.lstatSync(flagPath);
    } catch (e) {
      return null;
    }
    if (st.isSymbolicLink() || !st.isFile()) return null;
    if (st.size > MAX_FLAG_BYTES) return null;

    const O_NOFOLLOW = typeof fs.constants.O_NOFOLLOW === 'number' ? fs.constants.O_NOFOLLOW : 0;
    const flags = fs.constants.O_RDONLY | O_NOFOLLOW;
    let fd;
    let out;
    try {
      fd = fs.openSync(flagPath, flags);
      const buf = Buffer.alloc(MAX_FLAG_BYTES);
      const n = fs.readSync(fd, buf, 0, MAX_FLAG_BYTES, 0);
      out = buf.slice(0, n).toString('utf8');
    } finally {
      if (fd !== undefined) fs.closeSync(fd);
    }

    const raw = out.trim().toLowerCase();
    if (!VALID_MODES.includes(raw)) return null;
    return raw;
  } catch (e) {
    return null;
  }
}

function resolveProjectDir(payload) {
  const data = payload || {};
  return process.env.CLAUDE_PROJECT_DIR
    || (data.workspace && data.workspace.project_dir)
    || data.cwd
    || '.';
}

function getFlagPath(payload) {
  const folder = process.env.CLAUDE_PLUGIN_DATA || path.join(os.homedir(), '.claude', 'unslop');
  const project = path.resolve(resolveProjectDir(payload));
  return path.join(folder, crypto.createHash('sha256').update(project).digest('hex'));
}

// SessionStart also fires after /clear and after a compaction, inside a
// session that is already running. A mode the user turned off stays off
// there. Only a session that starts or resumes turns it back on.
const CONTINUED = ['clear', 'compact'];

function keepsOff(payload) {
  return CONTINUED.includes((payload || {}).source) && !readFlag(getFlagPath(payload));
}

module.exports = { VALID_MODES, safeWriteFlag, readFlag, resolveProjectDir, getFlagPath, keepsOff };
