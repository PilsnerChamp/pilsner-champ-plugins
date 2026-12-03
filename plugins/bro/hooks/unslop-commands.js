#!/usr/bin/env node
// unslop — the /unslop command surface.
//
// Routing: the first whitespace token decides. Only a prompt whose first
// token is `/unslop` (or the plugin-qualified `/bro:unslop`) is a command.
// The second token is the verb. Everything else is an ordinary prompt.
//
//   /unslop            help: mode, commands, aliases, modifiers
//   /unslop on         write the flag
//   /unslop off        delete the flag (stop, disable also work)
//   /unslop refresh    re-emit the full instruction payload into context
//   /unslop <other>    unknown verb, help pointer
//
// Blocks for the user are bracketed by UNSLOP_RENDER_BEGIN / UNSLOP_RENDER_END.
// commands/unslop.md tells the model to print what is between the sentinels
// verbatim, so the listing reaches the user unparaphrased.

const { ALIASES, MODIFIERS } = require('./unslop-aliases');

const COMMANDS = new Set(['/unslop', '/bro:unslop']);
const OFF_VERBS = new Set(['off', 'stop', 'disable']);

// Returns { kind: 'help' | 'on' | 'off' | 'refresh' | 'invalid', verb } or null.
function routeUnslopCommand(rawPrompt) {
  if (typeof rawPrompt !== 'string') return null;
  const tokens = rawPrompt.trim().split(/\s+/);
  if (!COMMANDS.has(tokens[0].toLowerCase())) return null;
  const verb = tokens[1] === undefined ? '' : tokens[1];
  const key = verb.toLowerCase();
  if (key === '' || key === 'help') return { kind: 'help', verb: key };
  if (key === 'on') return { kind: 'on', verb: key };
  if (OFF_VERBS.has(key)) return { kind: 'off', verb: key };
  if (key === 'refresh') return { kind: 'refresh', verb: key };
  return { kind: 'invalid', verb };
}

// Natural-language toggles: "stop unslop", "unslop off", "normal mode",
// "activate unslop", "unslop mode on". They are typed commands, so they only
// count when the whole prompt is short. A long prompt, a pasted report, or a
// task notification that merely mentions "unslop off" must not flip the flag;
// a pasted report quoting `/unslop off` once switched a live session
// off. "normal mode" does not name the plugin, so it counts only as the whole
// prompt, and "how do I get vim into normal mode" toggles nothing. Returns
// 'on', 'off', or null.
const NATURAL_MAX_WORDS = 8;

function routeNaturalToggle(rawPrompt) {
  if (typeof rawPrompt !== 'string') return null;
  const prompt = rawPrompt.trim();
  if (prompt === '' || prompt.startsWith('<')) return null;
  if (prompt.split(/\s+/).length > NATURAL_MAX_WORDS) return null;
  const lower = prompt.toLowerCase();
  const off =
    /\b(stop|disable|deactivate|turn off)\s+unslop\b/.test(lower) ||
    /\bunslop(?:\s+mode)?\s+off\b/.test(lower) ||
    /^normal mode[.!]?$/.test(lower);
  if (off) return 'off';
  const on =
    /\b(activate|enable|turn on|start)\s+unslop\b/.test(lower) ||
    /\bunslop mode\s+on\b/.test(lower);
  return on ? 'on' : null;
}

function block(lines) {
  return ['UNSLOP_RENDER_BEGIN', ...lines, 'UNSLOP_RENDER_END'].join('\n');
}

function padTable(rows) {
  const width = Math.max(...rows.map(([k]) => k.length));
  return rows.map(([k, v]) => `  ${k.padEnd(width)}   ${v}`);
}

function formatHelpBlock(modeOn) {
  const lines = [
    '```',
    `unslop mode: ${modeOn ? 'on' : 'off'}`,
    '',
    'commands',
    ...padTable([
      ['/unslop', 'this list'],
      ['/unslop on', 'turn the plain voice on'],
      ['/unslop off', 'turn it off'],
      ['/unslop refresh', 're-emit the full instructions into context'],
    ]),
    '',
    'aliases (first word of a prompt, with or without a leading slash)',
    ...padTable(Object.entries(ALIASES)),
    '',
    'modifiers (after an alias, any order; a colon ends them)',
    ...padTable(Object.entries(MODIFIERS)),
    '',
    'examples',
    ...padTable([
      ['scr', 'compress the previous response'],
      ['scr eli', 'the same, for an 18-year-old'],
      ['bro ascii: what is a hook', 'answer that plainly, with a diagram'],
    ]),
    '```',
  ];
  return block(lines);
}

function formatToggleBlock(modeOn) {
  return block([`unslop mode: ${modeOn ? 'on' : 'off'}`]);
}

function formatRefreshBlock(words) {
  return block([`unslop instructions re-emitted into context (${words} words). unslop mode: on`]);
}

function formatInvalidBlock(verb) {
  const safe = verb.length ? verb : '<empty>';
  return block([`unknown verb \`${safe}\`. Use: \`on\` | \`off\` | \`refresh\`, or bare \`/unslop\` for the list`]);
}

module.exports = {
  routeUnslopCommand,
  routeNaturalToggle,
  NATURAL_MAX_WORDS,
  formatHelpBlock,
  formatToggleBlock,
  formatRefreshBlock,
  formatInvalidBlock,
};
