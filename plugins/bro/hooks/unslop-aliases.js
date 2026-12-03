#!/usr/bin/env node
// unslop — prompt aliases.
//
// Short words the user types often, expanded deterministically by the
// UserPromptSubmit hook. The expansion is injected as additionalContext, so it
// works on turn 200 the same as turn 2 and never depends on the model
// remembering an alias table.
//
// Routing: the first whitespace token is the whole decision. An alias fires
// only when it is the first token, with or without a leading slash, so
// "focus on tests" or "refactor scr.js" never trip it. Modifier tokens may
// follow the alias, in any order. A colon may end the alias or the last
// modifier, and a comma, question mark, or period may end the alias ("bro,
// what now"); after any of them everything is the target. An empty target
// means the previous response.
//
//   scr                      compress the previous response
//   scr eli                  the same, for an 18-year-old
//   scr eli ascii: <question> the same, with ASCII, applied to <question>

const ALIASES = {
  scr: 'Simplify and compress your previous response, then give it again. Keep every fact, drop everything else.',
  foc: 'Give only the single most important point. Nothing else.',
  bro: 'Say it the way one person tells another: two or three short plain sentences, the thing that matters first. No headings, no lists, no code unless asked. Stop there, and I will ask for more. This overrides any rule asking for more, except the Exceptions in the voice instructions.',
  ref: 'Give it with reference points, following the reference-points rules in the voice instructions: a short stable code on every item, and a short label on every later mention.',
  kiss: 'Keep the code and the design simple, elegant, and human friendly. No AI bloat, no overengineering.',
  grill: 'Before you answer, argue as hard as you can against your own recommendation, following the recommendation rule in the voice instructions. Give that case in one plain paragraph, then your recommendation, changed where the case changed it.',
};

const MODIFIERS = {
  eli: 'Explain it as if to an 18-year-old, in everyday words.',
  ascii: 'Use an ASCII diagram if it helps.',
};

const HEAD = /^(\S+?)(:?)(?:\s+|$)/;
const ALIAS_HEAD = /^(\S+?)([:,?.]?)(?:\s+|$)/;

function has(table, key) {
  return Object.prototype.hasOwnProperty.call(table, key);
}

// Returns { name, modifiers, expansion, rest } or null.
function routeAlias(rawPrompt) {
  if (typeof rawPrompt !== 'string') return null;
  let remaining = rawPrompt.trim();
  if (remaining === '') return null;

  const head = ALIAS_HEAD.exec(remaining);
  if (!head) return null;
  const name = head[1].replace(/^\//, '').toLowerCase();
  if (!has(ALIASES, name)) return null;
  remaining = remaining.slice(head[0].length);
  let closed = head[2] !== '';

  const modifiers = [];
  while (!closed) {
    const m = HEAD.exec(remaining);
    if (!m) break;
    const key = m[1].toLowerCase();
    if (!has(MODIFIERS, key) || modifiers.includes(key)) break;
    modifiers.push(key);
    remaining = remaining.slice(m[0].length);
    closed = m[2] === ':';
  }

  const expansion = [ALIASES[name], ...modifiers.map(k => MODIFIERS[k])].join(' ');
  return { name, modifiers, expansion, rest: remaining.trim() };
}

function formatAliasContext(route) {
  const target = route.rest ? `Apply it to: ${route.rest}` : 'Apply it to your previous response.';
  const label = [route.name, ...route.modifiers].join(' ');
  return `Alias "${label}" expands to: ${route.expansion} ${target}`;
}

module.exports = { ALIASES, MODIFIERS, routeAlias, formatAliasContext };
