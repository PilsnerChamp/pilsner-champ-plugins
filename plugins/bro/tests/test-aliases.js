// The prompt alias router and its expansions, hooks/unslop-aliases.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const { ALIASES, MODIFIERS, routeAlias, formatAliasContext } = require('../hooks/unslop-aliases');

test('bare alias targets the previous response', () => {
  const r = routeAlias('scr');
  assert.equal(r.name, 'scr');
  assert.deepEqual(r.modifiers, []);
  assert.equal(r.rest, '');
  assert.match(formatAliasContext(r), /previous response\.$/);
});

test('alias with a target carries the rest verbatim', () => {
  const r = routeAlias('scr: how does the SessionStart hook work?');
  assert.equal(r.name, 'scr');
  assert.equal(r.rest, 'how does the SessionStart hook work?');
  assert.match(formatAliasContext(r), /Apply it to: how does the SessionStart hook work\?$/);
});

test('modifiers extend the expansion in the order typed', () => {
  const r = routeAlias('scr eli ascii');
  assert.deepEqual(r.modifiers, ['eli', 'ascii']);
  assert.equal(r.expansion, `${ALIASES.scr} ${MODIFIERS.eli} ${MODIFIERS.ascii}`);
  assert.equal(r.rest, '');
  assert.match(formatAliasContext(r), /^Alias "scr eli ascii" expands to: /);
});

test('a colon after the last modifier starts the target', () => {
  const r = routeAlias('scr ascii: eli is a person here');
  assert.deepEqual(r.modifiers, ['ascii']);
  assert.equal(r.rest, 'eli is a person here');
});

test('a colon after the alias stops modifier parsing', () => {
  const r = routeAlias('scr: eli ascii');
  assert.deepEqual(r.modifiers, []);
  assert.equal(r.rest, 'eli ascii');
});

test('the first non-modifier word starts the target', () => {
  const r = routeAlias('bro eli what is a hook');
  assert.equal(r.name, 'bro');
  assert.deepEqual(r.modifiers, ['eli']);
  assert.equal(r.rest, 'what is a hook');
});

test('a repeated modifier is part of the target', () => {
  const r = routeAlias('scr eli eli');
  assert.deepEqual(r.modifiers, ['eli']);
  assert.equal(r.rest, 'eli');
});

test('case and surrounding whitespace do not matter', () => {
  assert.equal(routeAlias('  BRO  ').name, 'bro');
  assert.deepEqual(routeAlias('Scr ELI').modifiers, ['eli']);
});

test('a leading slash is accepted on the alias', () => {
  assert.equal(routeAlias('/scr').name, 'scr');
  const r = routeAlias('/scr eli: what is a hook');
  assert.deepEqual(r.modifiers, ['eli']);
  assert.equal(r.rest, 'what is a hook');
  assert.equal(routeAlias('/'), null);
});

test('a modifier alone is not an alias', () => {
  assert.equal(routeAlias('eli'), null);
  assert.equal(routeAlias('ascii the hook'), null);
});

test('an alias inside a longer prompt does not fire', () => {
  assert.equal(routeAlias('please scr this'), null);
  assert.equal(routeAlias('focus on tests'), null);
  assert.equal(routeAlias('refactor scr.js'), null);
  assert.equal(routeAlias('/unslop off'), null);
  assert.equal(routeAlias('/bro:unslop on'), null);
});

test('empty or non-string prompts are ambient', () => {
  assert.equal(routeAlias(''), null);
  assert.equal(routeAlias('   '), null);
  assert.equal(routeAlias(undefined), null);
  assert.equal(routeAlias(null), null);
});

test('a comma, question mark, or period may end the alias', () => {
  const r = routeAlias('bro, what is the plan?');
  assert.equal(r.name, 'bro');
  assert.deepEqual(r.modifiers, []);
  assert.equal(r.rest, 'what is the plan?');
  assert.equal(routeAlias('foc?').name, 'foc');
  assert.equal(routeAlias('Foc.').name, 'foc');
  assert.equal(routeAlias('bro, eli').rest, 'eli');
});
