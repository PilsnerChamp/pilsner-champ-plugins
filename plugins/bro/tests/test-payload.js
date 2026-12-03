// The voice payload the hooks inject, hooks/unslop-payload.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadVoice, loadExamples, loadReminder, buildPayload, REMINDER_HEADING, TOGGLES, HOOK_OUTPUT_CAP } = require('../hooks/unslop-payload');

test('voice.md carries the heading loadReminder reads, and the reminder is not empty', () => {
  assert.ok(loadVoice().includes(`\n${REMINDER_HEADING}\n`), `missing ${REMINDER_HEADING}`);
  assert.ok(loadReminder().length > 0, 'reminder section is empty');
});

test('the payload is the voice file then the toggle line', () => {
  const payload = buildPayload();
  assert.ok(payload.startsWith('# Voice'));
  assert.ok(payload.endsWith(TOGGLES));
});

test('the payload stays under the hook output cap, or the model gets a 2000-char preview', () => {
  const payload = buildPayload();
  assert.ok(payload.length < HOOK_OUTPUT_CAP, `payload is ${payload.length} chars, cap is ${HOOK_OUTPUT_CAP}`);
});

test('the examples are their own block, carry at least one pair, and stay under the cap', () => {
  const examples = loadExamples();
  assert.ok(examples.includes('<response>') && examples.includes('<not_this>'), 'no do-and-do-not pair');
  assert.ok(examples.length < HOOK_OUTPUT_CAP, `examples are ${examples.length} chars, cap is ${HOOK_OUTPUT_CAP}`);
});
