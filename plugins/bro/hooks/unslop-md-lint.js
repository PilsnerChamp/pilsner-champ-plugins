#!/usr/bin/env node
// unslop — PostToolUse typography lint for markdown edits.
//
// Fires after Edit and Write on *.md and *.mdx files and reports the
// mechanical tells the model misses at the end of a long file: em and en
// dashes, curly quotes, arrows, and title-case headings. Prose only: fenced
// code, inline code, blockquotes, and HTML comments are stripped first.
//
// Informational by design. The warning tells the model to fix hits only in
// files it was asked to edit, because a PostToolUse note is a stimulus and the
// model will otherwise start "fixing" files nobody asked it to touch.
//
// Vocabulary is deliberately not linted: harness, surface, landscape,
// primitive, and vector are all legitimate technical words in a codebase.
//
// Runs only while unslop mode is on. Skips: the plugin's own ai-docs (voice.md
// lists every tell on purpose) and any file containing
// "<!-- unslop-lint: off -->". Exit code is always 0.

const fs = require('fs');
const path = require('path');
const { readFlag, getFlagPath } = require('./unslop-config');

const OFF_MARKER = '<!-- unslop-lint: off -->';
const MAX_REPORTED = 12;

// Words that stay capitalized mid-heading without being a title-case tell.
const PROPER = new Set([
  'claude', 'code', 'anthropic', 'opus', 'sonnet', 'haiku', 'fable', 'mythos',
  'google', 'notebooklm', 'drive', 'docs', 'sheets', 'slides', 'github', 'gitlab',
  'wezterm', 'codex', 'openai', 'gpt', 'python', 'node', 'typescript', 'javascript',
  'markdown', 'linux', 'windows', 'macos', 'wsl', 'wsl2', 'docker', 'chromium',
  'chrome', 'firefox', 'playwright', 'react', 'vitest', 'pytest', 'redis', 'sqlite',
  'postgres', 'cloudflare', 'workers', 'base', 'ethereum', 'slack', 'discord',
  'youtube', 'studio', 'plus', 'pro', 'max',
]);

function stripNonProse(text) {
  return text
    .replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, ' '))
    .replace(/^(```|~~~)[\s\S]*?^\1[^\n]*$/gm, m => m.replace(/[^\n]/g, ' '))
    .replace(/`[^`\n]*`/g, m => ' '.repeat(m.length))
    .replace(/^[ \t]*>[^\n]*$/gm, m => ' '.repeat(m.length));
}

function isTitleCaseHeading(heading) {
  const words = heading
    .replace(/[^A-Za-z0-9' -]/g, ' ')
    .split(/\s+/)
    .filter(w => /^[A-Za-z][A-Za-z']*$/.test(w));
  if (words.length < 2) return false;
  const rest = words.slice(1).filter(w => w.length >= 4);
  if (rest.length === 0) return false;
  const allCapitalized = rest.every(w => /^[A-Z]/.test(w));
  if (!allCapitalized) return false;
  const tell = rest.find(w => !(w === w.toUpperCase()) && !PROPER.has(w.toLowerCase()));
  return Boolean(tell);
}

const CHECKS = [
  { kind: 'em dash', re: /—/ },
  { kind: 'en dash', re: /–/ },
  { kind: 'curly quote', re: /[“”‘’]/ },
  { kind: 'arrow', re: /[→←⇒⇐]|->(?=\s)/ },
];

// Returns [{ line, kind, text }]. Pure, for tests.
function lintMarkdown(text) {
  if (text.includes(OFF_MARKER)) return [];
  const hits = [];
  const lines = stripNonProse(text).split('\n');
  lines.forEach((line, i) => {
    for (const c of CHECKS) {
      if (c.re.test(line)) hits.push({ line: i + 1, kind: c.kind, text: line.trim() });
    }
    const h = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    if (h && isTitleCaseHeading(h[1])) {
      hits.push({ line: i + 1, kind: 'title-case heading', text: line.trim() });
    }
  });
  return hits;
}

function formatReport(filePath, hits) {
  const shown = hits.slice(0, MAX_REPORTED).map(h =>
    `  line ${h.line}: ${h.kind}: ${h.text.length > 100 ? h.text.slice(0, 100) + '...' : h.text}`
  );
  const more = hits.length > MAX_REPORTED ? `\n  ...and ${hits.length - MAX_REPORTED} more` : '';
  return [
    `unslop lint (informational) on ${filePath}: ${hits.length} typography hit${hits.length === 1 ? '' : 's'} in prose.`,
    ...shown,
    more,
    'Fix these only if you were asked to edit this file\'s prose. Do not edit files you were not asked to change.',
  ].filter(Boolean).join('\n');
}

// This plugin's own ai-docs folder, wherever the plugin is installed.
const OWN_DOCS = path.join(__dirname, '..', 'ai-docs') + path.sep;

function shouldLint(filePath) {
  if (typeof filePath !== 'string') return false;
  if (!/\.(md|mdx)$/i.test(filePath)) return false;
  if (path.resolve(filePath).startsWith(OWN_DOCS)) return false;
  return true;
}

function main() {
  let input = '';
  process.stdin.on('data', chunk => { input += chunk; });
  process.stdin.on('end', () => {
    try {
      const data = JSON.parse(input || '{}');
      if (!readFlag(getFlagPath(data))) return;
      const filePath = data.tool_input && data.tool_input.file_path;
      if (!shouldLint(filePath)) return;
      const text = fs.readFileSync(filePath, 'utf8');
      const hits = lintMarkdown(text);
      if (!hits.length) return;
      process.stdout.write(JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'PostToolUse',
          additionalContext: formatReport(filePath, hits),
        },
      }));
    } catch (e) {
      // Silent fail: the lint must never break an edit.
    }
  });
}

module.exports = { lintMarkdown, isTitleCaseHeading, stripNonProse, shouldLint, formatReport };

if (require.main === module) main();
