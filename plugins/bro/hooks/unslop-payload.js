#!/usr/bin/env node
// unslop — the instruction payload, shared by the SessionStart hook and
// `/unslop refresh`, so a refresh re-emits exactly what a fresh session gets.
//
// The rules live in one file, ai-docs/voice.md. The payload is that file
// whole, followed by the toggle line, which stays in code because it names
// the verbs the command router understands. The per-turn reminder is the
// "## Every turn" section of the same file, so its words have one home.
// A missing or unreadable file yields an empty payload; the unit test in
// tests/test-payload.js guards the file's shape.

const fs = require('fs');
const path = require('path');

const VOICE_PATH = path.join(__dirname, '..', 'ai-docs', 'voice.md');
const EXAMPLES_PATH = path.join(__dirname, '..', 'ai-docs', 'voice-examples.md');
const REMINDER_HEADING = '## Every turn';
// Claude Code saves any hook output longer than 10000 characters to a file
// and gives the model a 2000-character preview plus the path, as its hooks
// reference says. Every emitted payload must stay under this.
const HOOK_OUTPUT_CAP = 10000;

const TOGGLES =
  '`/unslop off`, "stop unslop", and "normal mode" turn it off. `/unslop on` turns it back on. `/unslop` lists the prompt aliases. `/unslop refresh` re-emits these instructions.';

function loadVoice() {
  try { return fs.readFileSync(VOICE_PATH, 'utf8').trim(); } catch (e) { return ''; }
}

// The examples are a second SessionStart block (unslop-examples.js), not part
// of the payload, so rules and examples each stay under HOOK_OUTPUT_CAP.
function loadExamples() {
  try { return fs.readFileSync(EXAMPLES_PATH, 'utf8').trim(); } catch (e) { return ''; }
}

// The text under "## Every turn" up to the next heading or end of file.
function loadReminder() {
  const text = loadVoice();
  const start = text.indexOf(REMINDER_HEADING);
  if (start < 0) return '';
  const body = text.slice(start + REMINDER_HEADING.length);
  const next = body.search(/^#{1,6}\s/m);
  return (next < 0 ? body : body.slice(0, next)).trim();
}

function buildPayload() {
  return [loadVoice(), TOGGLES].filter(Boolean).join('\n\n');
}

module.exports = { VOICE_PATH, EXAMPLES_PATH, REMINDER_HEADING, HOOK_OUTPUT_CAP, TOGGLES, loadVoice, loadExamples, loadReminder, buildPayload };
