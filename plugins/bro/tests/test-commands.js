// The /unslop command router and natural-language toggles, hooks/unslop-commands.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  routeUnslopCommand, routeNaturalToggle, formatHelpBlock, formatInvalidBlock,
} = require('../hooks/unslop-commands');
const { ALIASES, MODIFIERS } = require('../hooks/unslop-aliases');

test('bare /unslop and /unslop help route to help', () => {
  assert.equal(routeUnslopCommand('/unslop').kind, 'help');
  assert.equal(routeUnslopCommand('  /unslop  ').kind, 'help');
  assert.equal(routeUnslopCommand('/unslop help').kind, 'help');
  assert.equal(routeUnslopCommand('/bro:unslop').kind, 'help');
});

test('verbs route by name, case-insensitive', () => {
  assert.equal(routeUnslopCommand('/unslop on').kind, 'on');
  assert.equal(routeUnslopCommand('/unslop OFF').kind, 'off');
  assert.equal(routeUnslopCommand('/unslop stop').kind, 'off');
  assert.equal(routeUnslopCommand('/unslop disable').kind, 'off');
  assert.equal(routeUnslopCommand('/unslop refresh').kind, 'refresh');
});

test('an unknown verb is invalid and keeps its spelling', () => {
  const r = routeUnslopCommand('/unslop Bogus');
  assert.equal(r.kind, 'invalid');
  assert.equal(r.verb, 'Bogus');
  assert.match(formatInvalidBlock('Bogus'), /unknown verb `Bogus`/);
  assert.match(formatInvalidBlock(''), /<empty>/);
});

test('anything that is not the command is an ordinary prompt', () => {
  assert.equal(routeUnslopCommand('run unslop on the README'), null);
  assert.equal(routeUnslopCommand('/unslopper'), null);
  assert.equal(routeUnslopCommand('please /unslop off'), null);
  assert.equal(routeUnslopCommand(''), null);
  assert.equal(routeUnslopCommand(undefined), null);
});

test('help block is bracketed, fenced, and lists every alias and modifier', () => {
  const b = formatHelpBlock(true);
  assert.match(b, /^UNSLOP_RENDER_BEGIN\n```\nunslop mode: on\n/);
  assert.match(b, /\n```\nUNSLOP_RENDER_END$/);
  for (const k of [...Object.keys(ALIASES), ...Object.keys(MODIFIERS)]) {
    assert.ok(b.includes(`  ${k}`), `${k} missing from help`);
  }
  assert.ok(b.includes('/unslop refresh'));
  assert.match(formatHelpBlock(false), /unslop mode: off/);
});

test('natural-language toggles fire only on short typed prompts', () => {
  assert.equal(routeNaturalToggle('stop unslop'), 'off');
  assert.equal(routeNaturalToggle('unslop mode on'), 'on');
  assert.equal(routeNaturalToggle('activate unslop again'), 'on');
  assert.equal(routeNaturalToggle('run unslop on the readme'), null);
});

test('"normal mode" turns the mode off only as the whole prompt', () => {
  assert.equal(routeNaturalToggle('normal mode'), 'off');
  assert.equal(routeNaturalToggle('  Normal mode.  '), 'off');
  assert.equal(routeNaturalToggle('how do I get vim into normal mode'), null);
  assert.equal(routeNaturalToggle('normal mode please'), null);
});

test('a long prompt or a notification that mentions the phrase does not toggle', () => {
  const report = 'The hook reads the mode flag, so `/unslop off` then silences the reminder too, which the report says should not happen in a long session.';
  assert.equal(routeNaturalToggle(report), null);
  assert.equal(routeNaturalToggle('<task-notification>unslop off</task-notification>'), null);
  assert.equal(routeNaturalToggle('please write a note that explains what normal mode means for the camera app'), null);
});
