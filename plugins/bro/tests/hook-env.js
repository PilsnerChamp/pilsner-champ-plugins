// Temp folders for one hook run, so no test writes under the real HOME or the
// real plugin data folder. Not a test file: `node --test "tests/test-*.js"`
// does not pick it up.
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

// Returns { root, home, data, project, env, flagPath, cleanup }. env is the
// caller's environment with HOME, CLAUDE_PLUGIN_DATA, and CLAUDE_PROJECT_DIR
// pointed at the temp folders, and flagPath is where the hooks put the flag.
function hookEnv() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'unslop-test-'));
  const home = path.join(root, 'home');
  const data = path.join(root, 'data');
  const project = path.join(root, 'project');
  for (const dir of [home, data, project]) fs.mkdirSync(dir);
  const env = { ...process.env, HOME: home, CLAUDE_PLUGIN_DATA: data, CLAUDE_PROJECT_DIR: project };
  return {
    root, home, data, project, env,
    flagPath: path.join(data, sha256(path.resolve(project))),
    cleanup: () => fs.rmSync(root, { recursive: true, force: true }),
  };
}

module.exports = { hookEnv, sha256 };
