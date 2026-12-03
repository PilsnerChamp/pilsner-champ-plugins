// The PostToolUse typography lint for markdown edits, hooks/unslop-md-lint.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { lintMarkdown, isTitleCaseHeading, shouldLint } = require('../hooks/unslop-md-lint');
const { hookEnv } = require('./hook-env');

const HOOK = path.join(__dirname, '..', 'hooks', 'unslop-md-lint.js');

// Writes text to a temp .md file, runs the hook on a PostToolUse payload that
// names it, and returns { file, status, stdout }. The unslop flag is on
// unless flag is false.
function lintFile(text, { flag = true } = {}) {
  const t = hookEnv();
  try {
    if (flag) fs.writeFileSync(t.flagPath, 'full');
    const file = path.join(t.project, 'notes.md');
    fs.writeFileSync(file, text);
    const input = JSON.stringify({
      hook_event_name: 'PostToolUse', tool_name: 'Write', tool_input: { file_path: file },
    });
    const r = spawnSync(process.execPath, [HOOK], { input, env: t.env, encoding: 'utf8' });
    return { file, status: r.status, stdout: r.stdout };
  } finally {
    t.cleanup();
  }
}

const kinds = hits => hits.map(h => h.kind);

test('em dash, en dash, curly quotes, and arrows in prose are hits', () => {
  const hits = lintMarkdown([
    'Talk to the server — all via the CLI.',
    'Pages 1–5 cover setup.',
    'He said “fine”.',
    'Select a project → run the query.',
    'Select a project -> run the query.',
  ].join('\n'));
  assert.deepEqual(kinds(hits), ['em dash', 'en dash', 'curly quote', 'arrow', 'arrow']);
  assert.deepEqual(hits.map(h => h.line), [1, 2, 3, 4, 5]);
});

test('fenced code, inline code, blockquotes, and html comments are ignored', () => {
  const hits = lintMarkdown([
    '```bash',
    'tool list — all → done',
    '```',
    'Run `a → b` to see it.',
    '> Before: fresh object — not unique to styles.',
    '<!-- — maintainers only -->',
    'Plain line.',
  ].join('\n'));
  assert.deepEqual(hits, []);
});

test('line numbers survive stripping', () => {
  const hits = lintMarkdown('```\nx\n```\n\nafter — fence');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].line, 5);
});

test('title-case headings are hits, sentence case and proper nouns are not', () => {
  assert.equal(isTitleCaseHeading('Create Project'), true);
  assert.equal(isTitleCaseHeading('Tags and Labels'), true);
  assert.equal(isTitleCaseHeading('CLI Patterns'), true);
  assert.equal(isTitleCaseHeading('Project selection'), false);
  assert.equal(isTitleCaseHeading('Export to Google Docs or Sheets'), false);
  assert.equal(isTitleCaseHeading('Claude Code'), false);
  assert.equal(isTitleCaseHeading('WSL2 setup, once per machine'), false);
  assert.equal(isTitleCaseHeading('Multiple Google accounts'), false);
  assert.equal(isTitleCaseHeading('Common errors'), false);
  assert.equal(isTitleCaseHeading('API'), false);
});

test('a title-case heading reports its line', () => {
  const hits = lintMarkdown('# Purpose\n\n### Manage Sources\n\ntext');
  assert.deepEqual(kinds(hits), ['title-case heading']);
  assert.equal(hits[0].line, 3);
});

test('the off marker silences the whole file', () => {
  assert.deepEqual(lintMarkdown('<!-- unslop-lint: off -->\n\nem — dash'), []);
});

test('only markdown outside the plugin ai-docs is linted', () => {
  assert.equal(shouldLint('/repo/docs/guide/SKILL.md'), true);
  assert.equal(shouldLint('/repo/README.mdx'), true);
  assert.equal(shouldLint('/repo/ai-docs/notes.md'), true);
  assert.equal(shouldLint(path.join(__dirname, '..', 'ai-docs', 'voice.md')), false);
  assert.equal(shouldLint('/repo/src/index.js'), false);
  assert.equal(shouldLint(undefined), false);
});

test('the hook reports an em dash in an edited file as PostToolUse context', () => {
  const r = lintFile('The cache is warm — mostly.\n');
  assert.equal(r.status, 0);
  const out = JSON.parse(r.stdout);
  assert.equal(out.hookSpecificOutput.hookEventName, 'PostToolUse');
  const context = out.hookSpecificOutput.additionalContext;
  assert.ok(context.includes(r.file), context);
  assert.ok(context.includes('line 1: em dash'), context);
});

test('the hook prints nothing for a clean file', () => {
  const r = lintFile('The cache is warm.\n');
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
});

test('the hook prints nothing while the mode is off', () => {
  const r = lintFile('The cache is warm — mostly.\n', { flag: false });
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
});
